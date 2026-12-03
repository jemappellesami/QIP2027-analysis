import { useMemo, useState } from "react";
import { useApp, PageHead, Seg } from "../common";
import { YEARS, YEAR_COLORS, filterPapers, computeGeo, ranked, FIELD_COLORS, AI_COLORS, fmt, pct } from "../data";
import { ShareBars, StackedBars, Legend } from "../charts";

export function Compare() {
  const { d, talk } = useApp();
  const [geoLevel, setGeoLevel] = useState<"country" | "continent" | "inst">("country");
  const have = YEARS.filter((y) => d.meta.years[y]?.papers);
  const missing = YEARS.filter((y) => !have.includes(y));
  const ps = useMemo(() => Object.fromEntries(have.map((y) => [y, filterPapers(d, y, talk)])), [d, talk]);
  const geo = useMemo(() => Object.fromEntries(have.map((y) => [y, computeGeo(ps[y], d.inst, "fractional")])), [ps]);
  const S = (f: (y: number) => number) => have.map((y) => ({ key: String(y), label: `QIP ${y}`, color: YEAR_COLORS[y], n: f(y) }));
  const sAll = S((y) => ps[y].length), sCls = S((y) => ps[y].filter((p) => p.field_primary).length), sTag = S((y) => ps[y].filter((p) => p.finding_model).length);
  const geoYears = have.filter((y) => geo[y].nKnown > 0);
  const top = useMemo(() => {
    const tot = new Map<string, number>();
    for (const y of geoYears) for (const e of geo[y][geoLevel].values()) tot.set(e.key, (tot.get(e.key) || 0) + e.score / geo[y].nKnown);
    return [...tot.entries()].sort((a, b) => b[1] - a[1]).slice(0, geoLevel === "continent" ? 7 : 14).map(([k]) => k);
  }, [geo, geoLevel]);
  const nameOf = (k: string) => { for (const y of geoYears) { const e = geo[y][geoLevel].get(k); if (e) return e.name; } return k; };
  const legend = <Legend items={have.map((y) => ({ label: `QIP ${y} (${ps[y].length} papers)`, color: YEAR_COLORS[y] }))} />;
  return (
    <>
      <PageHead kicker="Comparison" title="QIP 2025, 2026 and 2027 side by side">
        The three editions have different sizes ({have.map((y) => `${d.meta.years[y].papers} in ${y}`).join(", ")}), so everything is shown as a share of that year’s papers, with the count next to each bar and a 95% interval.
        {missing.length > 0 && ` Pending source: ${missing.join(", ")}.`}
      </PageHead>
      <div className="grid g2">
        <div className="card">
          <h3>The word “optimal” in titles</h3>
          <div className="sub">The original count, and the wider keyword families, in titles only.</div>
          {legend}
          <ShareBars cats={d.meta.keyword_families.map((f) => ({ key: f.id, label: f.name }))} series={sAll} k={(c, s) => ps[+s].filter((p) => p.finding_keywords_title.includes(c)).length} />
        </div>
        <div className="card">
          <h3>Keyword families in title + abstract</h3>
          <div className="sub">Papers without an arXiv match contribute their title only.</div>
          {legend}
          <ShareBars cats={d.meta.keyword_families.map((f) => ({ key: f.id, label: f.name }))} series={sAll} k={(c, s) => ps[+s].filter((p) => p.finding_keywords.includes(c)).length} />
        </div>
        <div className="card">
          <h3>Fields</h3>
          <div className="sub">Share of classified papers by primary field.</div>
          {legend}
          <ShareBars cats={d.meta.fields.map((f) => ({ key: f.id, label: f.name }))} series={sCls} k={(c, s) => ps[+s].filter((p) => p.field_primary === c).length} />
        </div>
        <div className="card">
          <h3>Finding types (model method)</h3>
          <div className="sub">Share of tagged papers carrying each tag.</div>
          {legend}
          <ShareBars cats={d.meta.finding_tags.map((f) => ({ key: f.id, label: f.name }))} series={sTag} k={(c, s) => ps[+s].filter((p) => p.finding_tags.includes(c)).length} />
        </div>
        <div className="card">
          <h3>AI levels</h3>
          <div className="sub">2027: every paper read in full. 2025 and 2026: keyword scan only, so the years are not measured the same way; a rise reflects both more AI use and the new habit of disclosing it.</div>
          <StackedBars normalize rows={have.filter((y) => d.agg[`${y}|${talk}`]?.n).map((y) => ({ key: String(y), label: `QIP ${y}`, segs: d.agg[`${y}|${talk}`].levels.map((v, l) => ({ key: String(l), label: `Level ${l}`, value: v, color: AI_COLORS[l] })) }))} />
          <Legend items={d.meta.ai_scale.map((a) => ({ label: `${a.level} · ${a.name}`, color: AI_COLORS[a.level] }))} />
          <table className="tbl"><thead><tr><th>Year</th><th className="r">Rated</th><th className="r">Any AI (1–3)</th><th className="r">Level 2–3</th><th>Depth</th></tr></thead><tbody>
            {have.map((y) => { const a = d.agg[`${y}|${talk}`]; if (!a?.n) return <tr key={y}><td>{y}</td><td colSpan={4} className="muted">not rated</td></tr>; const any = a.levels[1] + a.levels[2] + a.levels[3];
              return <tr key={y}><td>{y}</td><td className="r">{a.n}</td><td className="r">{any} ({pct(any, a.n)})</td><td className="r">{a.levels[2] + a.levels[3]} ({pct(a.levels[2] + a.levels[3], a.n)})</td><td className="muted">{y === 2027 ? "full reading" : "keyword scan"}</td></tr>; })}
          </tbody></table>
        </div>
        <div className="card">
          <h3>Geographic shifts</h3>
          <div className="sub">Share of each year’s fractional points (papers with known affiliations). Top entries over all years.</div>
          <div style={{ marginBottom: 8 }}><Seg value={geoLevel} onChange={setGeoLevel} options={[["continent", "Continents"], ["country", "Countries"], ["inst", "Institutions"]]} /></div>
          {geoYears.length ? (
            <table className="tbl"><thead><tr><th>{geoLevel === "inst" ? "Institution" : geoLevel === "country" ? "Country" : "Continent"}</th>{geoYears.map((y) => <th key={y} className="r" colSpan={2}>{y}</th>)}</tr></thead><tbody>
              {top.map((k) => (
                <tr key={k}><td>{nameOf(k)}</td>
                  {geoYears.map((y) => { const e = geo[y][geoLevel].get(k); const sh = e ? e.score / geo[y].nKnown : 0;
                    return [<td key={y + "a"} className="r">{e ? fmt(e.score) : "–"}</td>, <td key={y + "b"} className="barcell" style={{ minWidth: 70 }}><span style={{ width: `${Math.min(100, sh * (geoLevel === "inst" ? 900 : geoLevel === "country" ? 180 : 130))}%`, background: YEAR_COLORS[y] }} /><em style={{ position: "relative", fontStyle: "normal", fontSize: 11.5, color: "var(--ink-2)", float: "right" }}>{(100 * sh).toFixed(1)}%</em></td>]; })}
                </tr>
              ))}
            </tbody></table>
          ) : <p className="muted">Affiliations not available yet.</p>}
          <p className="small muted" style={{ marginTop: 8 }}>{geoYears.map((y) => `${y}: ${geo[y].nKnown} of ${ps[y].length} papers with known affiliations`).join(" · ")}. 2027 affiliations come from the listing; earlier years from the first page of the arXiv paper.</p>
        </div>
      </div>
    </>
  );
}
