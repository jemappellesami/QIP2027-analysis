# Plan

Brief: `QIP-analysis-master-prompt.md`. State lives in `PROGRESS.md`; choices in `DECISIONS.md`.

## Pipeline stages (`pipeline/`, run with `make all`)
1. `01_parse.py` – three listings → `data/interim/01_papers.jsonl`
2. `02_arxiv_match.py` – arXiv ids/metadata → `02_arxiv.jsonl`
3. `03_fetch_pdfs.py` – PDFs + extracted text into `data/cache/`
4. `04_digests.py` – per-paper digests for the labelling agents (`data/interim/batches/`)
5. labelling by subagents (not a script): fields + finding tags, affiliations (2025/26), AI reading (2027) → `data/interim/labels/*.jsonl`
6. `05_ai_scan.py` – keyword AI scan (all years) + quote verification
7. `06_institutions.py` – raw affiliation strings → canonical institutions (ROR) → `data/overrides/institutions.json`
8. `07_keywords.py` – keyword finding families
9. `08_build.py` – merge everything + overrides → `site/public/data/*.json`, `review/papers.csv|xlsx`
10. `09_verify.py` – the "done" checks

## Phases
- [x] 1 thin slice (2027, ~20 papers, every page renders)
- [x] 2 full 2027
- [x] 3 2026
- [x] 4 2025
- [x] 5 comparison + cross-analysis
- [x] 6 design pass, public/private modes
- [x] 7 verification + REPORT.md
