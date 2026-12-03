"""Stage 2: match every paper to arXiv. Output data/interim/02_arxiv.jsonl (one line per paper).

2027: ids come from the listing page (first link = primary, others kept as extra ids).
2025/2026: search the arXiv API by title and authors; accept only close matches.
All API responses are cached under data/cache/arxiv_api/. Resumable.
"""
import re, sys, urllib.parse
import feedparser
from rapidfuzz import fuzz
from pipeline.common import CACHE, INTERIM, OVERRIDES, read_jsonl, write_jsonl, append_jsonl, read_json, polite_get, norm_text, key

API = "https://export.arxiv.org/api/query?"
AC = CACHE / "arxiv_api"
AC.mkdir(parents=True, exist_ok=True)
OUT = INTERIM / "02_arxiv.jsonl"


def api(params: str):
    f = AC / (key(params) + ".xml")
    if f.exists():
        txt = f.read_text(encoding="utf8")
    else:
        r = polite_get(API + params)
        if r is None or r.status_code != 200:
            return []
        txt = r.text
        if "<feed" not in txt:
            return []
        f.write_text(txt, encoding="utf8")
    feed = feedparser.parse(txt)
    out = []
    for e in feed.entries:
        m = re.search(r"abs/(.+?)(v(\d+))?$", e.id)
        if not m:
            continue
        out.append({
            "arxiv_id": m.group(1), "arxiv_version": int(m.group(3) or 1),
            "arxiv_date": e.updated[:10], "arxiv_first_date": e.published[:10],
            "arxiv_title": re.sub(r"\s+", " ", e.title).strip(),
            "arxiv_authors": [a.name for a in e.get("authors", [])],
            "arxiv_abstract": re.sub(r"\s+", " ", e.summary).strip(),
            "arxiv_categories": [t["term"] for t in e.get("tags", [])],
            "arxiv_comment": e.get("arxiv_comment", ""),
        })
    return out


def last(name):
    name = re.sub(r"\(.*?\)", "", name)
    return norm_text(name).split()[-1] if norm_text(name) else ""


def author_overlap(listing, arx):
    a = {last(x) for x in listing if last(x)}
    b = {last(x) for x in arx if last(x)}
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def score(p, c):
    t = fuzz.token_sort_ratio(norm_text(p["title"]), norm_text(c["arxiv_title"]))
    ts = fuzz.token_set_ratio(norm_text(p["title"]), norm_text(c["arxiv_title"]))
    ao = author_overlap([a["name"] for a in p["authors"]], c["arxiv_authors"])
    return t, ts, ao


def classify(t, ts, ao):
    if t >= 92 and ao >= 0.5:
        return "high"
    if t >= 80 and ao >= 0.6:
        return "high"
    if ao >= 0.99 and (t >= 55 or ts >= 85):
        return "medium"      # same author set, title reworded
    if t >= 92 and ao >= 0.3:
        return "medium"
    if ao >= 0.75 and t >= 65:
        return "medium"
    return None


def search(p):
    title_words = [w for w in norm_text(p["title"]).split() if len(w) > 2 and not w.isdigit()]
    lasts = [last(a["name"]) for a in p["authors"] if last(a["name"])]
    queries = []
    q = urllib.parse.quote('ti:"' + " ".join(norm_text(p["title"]).split()) + '"')
    queries.append(f"search_query={q}&max_results=5")
    if title_words:
        q = urllib.parse.quote(" AND ".join(f"ti:{w}" for w in title_words[:8]) + (f" AND au:{lasts[0]}" if lasts else ""))
        queries.append(f"search_query={q}&max_results=8")
    if lasts:
        q = urllib.parse.quote(" AND ".join(f"au:{l}" for l in lasts[:3]))
        queries.append(f"search_query={q}&max_results=40&sortBy=submittedDate&sortOrder=descending")
        if len(lasts) > 3:
            q = urllib.parse.quote(" AND ".join(f"au:{l}" for l in lasts[-2:]) + " AND " + " AND ".join(f"all:{w}" for w in title_words[:3]))
            queries.append(f"search_query={q}&max_results=20")
    best = None
    for params in queries:
        for c in api(params):
            t, ts, ao = score(p, c)
            conf = classify(t, ts, ao)
            rank = (2 if conf == "high" else 1 if conf == "medium" else 0, t + 100 * ao)
            if best is None or rank > best[0]:
                best = (rank, c, conf, t, ao)
        if best and best[2] == "high":
            break
    return best


