import { useState } from "react";
import { useApp, PageHead, PaperList, Stat, fieldName, aiName, Pending } from "../common";
import { filterPapers, AI_COLORS, pct } from "../data";
import { StackedBars, HBars, Legend } from "../charts";

export function AiUsage() {
  const { d, year, talk, isPublic } = useApp();
  const [pick, setPick] = useState<{ level: number; field?: string } | null>(null);
  const agg = d.agg[`${year}|${talk}`];
  const ps = filterPapers(d, year, talk);
  const full = year === 2027;
  if (!agg || !agg.n) return (<><PageHead kicker={`Analysis 2 · QIP ${year}`} title="AI usage" /><Pending what={`No AI ratings for QIP ${year} with this filter.`} /></>);
  const any = agg.levels[1] + agg.levels[2] + agg.levels[3];
  const segs = (v: number[]) => v.map((x, l) => ({ key: String(l), label: `Level ${l}: ${aiName(d, l)}`, value: x, color: AI_COLORS[l] }));
  const listed = pick ? ps.filter((p) => p.ai_level === pick.level && (!pick.field || p.field_primary === pick.field)) : ps.filter((p) => (p.ai_level ?? 0) >= 3);
  const hiddenCount = pick ? agg[pick.field ? "by_field" : "levels"] && (pick.field ? agg.by_field[pick.field][pick.level] : agg.levels[pick.level]) - listed.length : 0;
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
          <div className="card">
            <h3>By field</h3>
            <div className="sub">Counts per primary field; bars are scaled to 100% so that fields of different size compare. The number on the right is the field’s size. Small fields give unstable shares.</div>
            <StackedBars normalize rows={d.meta.fields.map((f) => ({ key: f.id, label: f.name, segs: segs(agg.by_field[f.id]) })).filter((r) => r.segs.some((s) => s.value)).sort((a, b) => b.segs.reduce((s, x) => s + x.value, 0) - a.segs.reduce((s, x) => s + x.value, 0))}
              onClick={(f, s) => setPick({ level: +s, field: f })} />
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
            title={pick ? `Level ${pick.level}: ${aiName(d, pick.level)}${pick.field ? " · " + fieldName(d, pick.field) : ""}` : "Level 3 papers"} />
          {isPublic && hiddenCount > 0 && <p className="small muted">{hiddenCount} more paper{hiddenCount > 1 ? "s" : ""} counted in the aggregate {hiddenCount > 1 ? "are" : "is"} not listed individually in public mode.</p>}
          {!pick && <p className="small muted" style={{ marginTop: 8 }}>Open “details” on a paper to read the quoted statement.</p>}
        </div>
      </div>
    </>
  );
}
