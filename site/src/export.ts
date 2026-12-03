// Raw-data export: turns the loaded data set into CSV / JSON / ZIP files in the browser.
// Nothing is uploaded anywhere; the files are built from the same JSON the site displays.
import { zipSync, strToU8 } from "fflate";
import { DataSet, Paper } from "./data";

export type Col = { name: string; desc: string; get: (p: Paper, d: DataSet) => unknown };
const names = (p: Paper, d: DataSet, f: (i: any) => string) => [...new Set(p.authors.flatMap((a) => a.affiliations).map((i) => d.inst.get(i)).filter(Boolean).map(f as any))].join(" | ");

export const PAPER_COLS: Col[] = [
  { name: "id", desc: "Stable paper id: year, dash, submission number (2025, 2027) or position on the page (2026).", get: (p) => p.id },
  { name: "year", desc: "QIP edition.", get: (p) => p.year },
  { name: "title", desc: "Title as listed by the conference.", get: (p) => p.title },
  { name: "authors", desc: "Author names as listed, separated by ' | '.", get: (p) => p.authors.map((a) => a.name).join(" | ") },
  { name: "n_authors", desc: "Number of listed authors.", get: (p) => p.authors.length },
  { name: "talk_id", desc: "Talk identifier; papers merged into one talk share it.", get: (p) => p.talk_id },
  { name: "talk_type", desc: "Talk type as that year names it (plenary, long plenary, short plenary, contributed, regular, parallel).", get: (p) => p.talk_type },
  { name: "talk_group", desc: "plenary or contributed (the site's filter).", get: (p) => p.talk_group },
  { name: "merged_with", desc: "Ids of the other papers in the same talk.", get: (p) => p.merged_with.join(" | ") },
  { name: "award", desc: "Award mentioned on the listing, if any.", get: (p) => p.award ?? "" },
  { name: "arxiv_id", desc: "arXiv identifier of the matched paper; empty if not on arXiv.", get: (p) => p.arxiv_id ?? "" },
  { name: "arxiv_version", desc: "Version that was read (the latest on the day the data was built).", get: (p) => p.arxiv_version ?? "" },
  { name: "arxiv_date", desc: "Date of that version.", get: (p) => p.arxiv_date ?? "" },
  { name: "arxiv_first_date", desc: "Date of the first version.", get: (p) => p.arxiv_first_date ?? "" },
  { name: "arxiv_categories", desc: "arXiv categories, primary first.", get: (p) => p.arxiv_categories.join(" | ") },
  { name: "arxiv_extra", desc: "Further arXiv papers belonging to the same listed talk.", get: (p) => p.arxiv_extra.join(" | ") },
  { name: "match_confidence", desc: "listed (link on the QIP page), high (automatic), manual / manual-medium (checked by hand), unmatched.", get: (p) => p.match_confidence },
  { name: "field_primary", desc: "Primary field id (see fields.csv).", get: (p) => p.field_primary ?? "" },
  { name: "field_secondary", desc: "Secondary field id, when the paper straddles two fields.", get: (p) => p.field_secondary ?? "" },
  { name: "field_source", desc: "model, community or override.", get: (p) => p.field_source ?? "" },
  { name: "finding_tags", desc: "Finding types assigned by the model from title and abstract (see finding_tags.csv).", get: (p) => p.finding_tags.join(" | ") },
  { name: "finding_keywords_title", desc: "Keyword families matched in the title.", get: (p) => p.finding_keywords_title.join(" | ") },
  { name: "finding_keywords", desc: "Keyword families matched in title or abstract.", get: (p) => p.finding_keywords.join(" | ") },
  { name: "ai_level", desc: "0 none stated, 1 light assistance, 2 contributed to proofs, 3 found the central result. Empty: not rated, or hidden in the public edition (level without a quoted statement).", get: (p) => p.ai_level ?? "" },
  { name: "ai_explicit_none", desc: "true when the paper itself states that no AI was used.", get: (p) => (p.ai_level == null ? "" : p.ai_explicit_none) },
  { name: "ai_evidence_quote", desc: "Sentence from the paper that supports the level; checked by program to occur in the paper text.", get: (p) => p.ai_evidence_quote ?? "" },
  { name: "ai_evidence_location", desc: "Where the sentence is in the paper.", get: (p) => p.ai_evidence_location ?? "" },
  { name: "ai_confidence", desc: "Rater's confidence: high, medium, low.", get: (p) => p.ai_confidence ?? "" },
  { name: "ai_scan_depth", desc: "full (2027: whole paper read) or keyword (2025, 2026: keyword hits reviewed).", get: (p) => p.ai_scan_depth ?? "" },
  { name: "ai_tools", desc: "AI systems named in the statement.", get: (p) => (p.ai_tools ?? []).join(" | ") },
  { name: "ai_uses", desc: "What the AI was used for (writing, literature, code, numerics, proof, idea, formalization, verification, other).", get: (p) => (p.ai_uses ?? []).join(" | ") },
  { name: "institutions", desc: "Canonical institutions of all authors, without repeats.", get: (p, d) => names(p, d, (i) => i.canonical_name) },
  { name: "countries", desc: "Countries of those institutions.", get: (p, d) => names(p, d, (i) => i.country) },
  { name: "affiliation_source", desc: "listing (2027) or paper (2025, 2026: first page of the arXiv paper).", get: (p) => p.affiliation_source ?? "" },
  { name: "affiliation_confidence", desc: "high, medium or low.", get: (p) => p.affiliation_confidence ?? "" },
  { name: "abstract", desc: "Abstract from the listing (2027) or from arXiv.", get: (p) => p.abstract },
  { name: "notes", desc: "Remarks from parsing.", get: (p) => p.notes ?? "" },
];

