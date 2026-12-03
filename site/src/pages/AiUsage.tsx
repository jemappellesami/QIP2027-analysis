import { useState } from "react";
import { useApp, PageHead, PaperList, Stat, Seg, fieldName, aiName, Pending } from "../common";
import { filterPapers, AI_COLORS, FIELD_COLORS, pct } from "../data";
import { StackedBars, HBars, Legend } from "../charts";

export function AiUsage() {
  const { d, year, talk, isPublic } = useApp();
  const [pick, setPick] = useState<{ level: number; field?: string; inst?: string; country?: string } | null>(null);
  const [grp, setGrp] = useState<"inst" | "country">("inst");
  const [sort, setSort] = useState<"high" | "share" | "n">("high");
  const [norm, setNorm] = useState(false);
  const [minN, setMinN] = useState(5);
  const [more, setMore] = useState(false);
  const [fieldRows, setFieldRows] = useState<"field" | "level">("field");
  const [fieldNorm, setFieldNorm] = useState(true);
  const agg = d.agg[`${year}|${talk}`];
  const ps = filterPapers(d, year, talk);
  const full = year === 2027;
  if (!agg || !agg.n) return (<><PageHead kicker={`Analysis 2 · QIP ${year}`} title="AI usage" /><Pending what={`No AI ratings for QIP ${year} with this filter.`} /></>);
  const any = agg.levels[1] + agg.levels[2] + agg.levels[3];
  const segs = (v: number[]) => v.map((x, l) => ({ key: String(l), label: `Level ${l}: ${aiName(d, l)}`, value: x, color: AI_COLORS[l] }));
  const at = (p: any, pk: NonNullable<typeof pick>) => (!pk.inst || p.authors.some((a: any) => a.affiliations.includes(pk.inst))) &&
    (!pk.country || p.authors.some((a: any) => a.affiliations.some((i: string) => d.inst.get(i)?.country === pk.country)));
  const listed = pick ? ps.filter((p) => p.ai_level === pick.level && (!pick.field || p.field_primary === pick.field) && at(p, pick)) : ps.filter((p) => (p.ai_level ?? 0) >= 3);
  const aggCount = !pick ? 0 : pick.inst ? agg.by_inst?.[pick.inst]?.[pick.level] : pick.country ? agg.by_country?.[pick.country]?.[pick.level] : pick.field ? agg.by_field[pick.field][pick.level] : agg.levels[pick.level];
  const hiddenCount = pick ? (aggCount ?? 0) - listed.length : 0;
  const place = Object.entries((grp === "inst" ? agg.by_inst : agg.by_country) ?? {}).map(([k, v]) => {
    const n = v[0] + v[1] + v[2] + v[3], high = v[2] + v[3];
    return { key: k, label: grp === "inst" ? d.inst.get(k)?.canonical_name ?? k : k, v, n, high, share: high / n };
  }).filter((r) => r.n >= minN).sort((a, b) => (sort === "high" ? b.high - a.high || b.share - a.share : sort === "share" ? b.share - a.share || b.n - a.n : b.n - a.n || b.high - a.high) || a.label.localeCompare(b.label));
  const placeShown = more ? place : place.slice(0, 20);
  const pickTitle = pick ? `Level ${pick.level}: ${aiName(d, pick.level)}${pick.field ? " · " + fieldName(d, pick.field) : ""}${pick.inst ? " · " + (d.inst.get(pick.inst)?.canonical_name ?? "") : ""}${pick.country ? " · " + pick.country : ""}` : "Level 3 papers";
  const tools = Object.entries(agg.tools).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const uses = Object.entries(agg.uses).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <PageHead kicker={`Analysis 2 · QIP ${year}`} title="How much AI was involved">
        {full
          ? "Every QIP 2027 paper was read for a statement about AI use: abstract, acknowledgements, dedicated AI sections, footnotes and the end of the paper. A paper is rated by what it says about itself, at the highest level it discloses."
          : `For QIP ${year}, AI disclosure was not yet customary. The papers were only scanned for AI-related terms, and each hit was checked to see whether it describes how the paper was produced.`}
      </PageHead>
      <div className="caveat">
        <b>Read this before the numbers.</b> QIP 2027 required authors to declare generative-AI contributions, but in a submission form visible only to conference administrators; a public statement in the arXiv paper was only encouraged.
        So level 0 means “the paper says no AI was used” ({agg.explicit_none}) or “no statement was found in the paper” ({agg.levels[0] - agg.explicit_none}). It does not prove that no AI was used.
        Levels 1–3 rest on a sentence quoted from the paper. <a href="#/methodology">Details</a>
      </div>
      <div className="grid g4">
        <Stat v={pct(any, agg.n)} l="papers with a stated AI contribution" d={`${any} of ${agg.n}`} />
        <Stat v={agg.levels[1]} l="level 1 · light assistance" d={pct(agg.levels[1], agg.n)} />
        <Stat v={agg.levels[2]} l="level 2 · contributed to proofs" d={pct(agg.levels[2], agg.n)} />
        <Stat v={agg.levels[3]} l="level 3 · found the central result" d={pct(agg.levels[3], agg.n)} />
      </div>
      <div className="grid g-side section">
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card">
            <h3>Overall</h3>
            <div className="sub">Number of papers at each level. Click a segment to list its papers.</div>
            <StackedBars normalize rows={[{ key: "all", label: `QIP ${year}`, segs: segs(agg.levels) }]} onClick={(_, s) => setPick({ level: +s })} />
            <Legend items={d.meta.ai_scale.map((a) => ({ label: `${a.level} · ${a.name}`, color: AI_COLORS[a.level] }))} />
          </div>
          <div className="card" data-testid="ai-by-field">
            <h3>{fieldRows === "field" ? "AI levels within each field" : "Fields within each AI level"}</h3>
            <div className="sub">
              {fieldRows === "field"
                ? "One row per primary field, split by AI level: how much AI involvement does each field state?"
                : "One row per AI level, split by primary field: which fields do the papers of a level come from? The “All papers” row is the reference: a field is over-represented at a level when its segment there is wider than in that row."}
              {" "}The number on the right is the row’s number of papers; small rows give unstable shares. Click a segment to list its papers.
            </div>
            <div className="controls" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", margin: "10px 0 6px" }}>
              <Seg label="Rows" value={fieldRows} onChange={setFieldRows} options={[["field", "Fields"], ["level", "AI levels"]]} />
              <Seg label="Bars" value={fieldNorm ? "share" : "count"} onChange={(v) => setFieldNorm(v === "share")} options={[["share", "Shares"], ["count", "Counts"]]} />
            </div>
            {fieldRows === "field" ? (
              <StackedBars normalize={fieldNorm} rows={d.meta.fields.map((f) => ({ key: f.id, label: f.name, segs: segs(agg.by_field[f.id]) })).filter((r) => r.segs.some((s) => s.value)).sort((a, b) => b.segs.reduce((s, x) => s + x.value, 0) - a.segs.reduce((s, x) => s + x.value, 0))}
                onClick={(f, s) => setPick({ level: +s, field: f })} />
            ) : (
              <>
                <StackedBars normalize={fieldNorm}
                  rows={[...[3, 2, 1, 0].map((l) => ({ key: String(l), label: `Level ${l} · ${aiName(d, l)}`, segs: d.meta.fields.map((f) => ({ key: f.id, label: f.name, value: agg.by_field[f.id][l], color: FIELD_COLORS[f.id] })) })),
                    { key: "all", label: "All papers", segs: d.meta.fields.map((f) => ({ key: f.id, label: f.name, value: agg.by_field[f.id].reduce((a, b) => a + b, 0), color: FIELD_COLORS[f.id] })) }].filter((r) => r.segs.some((s) => s.value))}
                  onClick={(l, f) => { if (l !== "all") setPick({ level: +l, field: f }); }} />
                <Legend items={d.meta.fields.filter((f) => agg.by_field[f.id].some((v) => v)).map((f) => ({ label: f.name, color: FIELD_COLORS[f.id] }))} />
              </>
            )}
          </div>
          <div className="card" data-testid="ai-by-place">
            <h3>By {grp === "inst" ? "institution" : "country"}</h3>
            <div className="sub">
              Papers with at least one author from the {grp === "inst" ? "institution" : "country"}, split by AI level. A paper counts once for every {grp === "inst" ? "institution" : "country"} on it, so rows overlap.
              The statement belongs to the paper, not to an author: a row says where AI-assisted papers were co-written, not who used the AI. Click a segment to list its papers.
            </div>
            <div className="controls" style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", margin: "10px 0 6px" }}>
              <Seg label="Group" value={grp} onChange={(v) => { setGrp(v); setMore(false); }} options={[["inst", "Institutions"], ["country", "Countries"]]} />
              <Seg label="Sort" value={sort} onChange={setSort} options={[["high", "Level 2–3 papers"], ["share", "Level 2–3 share"], ["n", "All papers"]]} />
              <Seg label="Bars" value={norm ? "share" : "count"} onChange={(v) => setNorm(v === "share")} options={[["count", "Counts"], ["share", "Shares"]]} />
              <Seg label="At least" value={String(minN)} onChange={(v) => { setMinN(+v); setMore(false); }} options={[["3", "3 papers"], ["5", "5"], ["10", "10"]]} />
            </div>
            {place.length === 0 ? <p className="small muted">No {grp === "inst" ? "institution" : "country"} has {minN} or more rated papers with this filter.</p> : (
              <>
                <StackedBars normalize={norm} rows={placeShown.map((r) => ({ key: r.key, label: r.label, segs: segs(r.v) }))} onClick={(k, s) => setPick({ level: +s, [grp === "inst" ? "inst" : "country"]: k })} />
                <div className="small muted" style={{ marginTop: 6 }}>
                  {placeShown.length} of {place.length} {grp === "inst" ? "institutions" : "countries"} with at least {minN} rated papers. The number on the right is the row’s number of papers. With so few papers per row, shares are unstable.
                  {place.length > 20 && <> <button className="linkbtn" onClick={() => setMore(!more)}>{more ? "show top 20" : "show all"}</button></>}
                </div>
              </>
            )}
          </div>
          {full && (
            <div className="grid g2">
              <div className="card"><h3>What the AI was used for</h3><div className="sub">Papers with a stated AI contribution; a paper can list several uses.</div><HBars rows={uses.map(([k, v]) => ({ key: k, label: k, value: v, note: pct(v, any) }))} labelWidth={110} /></div>
              <div className="card"><h3>Systems named</h3><div className="sub">As written in the papers (versions kept as stated).</div><HBars rows={tools.map(([k, v]) => ({ key: k, label: k, value: v }))} labelWidth={150} /></div>
            </div>
          )}
        </div>
        <div className="card" style={{ maxHeight: 1100, overflow: "auto" }}>
          <PaperList key={JSON.stringify(pick)} papers={listed} limit={15} onClose={pick ? () => setPick(null) : undefined}
            title={pickTitle} />
          {isPublic && hiddenCount > 0 && <p className="small muted">{hiddenCount} more paper{hiddenCount > 1 ? "s" : ""} counted in the aggregate {hiddenCount > 1 ? "are" : "is"} not listed individually in public mode.</p>}
          {!pick && <p className="small muted" style={{ marginTop: 8 }}>Open “details” on a paper to read the quoted statement.</p>}
        </div>
      </div>
    </>
  );
}