def main(limit=None):
    papers = read_jsonl(INTERIM / "01_papers.jsonl")
    manual = read_json(OVERRIDES / "arxiv_ids.json", {}) or {}
    done = {r["id"]: r for r in read_jsonl(OUT)}
    # a manual id always wins: drop cached rows that disagree
    # value "none" = checked by hand, the paper is not on arXiv (or no version could be confirmed)
    # an entry may also be {"id": "...", "extra": ["..."], "confidence": "medium"} (merged talks; hand-checked but uncertain)
    none = {pid for pid, aid in manual.items() if aid == "none"}
    full = {pid: (aid if isinstance(aid, dict) else {"id": aid}) for pid, aid in manual.items() if aid != "none"}
    manual = {pid: [e["id"]] + list(e.get("extra", [])) for pid, e in full.items()}
    mconf = {pid: ("manual-medium" if e.get("confidence") == "medium" else "manual") for pid, e in full.items()}
    for pid, ids in manual.items():
        d = done.get(pid)
        if d and (d.get("arxiv_id") != ids[0] or d.get("match_confidence") != mconf[pid] or [e["arxiv_id"] for e in d.get("arxiv_extra", [])] != ids[1:]):
            del done[pid]
    for pid in none:
        done[pid] = {"id": pid, "arxiv_id": None, "match_confidence": "unmatched", "arxiv_extra": [], "checked_by_hand": True}
    write_jsonl(OUT, list(done.values()))
    todo = [p for p in papers if p["id"] not in done]
    if limit:
        todo = todo[:limit]
    # --- papers with known ids (2027 listing links, manual overrides): batch by id_list
    known = {}
    for p in todo:
        ids = manual.get(p["id"]) or p.get("arxiv_links") or []
        if ids:
            known[p["id"]] = ids
    allids = sorted({i for ids in known.values() for i in ids})
    meta = {}
    for i in range(0, len(allids), 40):
        chunk = allids[i:i + 40]
        for c in api("id_list=" + ",".join(chunk) + "&max_results=100"):
            meta[c["arxiv_id"]] = c
    for p in todo:
        if p["id"] in known:
            ids = known[p["id"]]
            if ids[0] not in meta:
                print("!! missing metadata", p["id"], ids[0]); continue
            row = {"id": p["id"], **meta[ids[0]],
                   "match_confidence": mconf[p["id"]] if manual.get(p["id"]) else "listed",
                   "arxiv_extra": [{k: meta[i][k] for k in ("arxiv_id", "arxiv_version", "arxiv_date", "arxiv_title")} for i in ids[1:] if i in meta]}
            append_jsonl(OUT, row)
    # --- search for the rest
    n = 0
    for p in todo:
        if p["id"] in known:
            continue
        best = search(p)
        if best and best[2]:
            row = {"id": p["id"], **best[1], "match_confidence": best[2], "match_title_score": round(best[3]), "match_author_overlap": round(best[4], 2), "arxiv_extra": []}
        else:
            row = {"id": p["id"], "arxiv_id": None, "match_confidence": "unmatched", "arxiv_extra": [],
                   "best_candidate": ({"arxiv_id": best[1]["arxiv_id"], "arxiv_title": best[1]["arxiv_title"], "t": round(best[3]), "ao": round(best[4], 2)} if best else None)}
        append_jsonl(OUT, row)
        n += 1
        if n % 20 == 0:
            print("searched", n, flush=True)
    rows = read_jsonl(OUT)
    from collections import Counter
    print(Counter((r["id"][:4], r["match_confidence"]) for r in rows))


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else None)
