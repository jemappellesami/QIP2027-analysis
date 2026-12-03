import { useState } from "react";
import { useApp, PageHead, PaperList, Seg, tagName } from "../common";
import { filterPapers, pct, Paper } from "../data";
import { HBars } from "../charts";

export function Findings() {
  const { d, year, talk } = useApp();
  const [scope, setScope] = useState<"title" | "abstract">("abstract");
  const [pick, setPick] = useState<{ kind: "kw" | "tag"; key: string } | null>(null);
  const ps = filterPapers(d, year, talk);
  const n = ps.length;
  const kwOf = (p: Paper) => (scope === "title" ? p.finding_keywords_title : p.finding_keywords);
  const tagged = ps.filter((p) => p.finding_model).length;
  const listed = pick ? ps.filter((p) => (pick.kind === "kw" ? kwOf(p).includes(pick.key) : p.finding_tags.includes(pick.key))) : [];
  const fam = d.meta.keyword_families;
  return (
    <>
      <PageHead kicker={`Analysis 4 · QIP ${year}`} title="What kind of result the papers claim">
        Two methods side by side. On the left, a plain keyword count that anyone can reproduce. On the right, tags assigned by a language model that read each title and abstract. A paper can fall into several rows, so shares do not add up to 100%.
      </PageHead>
      <div className="grid g-side">
        <div className="grid g2" style={{ alignContent: "start" }}>
          <div className="card">
            <h3>Keyword method</h3>
            <div className="sub">Share of the {n} papers whose {scope === "title" ? "title" : "title or abstract"} matches each family of terms.</div>
            <div style={{ marginBottom: 10 }}><Seg value={scope} onChange={setScope} options={[["title", "Title only"], ["abstract", "Title + abstract"]]} /></div>
            <HBars max={n} rows={fam.map((f) => { const v = ps.filter((p) => kwOf(p).includes(f.id)).length; return { key: f.id, label: f.name, value: v, note: pct(v, n) }; })}
              onClick={(k) => setPick({ kind: "kw", key: k })} selected={pick?.kind === "kw" ? pick.key : null} />
            <p className="small muted" style={{ marginTop: 8 }}>The first row is the original count: the word “optimal” alone. Exact patterns are on the methodology page.{year !== 2027 && " For this year abstracts come from arXiv; papers without an arXiv match are counted on their title only."}</p>
          </div>
          <div className="card">
            <h3>Model method</h3>
            <div className="sub">Share of the {n} papers given each tag by <code>{d.meta.label_model}</code>{tagged < n ? ` (${n - tagged} not tagged yet)` : ""}.</div>
            <div style={{ height: 43 }} />
            <HBars max={n} rows={d.meta.finding_tags.map((t) => { const v = ps.filter((p) => p.finding_tags.includes(t.id)).length; return { key: t.id, label: t.name, value: v, note: pct(v, n), color: "#0a5263" }; })}
              onClick={(k) => setPick({ kind: "tag", key: k })} selected={pick?.kind === "tag" ? pick.key : null} />
            <p className="small muted" style={{ marginTop: 8 }}>Tags describe what the abstract claims, not whether the claim is correct.</p>
          </div>
          <div className="card" style={{ gridColumn: "1 / -1" }}>
            <h3>Where the two methods agree and differ</h3>
            <div className="sub">For the notions both methods cover: papers flagged by keywords (title + abstract), by the model, and by both.</div>
            <table className="tbl"><thead><tr><th>Notion</th><th className="r">Keywords</th><th className="r">Model</th><th className="r">Both</th><th className="r">Keywords only</th><th className="r">Model only</th></tr></thead><tbody>
              {[["optimal", "optimality"], ["lower_bound", "lower_bound"], ["upper_bound", "upper_bound"], ["conjecture", "conjecture"], ["complexity", "complexity"], ["nogo", "nogo"]].map(([k, t]) => {
                const a = ps.filter((p) => p.finding_keywords.includes(k)), b = ps.filter((p) => p.finding_tags.includes(t)); const both = a.filter((p) => p.finding_tags.includes(t)).length;
                return <tr key={k}><td>{tagName(d, t)}</td><td className="r">{a.length}</td><td className="r">{b.length}</td><td className="r">{both}</td><td className="r">{a.length - both}</td><td className="r">{b.length - both}</td></tr>;
              })}
            </tbody></table>
            <p className="small muted" style={{ marginTop: 8 }}>Keywords over-count when a word is used in passing (“a tight analysis”, “NP” in a comparison) and under-count when a result is phrased differently (“matching bounds”). The model reads for the claim. Neither is ground truth.</p>
          </div>
        </div>
        <div className="card" style={{ maxHeight: 1000, overflow: "auto" }}>
          {pick ? <PaperList key={pick.key + scope} title={pick.kind === "kw" ? `Keyword: ${fam.find((f) => f.id === pick.key)?.name}` : tagName(d, pick.key)} papers={listed} limit={20} onClose={() => setPick(null)} />
            : <><h3>Pick a row</h3><p className="muted small">Click a bar to list the papers behind it.</p></>}
        </div>
      </div>
    </>
  );
}
