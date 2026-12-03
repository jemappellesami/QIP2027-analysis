"""Stage 5: AI-usage records for every paper -> data/interim/05_ai.jsonl

2027 ("full"): merges the agents' ratings (labels/ai_2027_*.jsonl) and verifies that every quote
               really occurs in the extracted text of one of the paper's arXiv documents.
2025/2026 ("keyword"): cheap scan. `scan` writes the keyword hits with context to
               batches/aikw_<year>_NN.json for a reviewer; reviewed results come back as labels/aikw_<year>_*.jsonl.
               Papers without any hit, or whose hits were all rejected, are level 0.

Usage: python -m pipeline.05_ai_scan scan 2026     (prepare review batches)
       python -m pipeline.05_ai_scan               (merge + verify everything available)
"""
import re, sys
from pipeline.common import CACHE, INTERIM, read_jsonl, write_jsonl, write_json
from pipeline.taxonomy import AI_TERMS

LAB = INTERIM / "labels"; B = INTERIM / "batches"; TXT = CACHE / "text"
AI_RE = re.compile(AI_TERMS)   # case-sensitive on purpose for names; generic words handled below
AI_RE_I = re.compile(r"artificial intelligence|large language model|language model|chatgpt|openai|generative ai|chatbot|alphaevolve|alphaproof|copilot|anthropic|deepmind|gemini|ai[- ](tool|assist|system|model)", re.I)


def squash(s):
    """Normalise for quote matching: drop line-break hyphenation and all whitespace, unify quotes/ligatures."""
    s = s.replace("ﬁ", "fi").replace("ﬂ", "fl").replace("ﬀ", "ff").replace("ﬃ", "ffi").replace("ﬄ", "ffl")
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("­", "")
    s = re.sub(r"-\s+", "", s)
    return re.sub(r"\s+", "", s).lower()


def texts_of(pid, txt):
    out = []
    for t in txt.get(pid, {}).get("texts", []):
        f = TXT / t["file"]
        if t["status"] == "ok" and f.exists():
            out.append((f"{t['arxiv_id']}v{t['version']}", f.read_text(encoding="utf8")))
    return out


def verify(quote, docs, abstract=""):
    q = squash(quote)
    if not q:
        return None
    pool = [squash(s) for _, s in docs] + [squash(abstract)]
    if any(q in s for s in pool):
        return True
    # quotes joined with "..." or covering a page break: every long fragment must occur
    parts = [squash(x) for x in re.split(r"\.\.\.|…|\[\.\.\.\]", quote) if len(squash(x)) > 25]
    return bool(parts) and all(any(p in s for s in pool) for p in parts)


def scan(year, size=40):
    papers = {p["id"]: p for p in read_jsonl(INTERIM / "01_papers.jsonl") if p["year"] == year}
    txt = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    items, nohit, notext = [], [], []
    for pid, p in papers.items():
        docs = texts_of(pid, txt)
        if not docs:
            notext.append(pid); continue
        hits = []
        for name, s in docs:
            last = -10000
            for m in list(AI_RE.finditer(s)) + list(AI_RE_I.finditer(s)):
                if abs(m.start() - last) < 400:
                    continue
                last = m.start()
                ctx = re.sub(r"\s+", " ", s[max(0, m.start() - 300): m.end() + 350])
                hits.append({"term": m.group(0), "context": ctx})
        # drop the overwhelmingly common harmless patterns before review
        hits = [h for h in hits if not re.fullmatch(r"Lean|Harmonic|Cursor|Mistral|Llama|Sonnet|Opus|Fable|Mythos|Aristotle|Gemini|Codex|generative|AI|AIs", h["term"]) or
                re.search(r"(thank|acknowledg|assist|help|used|using|generated|written|wrote|proof|prove|disclos|tool|draft|edit)", h["context"], re.I)]
        if hits:
            items.append({"id": pid, "title": p["title"], "hits": hits[:12]})
        else:
            nohit.append(pid)
    for f in B.glob(f"aikw_{year}_*.json"):
        f.unlink()
    for i in range(0, len(items), size):
        write_json(B / f"aikw_{year}_{i // size:02d}.json", items[i:i + size], indent=1)
    write_json(INTERIM / f"05_aikw_{year}_status.json", {"no_hit": nohit, "no_text": notext, "with_hits": [i["id"] for i in items]})
    print(year, "papers with hits", len(items), "no hit", len(nohit), "no text", len(notext), "total hits", sum(len(i["hits"]) for i in items))


def merge():
    papers = {p["id"]: p for p in read_jsonl(INTERIM / "01_papers.jsonl")}
    arx = {r["id"]: r for r in read_jsonl(INTERIM / "02_arxiv.jsonl")}
    txt = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    out, bad = [], []
    full = {}
    for f in sorted(LAB.glob("ai_2027_*.jsonl")):
        for r in read_jsonl(f):
            full[r["id"]] = r
    for r in read_jsonl(LAB / "aiadj_2027.jsonl"):   # adjudicated disagreements between the two raters
        full[r["id"]] = r
    kw = {}
    for f in sorted(LAB.glob("aikw_*.jsonl")):
        for r in read_jsonl(f):
            kw[r["id"]] = r
    for pid, p in papers.items():
        docs = texts_of(pid, txt)
        abstract = p.get("abstract_page") or arx.get(pid, {}).get("arxiv_abstract", "")
        if p["year"] == 2027:
            r = full.get(pid)
            if not r:
                continue
            depth = "full"
        else:
            if not docs:
                continue  # no text: not scanned, stays unrated
            r = kw.get(pid) or {"id": pid, "ai_level": 0, "explicit_none": False, "quote": "", "location": "", "confidence": "high", "tools": [], "uses": [], "note": ""}
            depth = "keyword"
        row = {**r, "scan_depth": depth, "quote_verified": None}
        if r.get("quote"):
            row["quote_verified"] = verify(r["quote"], docs, abstract)
            if not row["quote_verified"]:
                bad.append(pid)
        elif r.get("ai_level", 0) > 0:
            bad.append(pid)
        out.append(row)
    write_jsonl(INTERIM / "05_ai.jsonl", out)
    write_json(INTERIM / "05_unverified_quotes.json", bad)
    from collections import Counter
    print("rated", len(out), Counter((r["id"][:4], r["ai_level"]) for r in out))
    print("quotes not verified:", bad)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "scan":
        for y in sys.argv[2:]:
            scan(int(y))
    else:
        merge()
