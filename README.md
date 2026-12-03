# QIP 2025 – 2027: accepted papers, analysed

A static website and the data pipeline behind it. It looks at the accepted papers of QIP 2025, 2026 and 2027 from four angles: where the authors work, how much AI involvement the papers disclose, which fields they belong to, and what kind of result they claim.

- What was built, the headline findings and the data quality report: [REPORT.md](REPORT.md)
- Choices made along the way: [DECISIONS.md](DECISIONS.md)
- Method, as shown to readers: the "Methodology" page of the site

## Quick start

```bash
make venv     # once: Python virtual environment + pinned packages
make all      # run the pipeline (uses the caches; safe to re-run)
make dev      # local development server, http://localhost:5173
make site     # production build into site/dist/
make verify   # acceptance checks on the data
```

`make all` needs Python 3.11+, `make dev` / `make site` need Node 20+.
A fresh clone already contains the finished data in `site/public/data/`, so `make site` alone is enough to build the website.

## Layout

| Path | What it holds |
|---|---|
| `data/raw/` | Saved copies of the three listing pages and of the QIP 2027 call and review policy |
| `data/cache/` | Downloaded arXiv metadata, PDFs, extracted text, registry answers. Not in git; rebuilt on demand |
| `data/interim/` | Output of each stage, one JSONL file per stage. `labels/` holds what the labelling agents wrote |
| `data/overrides/` | **Your corrections.** Always win over automatic results |
| `pipeline/` | Numbered scripts, one per stage, plus the written instructions the labelling agents received (`prompts_*.md`) |
| `review/` | `papers.csv` and `papers.xlsx`: every paper with every label, for reading in a spreadsheet |
| `site/` | The website (Vite + React + TypeScript). It reads `site/public/data/*.json` |

Stages: `01_parse` (listing pages → papers) → `02_arxiv_match` → `03_fetch_pdfs` (PDF + text) → `04_digests` (batch files for the labelling agents) → `05_ai_scan` (AI ratings, quote verification) → `06_institutions` (name → institution, place) → `08_build` (merge, apply overrides, write site data and review files) → `09_verify`.

## Correcting the data

Never edit `data/interim/` or `site/public/data/` by hand: both are regenerated. Put corrections in `data/overrides/` and run `make all`.

### A label of one paper: `data/overrides/papers.csv`

One line per correction: `id,column,value,note`.

```csv
id,column,value,note
2027-0123,field_primary,qec,really a decoding paper
2027-0123,field_secondary,,
2027-0456,ai_level,1,statement only concerns proofreading
2027-0456,ai_evidence_quote,"We used ChatGPT to polish the text.",
2026-0042,finding_tags,lower_bound|optimality,
2025-0007,talk_type,long plenary,
```

- `id` is the first column of `review/papers.csv`.
- `column` is any column of the review file. Lists (`finding_tags`) are separated by `|`. An empty value clears the field.
- Field ids, finding tag ids and AI levels are listed in `pipeline/taxonomy.py` and on the Methodology page.
- The easiest workflow: open `review/papers.xlsx`, filter, note what is wrong, add lines to `papers.csv`, run `make all`. Overridden cells are flagged in the review file's `overridden` column.

### An arXiv match: `data/overrides/arxiv_ids.json`

```json
{ "2026-0042": "2507.01234", "2025-0075": "none" }
```

An id forces the match; `"none"` records that the paper is not on arXiv. Then run `make all` (the new PDF is fetched; affiliations and AI scan of that paper need a re-label, see below).

### An institution: `data/overrides/institutions.json`

Each entry has `id`, `canonical_name`, `aliases`, `ror_id`, `city`, `state`, `country`, `continent`, `lat`, `lon`. To merge a spelling variant into an institution, add it to that institution's `aliases`. To move an institution, edit its place fields. The pipeline only ever adds entries to this file; it never changes what is there.

### A community categorisation of fields: `data/overrides/fields_community.csv`

`id,field_primary,field_secondary`. Any paper listed there takes its field from this file (shown as "field from community" on the site); papers not listed keep the model's field.

## Re-labelling with the model

Fields, finding tags, affiliations (2025, 2026) and AI ratings were produced by language-model agents (model id in `pipeline/taxonomy.py`, `LABEL_MODEL`). No API is called by the scripts. To redo a batch:

1. `python -m pipeline.04_digests classify 2026` (or `affil 2026`, `ai 2027`) writes batch files to `data/interim/batches/`.
2. Give an agent one batch file together with the matching instruction file (`pipeline/prompts_classify.md`, `prompts_affil.md`, `prompts_ai.md`) and have it write `data/interim/labels/<same name>.jsonl`.
3. `make all`.

For the 2025/2026 AI scan: `python -m pipeline.05_ai_scan scan 2026` writes the keyword hits to review; the reviewed result goes to `data/interim/labels/aikw_2026_NN.jsonl`.

## Public and private mode

One switch, in `config.json`:

```json
{ "mode": "private", "report_url": "mailto:you@example.org", "repo_url": "https://github.com/<you>/<repo>" }
```

- `private` (default): everything is shown, including every per-paper AI level.
- `public`: AI results are shown in aggregate; a per-paper AI level appears only when it rests on a statement quoted from the paper. A notice says classifications are automated and may contain errors, with a link to `report_url`.

The switch is applied when the data is built, so the hidden fields are not in the published files at all:

```bash
# edit config.json, then
make all && make site
# or, without editing the file:
QIP_MODE=public make all && make site
```

## Deploying to GitHub Pages

Nothing has been pushed or deployed. To publish:

1. Set `"mode": "public"` and a real `report_url` in `config.json`, run `make all`, commit.
2. Create a GitHub repository and push: `git remote add origin git@github.com:<you>/<repo>.git && git push -u origin main`.
3. In the repository settings, Pages → Source: "GitHub Actions".

The workflow `.github/workflows/pages.yml` then builds `site/` with the right base path and publishes it. It refuses to publish if the committed data was built in private mode.

To build by hand for a sub-path: `cd site && BASE_PATH=/<repo>/ npm run build`.

## Data download page

The "Data" page of the site lets a visitor download all papers or a selection (by year, field, AI level, country, institution) as CSV, JSON or a ZIP with documentation. The export code is `site/src/export.ts`; the column descriptions there are also what the page and the README inside the ZIP display. PDFs are never bundled; the "with PDFs" archive contains a script that fetches them from arXiv.

## Checking the site

```bash
make dev                                              # in one terminal
cd site && node scripts/verify.mjs http://localhost:5173 private
```

The script opens every page at laptop and phone size, uses the year switch, the talk filter, the globe and the search, saves screenshots under `screenshots/`, and fails on console errors, horizontal overflow or placeholder-looking text.

## Licence

See [LICENSE](LICENSE). In short: the code is under the MIT licence; the data this project derives (labels, tables, counts) is under CC BY 4.0; paper titles, abstracts and quoted sentences belong to their authors, and the papers themselves are not redistributed. The project is independent of the QIP conference.
