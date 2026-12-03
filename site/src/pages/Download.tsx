import { useMemo, useState } from "react";
import { useApp, PageHead, fieldName } from "../common";
import { YEARS } from "../data";
import { PAPER_COLS, AUTHOR_COLS, buildZip, papersCsv, pdfList, save } from "../export";

const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

export function Download() {
  const { d, isPublic } = useApp();
  const [years, setYears] = useState<number[]>([...YEARS]);
  const [field, setField] = useState("");
  const [levels, setLevels] = useState<string[]>([]);       // empty = any
  const [country, setCountry] = useState("");
  const [instName, setInstName] = useState("");
  const insts = useMemo(() => { const used = new Set(d.papers.flatMap((p) => p.authors.flatMap((a) => a.affiliations))); return d.institutions.filter((i) => used.has(i.id)).sort((a, b) => a.canonical_name.localeCompare(b.canonical_name)); }, [d]);
  const countries = useMemo(() => [...new Set(insts.map((i) => i.country))].sort(), [insts]);
  const inst = insts.find((i) => i.canonical_name.toLowerCase() === instName.trim().toLowerCase());
  const ps = useMemo(() => d.papers.filter((p) =>
    years.includes(p.year) && (!field || p.field_primary === field || p.field_secondary === field) &&
    (!levels.length || levels.includes(p.ai_level == null ? "none" : String(p.ai_level))) &&
    (!country || p.authors.some((a) => a.affiliations.some((i) => d.inst.get(i)?.country === country))) &&
    (!instName.trim() || (inst && p.authors.some((a) => a.affiliations.includes(inst.id))))), [d, years, field, levels, country, instName, inst]);
  const parts = [years.length === YEARS.length ? "all years" : years.length ? "QIP " + [...years].sort().join(", ") : "no year",
    field && "field: " + fieldName(d, field), levels.length && "AI level: " + levels.map((l) => (l === "none" ? "not rated" : l)).join(", "),
    country && "country: " + country, instName.trim() && "institution: " + (inst?.canonical_name ?? instName + " (not found)")].filter(Boolean) as string[];
  const what = parts.join("; ");
  const all = years.length === YEARS.length && parts.length === 1;
  const slug = all ? "all" : parts.join("_").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const nPdf = pdfList(ps).length;
  const reset = () => { setYears([...YEARS]); setField(""); setLevels([]); setCountry(""); setInstName(""); };
  return (
    <>
      <PageHead kicker="Data" title="Download the data">
        Everything this site shows is computed from one table of papers. Take all of it, or a selection, and run your own analysis with your own criteria.
        Files are built in your browser from the data already loaded; nothing is sent anywhere.
      </PageHead>
      <div className="grid g-side">
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card">
            <h3>1 · Choose the papers</h3>
            <div className="sub">Leave everything as it is to get all {d.papers.length} papers.</div>
            <div className="dl-form">
              <div className="dl-row"><span className="seg-label">Year</span>
                <span className="seg" role="group" aria-label="Year">{YEARS.map((y) => <button key={y} aria-pressed={years.includes(y)} onClick={() => setYears(toggle(years, y))}>QIP {y}</button>)}</span></div>
              <div className="dl-row"><span className="seg-label">AI level</span>
                <span className="seg" role="group" aria-label="AI level">
                  <button aria-pressed={!levels.length} onClick={() => setLevels([])}>Any</button>
                  {d.meta.ai_scale.map((a) => <button key={a.level} title={a.name} aria-pressed={levels.includes(String(a.level))} onClick={() => setLevels(toggle(levels, String(a.level)))}>{a.level}</button>)}
                  <button title="Not rated, or hidden in the public edition" aria-pressed={levels.includes("none")} onClick={() => setLevels(toggle(levels, "none"))}>no level</button>
                </span></div>
              <div className="dl-row"><label className="seg-label" htmlFor="dl-field">Field</label>
                <select id="dl-field" value={field} onChange={(e) => setField(e.target.value)}><option value="">Any field</option>{d.meta.fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
              <div className="dl-row"><label className="seg-label" htmlFor="dl-country">Country</label>
                <select id="dl-country" value={country} onChange={(e) => setCountry(e.target.value)}><option value="">Any country</option>{countries.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="dl-row"><label className="seg-label" htmlFor="dl-inst">Institution</label>
                <input id="dl-inst" type="search" list="dl-insts" placeholder="Any institution (type to search)" value={instName} onChange={(e) => setInstName(e.target.value)} />
                <datalist id="dl-insts">{insts.map((i) => <option key={i.id} value={i.canonical_name} />)}</datalist></div>
            </div>
            {instName.trim() && !inst && <p className="small" style={{ color: "#a33" }}>No institution with exactly this name; pick one from the suggestions.</p>}
            {isPublic && levels.length > 0 && <p className="small muted">Public edition: a paper has a level here only when it rests on a quoted statement; the others are under “no level”.</p>}
            <p style={{ marginTop: 12 }} data-testid="dl-count"><b>{ps.length}</b> paper{ps.length === 1 ? "" : "s"} selected <span className="muted">({what})</span>{!all && <> · <button className="linkbtn" onClick={reset}>reset</button></>}</p>
          </div>
          <div className="card">
            <h3>2 · Choose the format</h3>
            <div className="sub">Each download contains exactly the papers selected above.</div>
            <div className="dl-opts">
              <div><button className="btn primary" disabled={!ps.length} onClick={() => save(buildZip(d, ps, what, false), `qip-data_${slug}.zip`)}>ZIP · data and documentation</button>
                <p className="small muted">papers.csv, papers.json, authors.csv, institutions.csv, the vocabularies and a README that explains every column. The recommended download.</p></div>
              <div><button className="btn" disabled={!ps.length} onClick={() => save(buildZip(d, ps, what, true), `qip-data-with-pdf-script_${slug}.zip`)}>ZIP · same, plus the PDFs ({nPdf})</button>
                <p className="small muted">Adds the arXiv address of each paper and a small script, <code>download_pdfs.py</code>, that fetches the {nPdf} PDFs to your computer (about {Math.max(1, Math.ceil((nPdf * 4) / 60))} min). The PDFs themselves are not in the archive: most arXiv papers may not be redistributed by third parties, and a browser cannot fetch them in bulk.</p></div>
              <div><button className="btn" disabled={!ps.length} onClick={() => save(papersCsv(ps, d), `qip-papers_${slug}.csv`, "text/csv;charset=utf-8")}>CSV · papers table only</button>
                <button className="btn" style={{ marginLeft: 8 }} disabled={!ps.length} onClick={() => save(JSON.stringify(ps, null, 1), `qip-papers_${slug}.json`, "application/json")}>JSON</button>
                <p className="small muted">One file, for a quick look in a spreadsheet or a script.</p></div>
            </div>
          </div>
        </div>
        <div className="card" style={{ alignSelf: "start" }}>
          <h3>Download everything</h3>
          <div className="sub">All three years, every label, with documentation.</div>
          <button className="btn primary" onClick={() => save(buildZip(d, d.papers, "all years", false), "qip-data_all.zip")}>Everything (ZIP)</button>
          <button className="btn" style={{ marginTop: 8 }} onClick={() => save(buildZip(d, d.papers, "all years", true), "qip-data-with-pdf-script_all.zip")}>Everything + PDF script (ZIP)</button>
          <p className="small muted" style={{ marginTop: 10 }}>Data generated {d.meta.generated}. Labels are automated and may contain errors: read the <a href="#/methodology">methodology</a> first.{isPublic ? " This is the public edition: AI levels without a quoted statement are left empty." : ""}</p>
        </div>
      </div>

      <div className="section method">
        <h2>How the data is structured</h2>
        <p>The unit is the paper: one row per accepted paper, even when several papers were merged into one talk (they share a <code>talk_id</code>). Three tables link through ids:</p>
        <ul>
          <li><b>papers</b>: one row per paper, with its labels. Key: <code>id</code>.</li>
          <li><b>authors</b>: one row per paper, author and institution. Keys: <code>paper_id</code>, <code>institution_id</code>. This is the table for geography: it carries the fractional weight.</li>
          <li><b>institutions</b>: one row per institution, with place and coordinates. Key: <code>id</code>.</li>
        </ul>
        <h3>papers.csv</h3>
        <table className="tbl"><thead><tr><th>Column</th><th>Meaning</th></tr></thead><tbody>{PAPER_COLS.map((c) => <tr key={c.name}><td><code>{c.name}</code></td><td>{c.desc}</td></tr>)}</tbody></table>
        <h3>authors.csv</h3>
        <table className="tbl"><thead><tr><th>Column</th><th>Meaning</th></tr></thead><tbody>{AUTHOR_COLS.map((c) => <tr key={c[0]}><td><code>{c[0]}</code></td><td>{c[1]}</td></tr>)}</tbody></table>
        <h3>Reproducing the site’s numbers</h3>
        <ul>
          <li>Fractional geography: sum <code>fractional_weight</code> in authors.csv by institution, city, state, country or continent.</li>
          <li>Presence count: count distinct <code>paper_id</code> per place.</li>
          <li>AI by field: cross <code>ai_level</code> with <code>field_primary</code> in papers.csv.</li>
          <li>Keyword counts: <code>finding_keywords_title</code> contains <code>optimal_word</code> for the word “optimal” in a title.</li>
        </ul>
      </div>
    </>
  );
}