export const AUTHOR_COLS: [string, string][] = [
  ["paper_id", "Paper id."], ["year", "QIP edition."], ["author_position", "1 = first listed author."], ["author", "Name as listed."],
  ["institution_id", "Id in institutions.csv; empty when the affiliation is unknown."], ["institution", "Canonical name."],
  ["city", ""], ["state", "US state (or province) when known."], ["country", ""], ["continent", ""],
  ["fractional_weight", "Share of the paper's one point carried by this author-institution pair: 1 / (authors with a known affiliation) / (affiliations of this author). Summing it by institution, city, country reproduces the site's fractional counts."],
];
const INST_COLS = ["id", "canonical_name", "ror_id", "city", "state", "country", "country_code", "continent", "lat", "lon"];

const cell = (v: unknown) => { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (head: string[], rows: unknown[][]) => "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export const papersCsv = (ps: Paper[], d: DataSet) => toCsv(PAPER_COLS.map((c) => c.name), ps.map((p) => PAPER_COLS.map((c) => c.get(p, d))));
export function authorsCsv(ps: Paper[], d: DataSet) {
  const rows: unknown[][] = [];
  for (const p of ps) {
    const known = p.authors.filter((a) => a.affiliations.length).length;
    p.authors.forEach((a, k) => {
      if (!a.affiliations.length) rows.push([p.id, p.year, k + 1, a.name, "", "", "", "", "", "", 0]);
      for (const i of a.affiliations) { const x = d.inst.get(i); rows.push([p.id, p.year, k + 1, a.name, i, x?.canonical_name, x?.city, x?.state, x?.country, x?.continent, +(1 / known / a.affiliations.length).toFixed(6)]); }
    });
  }
  return toCsv(AUTHOR_COLS.map((c) => c[0]), rows);
}
export function institutionsCsv(ps: Paper[], d: DataSet) {
  const used = new Set(ps.flatMap((p) => p.authors.flatMap((a) => a.affiliations)));
  return toCsv(INST_COLS, d.institutions.filter((i) => used.has(i.id)).map((i: any) => INST_COLS.map((c) => i[c])));
}
export const pdfList = (ps: Paper[]) => ps.flatMap((p) => (p.arxiv_id ? [[p.id, p.arxiv_id, `https://arxiv.org/pdf/${p.arxiv_id}v${p.arxiv_version}`, `${p.id}__${p.arxiv_id.replace("/", "_")}v${p.arxiv_version}.pdf`],
  ...p.arxiv_extra.map((e) => [p.id, e, `https://arxiv.org/pdf/${e}`, `${p.id}__${e.replace("/", "_")}.pdf`])] : []));

const PDF_SCRIPT = `#!/usr/bin/env python3
"""Download the PDFs listed in pdf_urls.csv from arXiv into ./pdf/.

Uses only the Python standard library. One request every 3 seconds, as arXiv asks;
files that already exist are skipped, so the script can be stopped and restarted.
Usage:  python3 download_pdfs.py
"""
import csv, os, time, urllib.request

os.makedirs("pdf", exist_ok=True)
rows = list(csv.DictReader(open("pdf_urls.csv", encoding="utf-8-sig")))
for n, r in enumerate(rows, 1):
    out = os.path.join("pdf", r["file"])
    if os.path.exists(out) and os.path.getsize(out) > 1000:
        continue
    req = urllib.request.Request(r["url"], headers={"User-Agent": "qip-analysis-data-export (personal research use)"})
    try:
        data = urllib.request.urlopen(req, timeout=120).read()
        if not data.startswith(b"%PDF"):
            raise ValueError("not a PDF")
        open(out, "wb").write(data)
        print(f"[{n}/{len(rows)}] {r['file']}")
    except Exception as e:
        print(f"[{n}/{len(rows)}] FAILED {r['url']}: {e}")
    time.sleep(3)
`;

export function readme(d: DataSet, ps: Paper[], what: string, withPdf: boolean) {
  const m = d.meta;
  return `# QIP accepted papers: data export

Selection: ${what}
Papers in this export: ${ps.length}
Data generated: ${m.generated} · edition: ${m.mode}
Source: accepted-paper listings of QIP 2025, 2026, 2027 and arXiv. Method and limitations: the "Methodology" page of the site.
${m.mode === "public" ? "\nPublic edition: the AI level of a paper is included only when it rests on a statement quoted from the paper. Other papers have an empty ai_level; they are still counted in the site's aggregate charts.\n" : ""}
## Files

- papers.csv: one row per paper (the unit of analysis). Lists inside a cell are separated by " | ".
- papers.json: the same papers with full structure (authors with their institution ids).
- authors.csv: one row per paper, author and institution, with the fractional weight. Use this for any geography analysis.
- institutions.csv: the institutions that occur in this selection, with city, country and coordinates.
- fields.csv, finding_tags.csv, ai_scale.csv: the vocabularies with their definitions.
${withPdf ? "- pdf_urls.csv and download_pdfs.py: the arXiv address of every paper in the selection and a script that downloads them (see below).\n" : ""}
## papers.csv

${PAPER_COLS.map((c) => `- ${c.name}: ${c.desc}`).join("\n")}

## authors.csv

${AUTHOR_COLS.map((c) => `- ${c[0]}${c[1] ? ": " + c[1] : ""}`).join("\n")}

## Counting rules used by the site

- Fractional count: each paper is one point, divided evenly among its authors with a known affiliation, each author's share divided evenly among that author's affiliations. Sum fractional_weight in authors.csv.
- Presence count: number of distinct paper_id per place in authors.csv.
- Shares are relative to the number of papers of the year (see the site for the denominators used in each chart).
${withPdf ? `
## PDFs

The PDFs are not inside this archive: most arXiv papers are under a licence that does not let third parties redistribute them. Run

    python3 download_pdfs.py

in this folder to fetch them from arXiv into ./pdf/ (one every 3 seconds; ${pdfList(ps).length} files, about ${Math.ceil((pdfList(ps).length * 4) / 60)} minutes). File names start with the paper id.
` : ""}
## Caveats

Labels (fields, finding types, AI levels) were assigned by language models following written definitions and may contain errors. AI levels record what a paper states about itself; "0" does not prove that no AI was used. Please read the Methodology page before drawing conclusions.
`;
}

export function buildZip(d: DataSet, ps: Paper[], what: string, withPdf: boolean) {
  const m = d.meta;
  const files: Record<string, Uint8Array> = {
    "README.md": strToU8(readme(d, ps, what, withPdf)),
    "papers.csv": strToU8(papersCsv(ps, d)),
    "papers.json": strToU8(JSON.stringify(ps, null, 1)),
    "authors.csv": strToU8(authorsCsv(ps, d)),
    "institutions.csv": strToU8(institutionsCsv(ps, d)),
    "fields.csv": strToU8(toCsv(["id", "name", "definition"], m.fields.map((f) => [f.id, f.name, f.definition]))),
    "finding_tags.csv": strToU8(toCsv(["id", "name", "definition"], m.finding_tags.map((f) => [f.id, f.name, f.definition]))),
    "ai_scale.csv": strToU8(toCsv(["level", "name", "definition"], m.ai_scale.map((a) => [a.level, a.name, a.definition]))),
  };
  if (withPdf) {
    files["pdf_urls.csv"] = strToU8(toCsv(["paper_id", "arxiv_id", "url", "file"], pdfList(ps)));
    files["download_pdfs.py"] = strToU8(PDF_SCRIPT);
  }
  return new Blob([zipSync(files, { level: 6 }) as BlobPart], { type: "application/zip" });
}

export function save(content: Blob | string, name: string, type = "text/plain;charset=utf-8") {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
