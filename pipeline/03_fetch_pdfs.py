"""Stage 3: download each matched arXiv PDF (latest version) and extract its text.

Cache: data/cache/pdf/<id>v<n>.pdf and data/cache/text/<id>v<n>.txt (pages separated by form feed).
Status per paper in data/interim/03_text.jsonl. Resumable; one request every 3 s.
"""
import sys
import pymupdf
from pipeline.common import CACHE, INTERIM, read_jsonl, write_jsonl, polite_get

PDF = CACHE / "pdf"; TXT = CACHE / "text"
PDF.mkdir(exist_ok=True); TXT.mkdir(exist_ok=True)


def fname(aid, v):
    return f"{aid.replace('/', '_')}v{v}"


def fetch(aid, v):
    """Returns (status, n_pages, n_chars)."""
    name = fname(aid, v)
    t = TXT / (name + ".txt")
    if t.exists():
        s = t.read_text(encoding="utf8")
        return "ok", s.count("\f") + 1, len(s)
    p = PDF / (name + ".pdf")
    if not p.exists():
        r = polite_get(f"https://arxiv.org/pdf/{aid}v{v}", timeout=120)
        if r is None or r.status_code != 200 or not r.content.startswith(b"%PDF"):
            return f"download_failed:{getattr(r, 'status_code', 'net')}", 0, 0
        p.write_bytes(r.content)
    try:
        doc = pymupdf.open(p)
        pages = []
        for pg in doc:
            try:
                pages.append(pg.get_text())
            except Exception:
                pages.append("")   # a single damaged page (usually a figure) must not lose the paper
    except Exception as e:
        return f"unreadable:{type(e).__name__}", 0, 0
    s = "\f".join(pages)
    if len(s.strip()) < 2000:
        return "no_text_layer", len(pages), len(s)
    t.write_text(s, encoding="utf8")
    return "ok", len(pages), len(s)


def main(years=None):
    rows = read_jsonl(INTERIM / "02_arxiv.jsonl")
    out = []
    for i, r in enumerate(rows):
        if years and int(r["id"][:4]) not in years:
            continue
        if not r.get("arxiv_id"):
            out.append({"id": r["id"], "texts": []}); continue
        items = [(r["arxiv_id"], r["arxiv_version"])] + [(e["arxiv_id"], e["arxiv_version"]) for e in r.get("arxiv_extra", [])]
        texts = []
        for aid, v in items:
            st, npg, nch = fetch(aid, v)
            texts.append({"arxiv_id": aid, "version": v, "file": fname(aid, v) + ".txt", "status": st, "pages": npg, "chars": nch})
            if st != "ok":
                print("!!", r["id"], aid, st, flush=True)
        out.append({"id": r["id"], "texts": texts})
        if i % 25 == 0:
            print("done", i, flush=True)
    old = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    for o in out:
        old[o["id"]] = o
    write_jsonl(INTERIM / "03_text.jsonl", list(old.values()))


if __name__ == "__main__":
    main([int(a) for a in sys.argv[1:]] or None)
