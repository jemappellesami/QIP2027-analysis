import { useMemo, useState } from "react";
import { useApp, PageHead, Seg, PaperList, Pending } from "../common";
import { filterPapers, computeGeo, ranked, GeoMode, fmt, GeoEntry } from "../data";
import { GlobeView, Sel, cityGlyph } from "../GlobeView";

function Board({ title, rows, mode, onPick, selected, limit = 15 }: { title: string; rows: GeoEntry[]; mode: GeoMode; onPick?: (k: string) => void; selected?: string | null; limit?: number }) {
  const [all, setAll] = useState(false);
  const max = rows[0]?.score || 1;
  const shown = all ? rows : rows.slice(0, limit);
  return (
    <div className="card">
      <h3>{title}</h3>
      <div className="sub">{rows.length} in total</div>
      <div className={all ? "scroll" : ""}>
        <table className="tbl">
          <thead><tr><th></th><th>Name</th><th className="r">{mode === "fractional" ? "Points" : "Papers"}</th><th></th><th className="r">{mode === "fractional" ? "Papers" : ""}</th></tr></thead>
          <tbody>
            {shown.map((e, i) => (
              <tr key={e.key} className={onPick ? "rowlink" : ""} onClick={() => onPick?.(e.key)} style={selected === e.key ? { background: "#e6f5f7" } : undefined}>
                <td className="rank">{i + 1}</td><td>{e.name}{e.sub && <div className="small muted">{e.sub}</div>}</td>
                <td className="r">{fmt(e.score, mode)}</td><td className="barcell"><span style={{ width: `${(100 * e.score) / max}%` }} /></td>
                <td className="r muted">{mode === "fractional" ? e.papers.size : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && <button className="linkbtn" style={{ marginTop: 8 }} onClick={() => setAll(!all)}>{all ? "show fewer" : `show all ${rows.length}`}</button>}
    </div>
  );
}

export function Geography() {
  const { d, year, talk } = useApp();
  const [mode, setMode] = useState<GeoMode>("fractional");
  const [sel, setSel] = useState<Sel>(null);
  const [usView, setUsView] = useState<"country" | "state">("country");
  const ps = useMemo(() => filterPapers(d, year, talk), [d, year, talk]);
  const geo = useMemo(() => computeGeo(ps, d.inst, mode), [ps, d, mode]);
  const byId = useMemo(() => new Map(ps.map((p) => [p.id, p])), [ps]);
  const one = useMemo(() => cityGlyph([{ id: "a", score: 9 }, { id: "b", score: 0.6 }, { id: "c", score: 0.4 }], 10, 7), []);
  const many = useMemo(() => cityGlyph([3, 2, 1.5, 1.2, 1, 0.7, 0.6].map((s, i) => ({ id: String(i), score: s })), 10, 7), []);

  const entry = sel && (sel.kind === "country" ? geo.country.get(sel.key) : sel.kind === "state" ? geo.state.get(sel.key) : sel.kind === "city" ? geo.city.get(sel.key) : geo.inst.get(sel.key));
  const selInsts = sel && entry ? ranked(geo.inst).filter((e) => { const i = d.inst.get(e.key)!; return sel.kind === "country" ? i.country === sel.key : sel.kind === "state" ? i.state === sel.key : sel.kind === "city" ? `${i.city}|${i.country_code}` === sel.key : e.key === sel.key; }) : [];
  const unit = mode === "fractional" ? "paper-points" : "papers";

  return (
    <>
      <PageHead kicker={`Analysis 1 · QIP ${year}`} title="Where the papers come from">
        Each paper is worth one point, divided evenly among its authors; each author’s share is divided evenly among that author’s affiliations.
        Switch to the simpler count, “papers with at least one author from X”, with the toggle.
      </PageHead>
      {geo.nKnown === 0 ? <Pending what={`Affiliations for QIP ${year} have not been extracted yet.`} /> : (
        <>
          <div className="filters">
            <Seg label="Counting" value={mode} onChange={setMode} options={[["fractional", "Fractional points"], ["presence", "Papers with ≥ 1 author"]]} />
            <span className="small muted">{geo.nKnown} of {geo.nPapers} papers have known affiliations{mode === "fractional" ? `; points sum to ${fmt([...geo.country.values()].reduce((s, e) => s + e.score, 0))}` : ""}.</span>
          </div>
          <div className="grid g-side">
            <div>
              <GlobeView geo={geo} mode={mode} inst={d.inst} sel={sel} onSelect={setSel} />
              <div className="card" style={{ marginTop: 14 }}>
                <h3>How to read the markers</h3>
                <div className="enc" style={{ marginTop: 8 }}>
                  <svg className="glyph" width={2 * one.R + 4} height={2 * one.R + 4} style={{ overflow: "visible", justifySelf: "center" }}><circle className="ring" cx={one.R} cy={one.R} r={one.R} />{one.dots.map((c) => <circle key={c.id} className="inst" cx={c.x} cy={c.y} r={c.r} />)}</svg>
                  <div><b>One institution dominates.</b> The dashed ring is the city; its area is the city’s total. Each solid dot is one institution, with area proportional to its score. A ring nearly filled by a single dot means one institution accounts for the city.</div>
                  <svg className="glyph" width={2 * many.R + 4} height={2 * many.R + 4} style={{ overflow: "visible", justifySelf: "center" }}><circle className="ring" cx={many.R} cy={many.R} r={many.R} />{many.dots.map((c) => <circle key={c.id} className="inst" cx={c.x} cy={c.y} r={c.r} />)}</svg>
                  <div><b>Many institutions share.</b> A ring of the same size filled with several smaller dots means the same city total is spread over many institutions. Both examples here have the same total.</div>
                </div>
                <p className="small muted" style={{ marginTop: 10 }}>Countries are shaded on a single-hue scale (square-root steps, so mid-sized contributors stay visible); the United States is split into states. Places with no papers stay neutral. Markers grow as you zoom in, which separates neighbouring cities.</p>
              </div>
            </div>
            <div className="card" style={{ maxHeight: "calc(72vh + 250px)", overflow: "auto" }}>
              {sel && entry ? (
                <>
                  <PaperList
                    title={<>{entry.name}{sel.kind === "city" ? `, ${(entry as any).country}` : ""}</>}
                    onClose={() => setSel(null)}
                    papers={[...entry.papers].map((id) => byId.get(id)!).filter(Boolean)} limit={12}
                  />
                </>
              ) : (
                <>
                  <h3>Select a place</h3>
                  <p className="muted small">Click a country, a US state, a city ring or an institution dot on the globe, or a row in the rankings below, to see its numbers and its papers.</p>
                  <table className="tbl"><tbody>
                    {ranked(geo.continent).map((e) => <tr key={e.key}><td>{e.name}</td><td className="r">{fmt(e.score, mode)}</td><td className="r muted">{((100 * e.score) / (mode === "fractional" ? geo.nKnown : geo.nKnown)).toFixed(0)}%</td></tr>)}
                  </tbody></table>
                </>
              )}
              {sel && entry && (
                <div style={{ borderTop: "1px solid var(--line)", marginTop: 10, paddingTop: 10 }}>
                  <div className="small"><b className="num">{fmt(entry.score, mode)}</b> {unit} · <b className="num">{entry.papers.size}</b> papers with at least one author here</div>
                  {sel.kind !== "inst" && selInsts.length > 0 && (
                    <table className="tbl" style={{ marginTop: 6 }}><tbody>
                      {selInsts.slice(0, 12).map((e) => <tr key={e.key} className="rowlink" onClick={() => setSel({ kind: "inst", key: e.key })}><td>{e.name}</td><td className="r">{fmt(e.score, mode)}</td></tr>)}
                    </tbody></table>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="section">
            <h2>Leaderboards</h2>
            <p className="lead">Click a row to select it on the globe and list its papers above.</p>
            <div className="grid g3">
              <Board title="Institutions" rows={ranked(geo.inst)} mode={mode} onPick={(k) => { setSel({ kind: "inst", key: k }); window.scrollTo({ top: 120, behavior: "smooth" }); }} selected={sel?.kind === "inst" ? sel.key : null} />
              <div>
                <div style={{ marginBottom: 8 }}><Seg value={usView} onChange={setUsView} options={[["country", "Countries"], ["state", "US states"]]} /></div>
                {usView === "country"
                  ? <Board title="Countries" rows={ranked(geo.country)} mode={mode} onPick={(k) => { setSel({ kind: "country", key: k }); window.scrollTo({ top: 120, behavior: "smooth" }); }} selected={sel?.kind === "country" ? sel.key : null} />
                  : <Board title="US states" rows={ranked(geo.state)} mode={mode} onPick={(k) => { setSel({ kind: "state", key: k }); window.scrollTo({ top: 120, behavior: "smooth" }); }} selected={sel?.kind === "state" ? sel.key : null} />}
              </div>
              <div className="grid" style={{ alignContent: "start" }}>
                <Board title="Continents" rows={ranked(geo.continent)} mode={mode} />
                <Board title="Cities" rows={ranked(geo.city)} mode={mode} limit={8} onPick={(k) => { setSel({ kind: "city", key: k }); window.scrollTo({ top: 120, behavior: "smooth" }); }} selected={sel?.kind === "city" ? sel.key : null} />
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
