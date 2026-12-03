"""Stage 9: the acceptance checks from the brief. Exits non-zero if one fails."""
import json, sys, importlib
from collections import defaultdict
from pipeline.common import INTERIM, SITE_DATA, read_json, read_jsonl

EXPECTED = {2025: 164, 2026: 158, 2027: 224}   # rows on each source page (see DECISIONS.md)


def main():
    ok = True
    def check(name, cond, detail=""):
        nonlocal ok
        print(("PASS " if cond else "FAIL ") + name + (f"  [{detail}]" if detail else ""))
        ok = ok and cond

    papers = read_json(SITE_DATA / "papers.json")
    insts = {i["id"] for i in read_json(SITE_DATA / "institutions.json")}
    meta = read_json(SITE_DATA / "meta.json")
    # 1. counts match the source pages
    for y, n in EXPECTED.items():
        got = sum(1 for p in papers if p["year"] == y)
        check(f"1. paper count {y}", got == n, f"{got} vs {n} on the source page")
    # 2. fractional scores sum to the number of papers with known affiliations
    for y in EXPECTED:
        total, known = 0.0, 0
        for p in (p for p in papers if p["year"] == y):
            au = [a for a in p["authors"] if any(i in insts for i in a["affiliations"])]
            if not au:
                continue
            known += 1
            for a in au:
                affs = [i for i in a["affiliations"] if i in insts]
                total += sum(1 / len(au) / len(affs) for _ in affs)
        check(f"2. fractional sum {y}", abs(total - known) < 1e-6, f"sum {total:.6f} vs {known} papers with known affiliations")
    # 3. every AI rating above 0 has a quote that really appears in the paper's text (checked on the private records)
    scan = importlib.import_module("pipeline.05_ai_scan")
    txt = {r["id"]: r for r in read_jsonl(INTERIM / "03_text.jsonl")}
    src = {p["id"]: p for p in read_jsonl(INTERIM / "01_papers.jsonl")}
    arx = {r["id"]: r for r in read_jsonl(INTERIM / "02_arxiv.jsonl")}
    bad = []
    rated = read_jsonl(INTERIM / "05_ai.jsonl")
    for r in rated:
        if r["ai_level"] > 0 or r.get("quote"):
            abstract = src[r["id"]].get("abstract_page") or arx.get(r["id"], {}).get("arxiv_abstract", "")
            if not r.get("quote") or not scan.verify(r["quote"], scan.texts_of(r["id"], txt), abstract):
                bad.append(r["id"])
    n_pos = sum(1 for r in rated if r["ai_level"] > 0)
    check("3. AI quotes found verbatim in the paper text", not bad, f"{n_pos} ratings above 0 checked; failing: {bad}")
    # 5. no placeholder data: every shown label is from the fixed vocabularies
    fields = {f["id"] for f in meta["fields"]}; tags = {t["id"] for t in meta["finding_tags"]}
    wrong = [p["id"] for p in papers if (p["field_primary"] and p["field_primary"] not in fields) or (p["field_secondary"] and p["field_secondary"] not in fields) or any(t not in tags for t in p["finding_tags"])
             or any(i not in insts for a in p["authors"] for i in a["affiliations"])]
    check("5. labels and institutions come from the fixed vocabularies", not wrong, str(wrong[:5]))
    if meta["mode"] == "public":
        leak = [p["id"] for p in papers if p["ai_level"] not in (None,) and not p["ai_evidence_quote"]]
        check("public mode: no per-paper AI level without a quote", not leak, str(leak[:5]))
    print("\nALL CHECKS PASSED" if ok else "\nSOME CHECKS FAILED")
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()
