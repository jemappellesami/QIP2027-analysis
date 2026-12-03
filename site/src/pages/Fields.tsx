import { useState } from "react";
import { useApp, PageHead, PaperList, fieldName } from "../common";
import { filterPapers, FIELD_COLORS, count, pct } from "../data";
import { Treemap } from "../charts";

export function Fields() {
  const { d, year, talk } = useApp();
  const [sel, setSel] = useState<string | null>(null);
  const [useSecondary, setSec] = useState(false);
  const ps = filterPapers(d, year, talk);
  const c = count(ps, (p) => p.field_primary);
  const unclassified = ps.filter((p) => !p.field_primary).length;
  const items = d.meta.fields.map((f) => ({ key: f.id, label: f.name, value: c.get(f.id) || 0, color: FIELD_COLORS[f.id] })).filter((i) => i.value);
  const listed = sel ? ps.filter((p) => p.field_primary === sel || (useSecondary && p.field_secondary === sel)) : [];
  const src = count(ps, (p) => p.field_source);
  return (
    <>
      <PageHead kicker={`Analysis 3 · QIP ${year}`} title="What the papers are about">
        Each paper has one primary field from a fixed list of nine, the same for all three years, so that years can be compared. The list follows the submission topics of QIP 2027. Charts use the primary field.
      </PageHead>
      <div className="grid g-side">
        <div>
          <div className="card">
            <h3>Share of each field</h3>
            <div className="sub">Area is proportional to the number of papers. Click a field to list its papers.{unclassified ? ` ${unclassified} papers are not classified yet.` : ""}</div>
            {items.length ? <Treemap items={items} onClick={(k) => setSel(k === sel ? null : k)} selected={sel} /> : <p className="muted">No classified papers for this selection.</p>}
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Definitions</h3>
            <table className="tbl"><thead><tr><th>Field</th><th className="r">Papers</th><th className="r">Share</th><th>Definition</th></tr></thead><tbody>
              {d.meta.fields.map((f) => (
                <tr key={f.id} className="rowlink" onClick={() => setSel(f.id)} style={sel === f.id ? { background: "#e6f5f7" } : undefined}>
                  <td style={{ whiteSpace: "nowrap" }}><span className="chip"><i style={{ background: FIELD_COLORS[f.id] }} />{f.name}</span></td>
                  <td className="r">{c.get(f.id) || 0}</td><td className="r">{pct(c.get(f.id) || 0, ps.length)}</td><td className="small muted">{f.definition}</td>
                </tr>
              ))}
            </tbody></table>
            <p className="small muted" style={{ marginTop: 10 }}>
              Source of the labels in this selection: {[...src.entries()].map(([k, v]) => `${k} ${v}`).join(", ") || "none"}. If the QIP community publishes its own categorisation, drop it into <code>data/overrides/fields_community.csv</code> and re-run the build; it replaces the model labels.
            </p>
          </div>
        </div>
        <div className="card" style={{ maxHeight: 1000, overflow: "auto" }}>
          {sel ? (
            <>
              <label className="small" style={{ display: "block", marginBottom: 6 }}><input type="checkbox" checked={useSecondary} onChange={(e) => setSec(e.target.checked)} /> also include papers with this as secondary field</label>
              <PaperList key={sel + useSecondary} title={fieldName(d, sel)} papers={listed} limit={20} onClose={() => setSel(null)} />
            </>
          ) : (<><h3>Pick a field</h3><p className="muted small">Click a tile or a row to see exactly which papers were put in that field.</p></>)}
        </div>
      </div>
    </>
  );
}
