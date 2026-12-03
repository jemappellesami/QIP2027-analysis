import { useApp, Stat, PaperItem } from "../common";
import { filterPapers, computeGeo, ranked, count, FIELD_COLORS, AI_COLORS, pct, fmt } from "../data";
import { HBars, StackedBars, Legend } from "../charts";
import { fieldName, aiName } from "../common";

export function Overview() {
  const { d, year, talk } = useApp();
  const ps = filterPapers(d, year, talk);
  const y = d.meta.years[year];
  const geo = computeGeo(ps, d.inst, "fractional");
  const countries = ranked(geo.country), insts = ranked(geo.inst);
  const fields = count(ps, (p) => p.field_primary);
  const agg = d.agg[`${year}|${talk}`];
  const aiAny = agg ? agg.levels[1] + agg.levels[2] + agg.levels[3] : 0;
  const optimal = ps.filter((p) => p.finding_keywords_title.includes("optimal_word")).length;
  const topField = [...fields.entries()].sort((a, b) => b[1] - a[1])[0];
  const full = year === 2027;
  return (
    <>
      <section className="hero">
        <div className="tiles" />
        <h1>What gets accepted at QIP, and how much of it did AI help find?</h1>
        <p>
          An analysis of every accepted paper at the Quantum Information Processing conference in 2025 (Raleigh), 2026 (Riga) and 2027 (Singapore):
          where the papers come from, which fields they belong to, what kind of result they claim, and what the papers themselves say about AI involvement.
        </p>
        <div className="src">
          Showing <b>QIP {year}</b> · {y.place} · {ps.length} papers{talk !== "all" ? ` (${talk} talks only)` : ` in ${y.talks} talks`} ·{" "}
          <a href={y.source} target="_blank" rel="noreferrer">source listing</a>
        </div>
      </section>

      <div className="grid g4">
        <Stat v={ps.length} l="accepted papers" d={Object.entries(y.talk_types).map(([k, v]) => `${v} ${k}`).join(" · ")} />
        <Stat v={countries.length || "–"} l="countries with at least one author" d={countries[0] ? `largest share: ${countries[0].name} (${fmt(countries[0].score)} paper-points)` : "affiliations not available"} />
        <Stat v={agg && agg.n ? pct(aiAny, agg.n) : "–"} l={full ? "of papers disclose some AI involvement" : "of papers mention AI help (keyword scan)"} d={agg && agg.n ? `${aiAny} of ${agg.n} papers; ${agg.levels[2] + agg.levels[3]} at level 2 or 3` : "not rated"} />
        <Stat v={pct(optimal, ps.length)} l="of titles contain the word “optimal”" d={`${optimal} of ${ps.length} titles`} />
      </div>

      <div className="grid g2 section">
        <div className="card">
          <h3>Fields</h3>
          <div className="sub">Primary field of each paper. {topField && <>Largest: {fieldName(d, topField[0])}.</>} <a href="#/fields">Explore fields →</a></div>
          <HBars rows={d.meta.fields.map((f) => ({ key: f.id, label: f.name, value: fields.get(f.id) || 0, color: FIELD_COLORS[f.id], note: pct(fields.get(f.id) || 0, ps.length) })).sort((a, b) => b.value - a.value)} />
        </div>
        <div className="card">
          <h3>AI involvement, as stated in the papers</h3>
          <div className="sub">{full ? "Every 2027 paper was read for an AI-use statement." : "Keyword scan only for this year; disclosure was not yet customary."} <a href="#/ai">Explore AI usage →</a></div>
          {agg && agg.n ? (
            <>
              <StackedBars normalize rows={[{ key: "all", label: `QIP ${year}`, segs: agg.levels.map((v, l) => ({ key: String(l), label: `Level ${l}: ${aiName(d, l)}`, value: v, color: AI_COLORS[l] })) }]} />
              <Legend items={d.meta.ai_scale.map((a) => ({ label: `${a.level} · ${a.name}`, color: AI_COLORS[a.level] }))} />
              <p className="small muted">Level 0 groups “states no AI use” ({agg.explicit_none}) with “no statement found” ({agg.levels[0] - agg.explicit_none}). Absence of a statement is not proof of absence of AI use.</p>
            </>
          ) : <p className="muted">Not rated for this selection.</p>}
        </div>
        <div className="card">
          <h3>Top institutions</h3>
          <div className="sub">Fractional count: one point per paper, split evenly over authors, then over each author’s affiliations. <a href="#/geography">Open the globe →</a></div>
          {insts.length ? <HBars rows={insts.slice(0, 10).map((e) => ({ key: e.key, label: e.name, value: e.score, note: `${e.papers.size} papers` }))} format={(v) => fmt(v)} /> : <p className="muted">Affiliations are not available for this selection.</p>}
        </div>
        <div className="card">
          <h3>Top countries</h3>
          <div className="sub">Same fractional count, summed by country.</div>
          {countries.length ? <HBars rows={countries.slice(0, 10).map((e) => ({ key: e.key, label: e.name, value: e.score, note: `${e.papers.size} papers` }))} format={(v) => fmt(v)} /> : <p className="muted">Affiliations are not available for this selection.</p>}
        </div>
      </div>

      {d.meta.repo_url && (
        <div className="section">
          <div className="card idea" data-testid="idea">
            <h3>Have an idea for a metric?</h3>
            <p>
              I am curious how one could quantify a common feeling: that AI tools accelerate research, so that great discoveries come faster and in greater number.
              The counts on this site are a first attempt. If you have an idea for a metric or a feature to add, please open an issue on the repository.
            </p>
            <p style={{ marginTop: 10 }}>
              <a className="btn primary" href={`${d.meta.repo_url}/issues/new`} target="_blank" rel="noreferrer">Open an issue</a>
              <a className="btn" style={{ marginLeft: 8 }} href={d.meta.repo_url} target="_blank" rel="noreferrer">View the repository</a>
              <a className="linkbtn" style={{ marginLeft: 12 }} href="#/data">or download the data and try it yourself</a>
            </p>
          </div>
        </div>
      )}

      <div className="section">
        <h2>Plenary talks</h2>
        <p className="lead">The papers the programme committee put on the main stage in {year}.</p>
        <div className="card"><div className="plist">{d.papers.filter((p) => p.year === year && p.talk_group === "plenary").map((p) => <PaperItem key={p.id} p={p} />)}</div></div>
      </div>
    </>
  );
}
