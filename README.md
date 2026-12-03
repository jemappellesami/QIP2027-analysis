# Quantum information research in the age of AI

An analysis of the accepted papers of QIP 2025, 2026 and 2027.

**Live site: https://jemappellesami.github.io/QIP2027-analysis/**

How can a list of accepted papers show what AI is doing to fundamental research?

QIP is the main yearly conference on the theory of quantum information. For its 2027 edition, authors were asked to say how AI contributed to their work. This project reads the 546 papers accepted at QIP 2025, 2026 and 2027 and counts what can be counted:

- **AI usage**: what each paper states about its own use of AI, on a scale from 0 (nothing stated) to 3 (AI found the central result), with the sentence quoted from the paper.
- **Kind of result**: optimality, lower bounds, conjectures resolved, impossibility results, and how often each appears per year.
- **Fields**: cryptography, error correction, complexity, learning, many-body physics and others.
- **Geography**: institutions, cities, US states and countries, on an interactive globe.

It is an independent, automated analysis, not affiliated with the QIP organisers. Labels were assigned by language models and can be wrong for individual papers; the site's Methodology page explains every number and its limits.

## Contribute an idea

The open question is how to quantify the feeling that AI tools accelerate research. The counts here are a first attempt. If you have an idea for a metric, an experiment or a feature, or if you spot a wrong label, please [open an issue](https://github.com/jemappellesami/QIP2027-analysis/issues/new).

To try something yourself, the site's **Data** page exports all papers or a selection as CSV, JSON or a documented ZIP, with a script that fetches the PDFs from arXiv.

## Documents

| File | Content |
|---|---|
| [REPORT.md](REPORT.md) | What was built, headline findings, data quality, agreement between labelling runs |
| [DECISIONS.md](DECISIONS.md) | Every choice made while building, with its reason |
| [LICENSE](LICENSE) | MIT for the code, CC BY 4.0 for the derived data, third-party material stated |

## Run it locally

Requirements: Python 3.11+ and Node 20+.

```bash
make venv     # once: Python virtual environment with pinned packages
make dev      # the site at http://localhost:5173
make site     # production build in site/dist/
make all      # re-run the data pipeline (cached, safe to repeat)
make verify   # acceptance checks on the data
```

The repository already contains the finished data in `site/public/data/`, so `make dev` works on a fresh clone without running the pipeline.

## Repository layout

| Path | Content |
|---|---|
| `data/raw/` | Saved copies of the three accepted-paper pages and of the QIP 2027 call |
| `data/cache/` | Downloaded arXiv metadata, PDFs and extracted text. Not in git; rebuilt on demand |
| `data/interim/` | Output of each pipeline stage. `labels/` holds what the labelling agents wrote |
| `data/overrides/` | Manual corrections. They always win over automatic results |
| `pipeline/` | One numbered script per stage, and the written instructions given to the labelling agents (`prompts_*.md`) |
| `review/` | `papers.csv` and `papers.xlsx`: every paper with every label, for reading in a spreadsheet |
| `site/` | The website (Vite, React, TypeScript). It reads `site/public/data/*.json` |

Pipeline stages, in order:

| Stage | What it does |
|---|---|
| `01_parse` | Conference pages → one record per paper |
| `02_arxiv_match` | Finds each paper on arXiv |
| `03_fetch_pdfs` | Downloads the PDFs and extracts their text |
| `04_digests` | Prepares batch files for the labelling agents |
| `05_ai_scan` | Merges AI ratings and checks every quote against the paper text |
| `06_institutions` | Maps affiliation strings to institutions and places |
| `08_build` | Merges everything, applies overrides, writes the site data and review files |
| `09_verify` | Acceptance checks |

## Correcting the data

Files in `data/interim/` and `site/public/data/` are regenerated, so corrections go in `data/overrides/`, followed by `make all`.

### One label of one paper: `data/overrides/papers.csv`

One line per correction, in the form `id,column,value,note`:

```csv
id,column,value,note
2027-0123,field_primary,qec,really a decoding paper
2027-0456,ai_level,1,statement only concerns proofreading
2026-0042,finding_tags,lower_bound|optimality,
```

- `id` and `column` are those of `review/papers.csv`.
- Lists are separated by `|`. An empty value clears the field.
- Valid field ids, finding tags and AI levels are in `pipeline/taxonomy.py` and on the Methodology page.

### An arXiv match: `data/overrides/arxiv_ids.json`

```json
{ "2026-0042": "2507.01234", "2025-0075": "none" }
```

An id forces the match; `"none"` records that the paper is not on arXiv.

### An institution: `data/overrides/institutions.json`

Each entry has a canonical name, aliases, a registry id, and a place with coordinates. Add a spelling variant to an institution's `aliases` to merge it; edit the place fields to move it. The pipeline only adds entries to this file and never changes existing ones.

### A community categorisation of fields: `data/overrides/fields_community.csv`

Columns `id,field_primary,field_secondary`. Papers listed there take their field from this file; the others keep the model's field.

## Re-labelling

Fields, finding types, affiliations (2025, 2026) and AI ratings were produced by language-model agents; the scripts call no API. The Methodology page lists which model did which task. To redo a batch:

1. `python -m pipeline.04_digests classify 2026` (or `affil 2026`, `ai 2027`) writes batch files to `data/interim/batches/`.
2. An agent reads one batch file with the matching instructions (`pipeline/prompts_classify.md`, `prompts_affil.md`, `prompts_ai.md`) and writes `data/interim/labels/<same name>.jsonl`.
3. `make all`.

For the 2025/2026 AI scan, `python -m pipeline.05_ai_scan scan 2026` writes the keyword hits to review; the reviewed result goes to `data/interim/labels/aikw_2026_NN.jsonl`.

## Public and private editions

`config.json` holds one switch:

```json
{ "mode": "public", "report_url": "https://github.com/<you>/<repo>/issues/new", "repo_url": "https://github.com/<you>/<repo>" }
```

- **`public`** (what this repository publishes): AI results are shown in aggregate, and a paper's own AI level appears only when it rests on a statement quoted from the paper. A notice says labels are automated, with a link to `report_url`.
- **`private`**: every per-paper AI level is shown.

The switch is applied when the data is built, so hidden values are absent from the published site files. To build a private edition locally without editing the file:

```bash
QIP_MODE=private make all
```

Note that the full labels remain readable in `data/interim/` and `review/` of this repository in either mode.

## Deployment

Every push to `main` runs `.github/workflows/pages.yml`, which builds `site/` and publishes it to GitHub Pages. The workflow refuses to publish data built in private mode. In a fork, enable it under Settings → Pages → Source: "GitHub Actions".

To build by hand for a sub-path: `cd site && BASE_PATH=/<repo>/ npm run build`.

## Checking the site

```bash
make dev                                                      # in one terminal
cd site && node scripts/verify.mjs http://localhost:5173 public   # in another
```

The script opens every page at laptop and phone width, uses the year switch, the talk filter, the globe and the search, saves screenshots under `screenshots/`, and fails on console errors or horizontal overflow.

## Licence

See [LICENSE](LICENSE). The code is under the MIT licence. The data this project derives (labels, tables, counts) is under CC BY 4.0. Paper titles, abstracts and quoted sentences belong to their authors, and the papers themselves are not redistributed.
