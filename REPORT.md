# Report

Built on 2026-12-03. Everything below is produced by the pipeline in this repository; nothing is a placeholder.

## What was built

- **A pipeline** (`pipeline/`, `make all`) that turns the three accepted-paper pages into one record per paper, matches each to arXiv, downloads and reads the PDFs, and merges fields, finding types, affiliations and AI ratings. Every stage is cached and can be re-run.
- **A static website** (`site/`, `make dev` / `make site`) with nine pages: overview, geography (interactive globe), AI usage, fields, findings, cross-analysis, year comparison, searchable papers table, methodology. Year switch and talk-type filter on every view; laptop and phone layouts.
- **A correction workflow**: `review/papers.csv` and `.xlsx` to read, `data/overrides/` to correct, overrides always win ([README.md](README.md)).
- **Two modes**, private and public, set in `config.json`.
- **A GitHub Pages workflow** (`.github/workflows/pages.yml`).

| | QIP 2025 | QIP 2026 | QIP 2027 |
|---|---|---|---|
| Papers (matches the source page) | 164 | 158 | 224 |
| Talks | 151 | 148 | 185 |
| Matched to arXiv | 163 | 157 | 224 |
| With affiliations | 163 | 157 | 224 |
| Field and finding labels | 164 | 158 | 224 |
| AI rating | 163 (keyword scan) | 157 (keyword scan) | 224 (full reading) |

## Headline findings

Read these with the caveats on the Methodology page; with 150 to 230 papers a year, differences of a few papers are noise.

**AI usage**
- QIP 2027: **160 of 224 papers (71%) state some AI involvement** in the paper itself. 29 at level 1 (writing, literature, code), 111 at level 2 (contributed to proofs), 20 at level 3 (AI found the central result). 64 have no statement or say no AI was used.
- QIP 2026: 14 of 157 (9%), of which 5 at level 2. QIP 2025: 3 of 163 (2%), all level 1.
- The years are not measured the same way (full reading against keyword scan), and the rise mixes more AI use with the new habit of disclosing it. For 2027 the conference required a declaration that only administrators see; the statement in the paper was voluntary, so 71% is a lower bound on what was declared.
- In 2027, papers tagged "proven optimality" are at level 2 or 3 more often (79%) than papers overall (58%). Error correction is the field with the least stated AI involvement.

**The word "optimal"**
- In titles: 8 of 164 (4.9%) in 2025, 3 of 158 (1.9%) in 2026, **23 of 224 (10.3%) in 2027**.
- In title or abstract: 25, 32 and 62 papers (15%, 20%, 28%).
- The model's "proven optimality" tag: 25, 25 and 58 papers (15%, 16%, 26%). "Conjecture proved or refuted": 22, 17, 43. "Impossibility": 7, 3, 31.

**Geography** (fractional points)
- United States: 84.1 of 163 (52%) in 2025, 82.3 of 157 (52%) in 2026, 106.1 of 224 (47%) in 2027.
- China rises from 8.2 and 7.1 to 18.1 points; Germany falls from 14.7 and 14.1 to 9.8.
- Top institutions 2027: MIT 14.3, UC Berkeley 12.5, Stanford 6.4, Waterloo 5.9, Caltech 5.8. MIT also leads 2026 (12.5); UC Berkeley leads 2025 (10.5).
- Top US states every year: California (31.6, 29.4, 37.7), then Massachusetts (18.5, 19.0, 19.3).
- Countries represented: 25, 28, 31.

**Fields** (primary field, number of papers 2025 / 2026 / 2027)
- Complexity 35 / 26 / 43; error correction 28 / 21 / 37; Shannon theory 20 / 19 / 32; learning 22 / 18 / 27; algorithms 13 / 28 / 26; many-body 23 / 21 / 23; cryptography 20 / 13 / 16; foundations 1 / 8 / 16; other 2 / 4 / 4.

## Data quality

**Not on arXiv (2).** 2025-0075 (Chevignard, Fouque, Schrottenloher, "Reducing the Number of Qubits in Quantum Factoring"; no arXiv record was found) and 2026-0135 (Kossmann, Schwonnek, Berta, Wilde; only related papers with part of the authors exist). They have a title, authors, a field from the title, and no abstract, affiliation or AI rating.

**arXiv matches at medium confidence (16).** Hand-checked but with a reworded title or a differing author list: 2025-0280, 0325, 0514, 0528, 0553, 0642, X001; 2026-0003, 0004, 0062, 0085, 0089, 0096, 0101, 0105, 0132. Reasons are in `data/overrides/arxiv_ids.json`. 2025-X001 is the invited talk listed with the speaker only (Reichardt); it is matched to the 12-author paper the talk presented.

**Authors without an affiliation (22 authors, in 12 papers).** Mostly authors of merged talks whose own paper could not be confirmed, or pages where the author-to-affiliation markers were lost: listed on the Methodology page. They are left out of the fractional division.

**Low-confidence affiliations (11 papers).** 2025-0280, 0475, 0553, 0582, 0637; 2026-0015, 0032, 0101, 0104, 0131, 0138.

**2027 affiliations not placed (4 author entries).** "QudeLeap Research" (three papers, one author) and "Unaffiliated" (one author): no institution could be established.

**Institution not located (1).** "Aztec Labs" (2025-0542): no site printed, not in the registry.

**PDFs.** All 418 documents were downloaded and read. One (2026-0031) has a single damaged page that is skipped.

**AI quotes.** All 177 ratings above 0 carry a quote that was found verbatim, by program, in the extracted text of the paper.

**Known weak spots.**
- Institutions with several sites (CNRS, Inria, IBM, Google, NIST) are placed at the site named in the paper only for the sites in a hand-written table (`pipeline/site_split.py`); otherwise at the registry's main address.
- For 2025 and 2026 the latest arXiv version is read. Three 2025 papers and several 2026 papers carry AI statements that name tools released after the conference, so they were added in a later revision.
- An AI statement in 2025/2026 that uses none of the scanned keywords would be missed.

## Agreement between two independent labelling runs

| Label | Sample | Agreement |
|---|---|---|
| AI level, 2027 | all 160 papers first rated above 0, plus 10 zero-rated papers with strong AI terms | 158 of 167 identical (95%); 165 within one level. Disagreements were set to the lower level |
| Primary field, all years | 120 random papers (40 per year) | 118 of 120 (98%) |
| Finding tags, all years | same 120 papers, 9 yes/no decisions each | 1,053 of 1,080 decisions (97.5%); identical tag sets on 95 of 120 papers (79%) |

Both runs use the same model and the same written definitions, so this measures consistency, not correctness. The affiliations for 2025/2026 and the keyword-hit review were not double-checked by a second run.

## QIP 2025: what was needed from you

Nothing more. The site's robots rules forbid automated fetching, so the copy of the page you saved was used (`data/raw/qip2025.html`), and the papers themselves came from arXiv. If you can supply affiliations or an abstract for the two papers that are not on arXiv, add them through `data/overrides/papers.csv`.

## Commands

```bash
make venv                      # once
make all                       # pipeline: parse, match, fetch, normalise, build, verify
make dev                       # site at http://localhost:5173
make site                      # production build in site/dist/
make verify                    # acceptance checks only
QIP_MODE=private make all      # build the data in private mode without editing config.json
```

Mode switch: `"mode"` in `config.json` (`private` or `public`), then `make all`. Deployment: see README, "Deploying to GitHub Pages".
