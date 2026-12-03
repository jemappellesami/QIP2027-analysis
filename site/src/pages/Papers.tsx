import { useMemo, useState } from "react";
import { useApp, PageHead, PaperItem, fieldName } from "../common";
import { filterPapers } from "../data";

export function Papers() {
  const { d, year, talk, isPublic } = useApp();
  const [q, setQ] = useState(""); const [field, setField] = useState(""); const [ai, setAi] = useState(""); const [tag, setTag] = useState("");
  const [allYears, setAll] = useState(false); const [sort, setSort] = useState("listing"); const [n, setN] = useState(40);
  const base = filterPapers(d, allYears ? null : year, talk);
  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let r = base.filter((p) => {
      if (field && p.field_primary !== field && p.field_secondary !== field) return false;
      if (ai !== "" && (ai === "any" ? !(p.ai_level && p.ai_level > 0) : ai === "none" ? !(p.ai_level === 0 && p.ai_explicit_none) : p.ai_level !== +ai)) return false;
      if (tag && !p.finding_tags.includes(tag)) return false;
      if (!words.length) return true;
      const hay = (p.title + " " + p.authors.map((a) => a.name).join(" ") + " " + p.authors.flatMap((a) => a.affiliations).map((i) => d.inst.get(i)?.canonical_name + " " + d.inst.get(i)?.country).join(" ") + " " + (p.arxiv_id ?? "") + " " + p.id).toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    if (sort === "title") r = [...r].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "ai") r = [...r].sort((a, b) => (b.ai_level ?? -1) - (a.ai_level ?? -1));
    if (sort === "date") r = [...r].sort((a, b) => (b.arxiv_first_date ?? "").localeCompare(a.arxiv_first_date ?? ""));
    return r;
  }, [base, q, field, ai, tag, sort]);
  return (
    <>
      <PageHead kicker={allYears ? "All years" : `QIP ${year}`} title="All papers">Search titles, authors, institutions, countries or arXiv numbers. Open “details” for the abstract, the institutions and, where there is one, the quoted AI statement.</PageHead>
      <div className="card">
        <div className="filters">
          <input type="search" placeholder="Search title, author, institution, country…" value={q} onChange={(e) => { setQ(e.target.value); setN(40); }} aria-label="Search papers" />
          <select value={field} onChange={(e) => setField(e.target.value)} aria-label="Field"><option value="">All fields</option>{d.meta.fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <select value={ai} onChange={(e) => setAi(e.target.value)} aria-label="AI level"><option value="">Any AI level</option><option value="any">Levels 1–3</option>{[3, 2, 1, 0].map((l) => <option key={l} value={l}>Level {l}</option>)}<option value="none">States no AI use</option></select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Finding type"><option value="">Any finding type</option>{d.meta.finding_tags.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort"><option value="listing">Listing order</option><option value="title">Title A–Z</option><option value="ai">AI level</option><option value="date">arXiv date, newest</option></select>
          <label className="small"><input type="checkbox" checked={allYears} onChange={(e) => setAll(e.target.checked)} /> all years</label>
        </div>
        <div className="small muted" style={{ marginBottom: 4 }}>{rows.length} of {base.length} papers{isPublic && ai !== "" ? " · in public mode, AI filters only see papers whose level rests on a quoted statement" : ""}</div>
        <div className="plist">{rows.slice(0, n).map((p) => <PaperItem key={p.id} p={p} showYear={allYears} />)}</div>
        {rows.length > n && <button className="linkbtn" style={{ marginTop: 10 }} onClick={() => setN(n + 80)}>show more ({rows.length - n} left)</button>}
        {!rows.length && <p className="muted">No paper matches.</p>}
      </div>
    </>
  );
}
