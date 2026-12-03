"""Stage 4: build the batch files that labelling agents read.

  classify  -> data/interim/batches/classify_<year>_<nn>.json   (title, abstract, arXiv categories)
  affil     -> data/interim/batches/affil_<year>_<nn>.json      (first-page text; 2025/2026 only)
  ai        -> data/interim/batches/ai_2027_<nn>.json           (AI-relevant excerpts of the full text)

Usage: python -m pipeline.04_digests classify|affil|ai [year ...]
"""
import re, sys
from pipeline.common import CACHE, INTERIM, read_jsonl, write_json
from pipeline.taxonomy import AI_TERMS

B = INTERIM / "batches"; B.mkdir(exist_ok=True)
TXT = CACHE / "text"


def load():
    papers = {p["id"]: p for p in read_jsonl(INTERIM / "01_papers.jsonl")}
    arx = {r["id"]: r for r in read_jsonl(INTERIM / "02_arxiv.jsonl")}
    txt = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    return papers, arx, txt


def chunks(xs, n):
    return [xs[i:i + n] for i in range(0, len(xs), n)]


def classify(years, size=45):
    papers, arx, _ = load()
    for y in years:
        items = []
        for p in papers.values():
            if p["year"] != y:
                continue
            a = arx.get(p["id"], {})
            items.append({"id": p["id"], "title": p["title"],
                          "abstract": p.get("abstract_page") or a.get("arxiv_abstract") or "",
                          "arxiv_categories": a.get("arxiv_categories", [])})
        for i, ch in enumerate(chunks(items, size)):
            write_json(B / f"classify_{y}_{i:02d}.json", ch, indent=1)
        print(y, "classify batches", len(chunks(items, size)))


def read_text(t):
    f = TXT / t["file"]
    return f.read_text(encoding="utf8") if t["status"] == "ok" and f.exists() else ""


def affil(years, size=30):
    papers, arx, txt = load()
    for y in years:
        items = []
        for p in papers.values():
            if p["year"] != y or not arx.get(p["id"], {}).get("arxiv_id"):
                continue
            ts = txt.get(p["id"], {}).get("texts", [])
            if not ts:
                continue
            s = read_text(ts[0])
            if not s:
                continue
            pages = s.split("\f")
            first = pages[0][:5000]
            extra = ""
            # affiliations sometimes sit after the references or in an end-of-paper block
            m = None
            for m in re.finditer(r"(?im)^\s*(authors?[’' ]*s?[’']? ?(addresses|affiliations)|affiliations?)\s*:?\s*$", s):
                pass
            if m:
                extra = s[m.start(): m.start() + 2500]
            if len(pages) > 1 and len(first) < 1500:
                first += "\n[page 2]\n" + pages[1][:2500]
            # merged talks: the other arXiv papers of the talk carry the remaining authors
            for t in ts[1:]:
                s2 = read_text(t)
                if s2:
                    first += f"\n\n[first page of companion paper arXiv:{t['arxiv_id']}]\n" + s2.split("\f")[0][:4000]
            items.append({"id": p["id"], "listing_authors": [a["name"] for a in p["authors"]],
                          "arxiv_authors": arx[p["id"]].get("arxiv_authors", []),
                          "first_page_text": first, "affiliation_block_elsewhere": extra})
        for i, ch in enumerate(chunks(items, size)):
            write_json(B / f"affil_{y}_{i:02d}.json", ch, indent=1)
        print(y, "affil batches", len(chunks(items, size)), "papers", len(items))


AI_RE = re.compile(AI_TERMS, re.I)
SEC_RE = re.compile(r"(?im)^\s*(\d+\.?\s*|[A-Z]\.?\s+)?(acknowledge?ments?|acknowledge?ment|funding|author contributions?|contributions?|declarations?|disclosures?|statement on|note on|use of (generative )?ai|ai (usage|use|disclosure|statement|assistance|contribution)\w*|llm (usage|use)|generative ai\w*)\b.{0,60}$")


def ai_excerpts(s, cap=14000):
    """Pick the parts of a paper where an AI-use statement can live."""
    out = []
    pages = s.split("\f")
    # 1. first page (title footnotes, abstract)
    out.append(("first page", pages[0][:3500]))
    # 2. named sections: acknowledgements, contributions, disclosures
    ref = None
    for m in re.finditer(r"(?im)^\s*(references|bibliography)\s*$", s):
        ref = m.start()
        break  # first references heading
    seen = []
    for m in SEC_RE.finditer(s):
        st = m.start()
        if any(abs(st - x) < 1500 for x in seen):
            continue
        seen.append(st)
        out.append((f"section '{m.group(0).strip()[:50]}'", s[st: st + 2200]))
    # 3. end of main text before the references, and the very end of the document
    if ref:
        out.append(("end of main text (before references)", s[max(0, ref - 2500): ref]))
    out.append(("end of document", s[-1800:]))
    # 4. every keyword hit with context (skipping the reference list entries where possible)
    hits, lastpos = [], -10000
    for m in AI_RE.finditer(s):
        if m.start() - lastpos < 500:
            continue
        lastpos = m.start()
        hits.append(s[max(0, m.start() - 350): m.end() + 450])
        if len(hits) >= 25:
            break
    for i, h in enumerate(hits):
        out.append((f"keyword hit {i + 1}", h))
    text, total = [], 0
    for name, body in out:
        body = re.sub(r"[ \t]+", " ", body).strip()
        if total + len(body) > cap:
            body = body[: max(0, cap - total)]
        if body:
            text.append(f"### {name}\n{body}")
            total += len(body)
    return "\n\n".join(text)


def ai(years, size=12):
    papers, arx, txt = load()
    for y in years:
        items = []
        for p in papers.values():
            if p["year"] != y:
                continue
            docs = []
            for t in txt.get(p["id"], {}).get("texts", []):
                s = read_text(t)
                if s:
                    docs.append({"arxiv_id": f"{t['arxiv_id']}v{t['version']}", "excerpts": ai_excerpts(s)})
            items.append({"id": p["id"], "title": p["title"], "abstract": p.get("abstract_page") or arx.get(p["id"], {}).get("arxiv_abstract", ""),
                          "arxiv_comment": arx.get(p["id"], {}).get("arxiv_comment", ""), "documents": docs})
        for i, ch in enumerate(chunks(items, size)):
            write_json(B / f"ai_{y}_{i:02d}.json", ch, indent=1)
        print(y, "ai batches", len(chunks(items, size)))


if __name__ == "__main__":
    kind = sys.argv[1]
    years = [int(a) for a in sys.argv[2:]] or [2025, 2026, 2027]
    {"classify": classify, "affil": affil, "ai": ai}[kind](years)
