import { useApp, PageHead, Pending, aiName } from "../common";
import { YEARS, YEAR_COLORS, filterPapers, AI_COLORS, wilson } from "../data";
import { Heat, ShareBars, StackedBars, Legend } from "../charts";

export function Cross() {
  const { d, talk } = useApp();
  const agg = d.agg[`2027|${talk}`];
  const years = YEARS.filter((y) => d.meta.years[y]?.classified);
  const series = years.map((y) => ({ key: String(y), label: `QIP ${y}`, color: YEAR_COLORS[y], n: filterPapers(d, y, talk).filter((p) => p.finding_model).length }));
  const byYear = Object.fromEntries(years.map((y) => [y, filterPapers(d, y, talk)]));
  const aiCols = [0, 1, 2, 3].map((l) => ({ key: String(l), label: `L${l} ${aiName(d, l).split(" ")[0]}` }));
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const tagsRows = d.meta.finding_tags.map((t) => ({ key: t.id, label: t.name }));
  const all = agg ? agg.levels : [0, 0, 0, 0];
  const hi = (v: number[]) => v[2] + v[3];
  return (
    <>
      <PageHead kicker="Analysis 5" title="Does AI involvement go with a kind of result?">
        The hypothesis: since 2026, AI systems help researchers find optimal results, tight bounds and proofs of conjectures, and this shows in what QIP accepts.
        Two questions follow. Within 2027, do papers with heavier AI involvement claim different kinds of results? And across years, did the mix of results shift?
      </PageHead>
      <div className="caveat">
        With a few hundred papers, many cells hold only a handful. Every cell shows its count; intervals are 95% Wilson intervals for a share. A difference of two or three papers is not a trend, and an association between stated AI use and a type of result is not evidence that AI caused it:
        which authors choose to disclose, and in which fields, also differs.
      </div>
      {!agg || !agg.n ? <Pending what="AI ratings for 2027 are not available with this filter." /> : (
        <div className="grid g2">
          <div className="card">
            <h3>AI level × finding type · QIP 2027</h3>
            <div className="sub">Each row is one finding tag (model method). Cells: number of papers with that tag at each AI level, and the share of the row. Bottom row: all papers, for reference.</div>
            <Heat rows={[...tagsRows, { key: "__all", label: "All papers" }]} cols={aiCols} cell={(r, c) => (r === "__all" ? all[+c] : agg.by_tag[r][+c])} rowTotal={(r) => (r === "__all" ? agg.n : sum(agg.by_tag[r]))} />
          </div>
          <div className="card">
            <h3>AI level × field · QIP 2027</h3>
            <div className="sub">Same reading, by primary field.</div>
            <Heat rows={[...d.meta.fields.map((f) => ({ key: f.id, label: f.name })).filter((f) => sum(agg.by_field[f.key])), { key: "__all", label: "All papers" }]} cols={aiCols}
              cell={(r, c) => (r === "__all" ? all[+c] : agg.by_field[r][+c])} rowTotal={(r) => (r === "__all" ? agg.n : sum(agg.by_field[r]))} />
          </div>
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <h3>Share of papers at AI level 2 or 3, by finding type · QIP 2027</h3>
            <div className="sub">“Level 2 or 3” means the paper states that AI contributed to proofs or found the central result. The whisker is the 95% interval; where intervals overlap the “all papers” bar widely, the data cannot tell the rows apart.</div>
            <table className="tbl"><thead><tr><th>Finding type</th><th className="r">Papers</th><th className="r">Level 2–3</th><th className="r">Share</th><th className="r">95% interval</th><th></th></tr></thead><tbody>
              {[{ key: "__all", label: "All papers", v: all }, ...tagsRows.map((t) => ({ ...t, v: agg.by_tag[t.key] }))].map((r) => {
                const n = sum(r.v), k = hi(r.v), [lo, up] = wilson(k, n);
                return (
                  <tr key={r.key} style={r.key === "__all" ? { fontWeight: 500, background: "#f1f9fa" } : undefined}>
                    <td>{r.label}</td><td className="r">{n}</td><td className="r">{k}</td><td className="r">{n ? Math.round((100 * k) / n) + "%" : "–"}</td>
                    <td className="r muted">{n ? `${Math.round(lo * 100)}–${Math.round(up * 100)}%` : ""}</td>
                    <td style={{ width: "34%" }}><svg viewBox="0 0 200 14" style={{ width: "100%", height: 14, display: "block" }} preserveAspectRatio="none">
                      <rect x={0} y={3} width={n ? (200 * k) / n : 0} height={8} rx={2} fill={AI_COLORS[2]} /><line x1={200 * lo} x2={200 * up} y1={7} y2={7} stroke="#0e2a33" strokeWidth={1.2} opacity={0.6} />
                    </svg></td>
                  </tr>
                );
              })}
            </tbody></table>
          </div>
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <h3>AI level by keyword family · QIP 2027</h3>
            <div className="sub">The same question with the keyword method (title + abstract), as a check that does not depend on model tags.</div>
            <StackedBars normalize rows={[{ key: "__all", label: "All papers", segs: all.map((v, l) => ({ key: String(l), label: `Level ${l}`, value: v, color: AI_COLORS[l] })) },
              ...d.meta.keyword_families.map((f) => ({ key: f.id, label: f.name, segs: agg.by_kw[f.id].map((v, l) => ({ key: String(l), label: `Level ${l}`, value: v, color: AI_COLORS[l] })) }))]} />
            <Legend items={d.meta.ai_scale.map((a) => ({ label: `${a.level} · ${a.name}`, color: AI_COLORS[a.level] }))} />
          </div>
        </div>
      )}
      <div className="section">
        <h2>How finding types shift across the years</h2>
        <p className="lead">Share of each year’s papers carrying each tag (model method), with the count behind every bar. Years differ in size, so shares are compared, not counts.</p>
        <div className="card">
          <Legend items={series.map((s) => ({ label: `${s.label} (n = ${s.n})`, color: s.color }))} />
          {series.length ? <ShareBars cats={tagsRows} series={series} k={(c, s) => byYear[+s].filter((p) => p.finding_tags.includes(c)).length} /> : <p className="muted">No tagged papers yet.</p>}
        </div>
      </div>
    </>
  );
}
