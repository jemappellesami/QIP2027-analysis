// Shared UI pieces: app context, the talk-type filter, paper lists.
import { createContext, useContext, useState, ReactNode } from "react";
import { DataSet, Paper, TalkFilterValue, FIELD_COLORS, arxivUrl, YEARS } from "./data";

export type Ctx = { d: DataSet; year: number; setYear: (y: number) => void; talk: TalkFilterValue; setTalk: (t: TalkFilterValue) => void; isPublic: boolean };
export const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);

/* -------------------------------------------------------------------------------------------
   TalkFilter: self-contained. To remove the filter from the site, delete the <TalkFilter/> line
   in App.tsx; every page then receives talk="all".
------------------------------------------------------------------------------------------- */
export function TalkFilter({ value, onChange }: { value: TalkFilterValue; onChange: (v: TalkFilterValue) => void }) {
  const opts: [TalkFilterValue, string][] = [["all", "All talks"], ["plenary", "Plenary"], ["contributed", "Contributed"]];
  return (
    <div className="seg" role="group" aria-label="Talk type" title="Plenary = plenary, long plenary, short plenary. Contributed = contributed, regular, parallel.">
      {opts.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

export function YearSwitch({ value, onChange, years = YEARS, pending = [] }: { value: number; onChange: (y: number) => void; years?: number[]; pending?: number[] }) {
  return (
    <div className="seg" role="group" aria-label="Year">
      {years.map((y) => <button key={y} aria-pressed={value === y} onClick={() => onChange(y)} title={pending.includes(y) ? "pending source" : `QIP ${y}`}>QIP {y}</button>)}
    </div>
  );
}

export function Seg({ value, onChange, options, label }: { value: string; onChange: (v: any) => void; options: [string, string][]; label?: string }) {
  return (
    <span className="toggle">
      {label && <span className="seg-label">{label}</span>}
      <span className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}</span>
    </span>
  );
}

export const fieldName = (d: DataSet, id: string | null) => d.meta.fields.find((f) => f.id === id)?.name ?? "Unclassified";
export const tagName = (d: DataSet, id: string) => d.meta.finding_tags.find((f) => f.id === id)?.name ?? id;
export const aiName = (d: DataSet, l: number) => d.meta.ai_scale.find((a) => a.level === l)?.name ?? "";

export function AiChip({ p }: { p: Paper }) {
  if (p.ai_level == null) return null;
  if (p.ai_level === 0) return p.ai_explicit_none ? <span className="chip ai0" title="The paper states that no AI was used">AI 0 · stated</span> : null;
  return <span className={`chip ai${p.ai_level}`} title={p.ai_evidence_quote}>AI level {p.ai_level}</span>;
}

export function PaperItem({ p, showYear = false, open = false }: { p: Paper; showYear?: boolean; open?: boolean }) {
  const { d } = useApp();
  const url = arxivUrl(p);
  const insts = [...new Set(p.authors.flatMap((a) => a.affiliations))].map((i) => d.inst.get(i)?.canonical_name).filter(Boolean);
  return (
    <div className="pitem">
      <div className="t">{url ? <a href={url} target="_blank" rel="noreferrer">{p.title}</a> : p.title}</div>
      <div className="a">{p.authors.map((a) => a.name).join(", ")}</div>
      <div className="m">
        {showYear && <span className="chip">{p.year}</span>}
        {p.field_primary && <span className="chip"><i style={{ background: FIELD_COLORS[p.field_primary] }} />{fieldName(d, p.field_primary)}</span>}
        {p.talk_group === "plenary" && <span className="chip">{p.talk_type}</span>}
        {p.award && <span className="chip award">{p.award}</span>}
        <AiChip p={p} />
        {p.finding_tags.map((t) => <span key={t} className="chip" style={{ background: "#f1f4f5" }}>{tagName(d, t)}</span>)}
        {!p.arxiv_id && <span className="chip" style={{ background: "#f6eaea" }}>no arXiv match</span>}
      </div>
      <details open={open}>
        <summary>details</summary>
        {p.ai_evidence_quote && (
          <blockquote className="ev">“{p.ai_evidence_quote}”<footer>AI statement · {p.ai_evidence_location}{p.ai_confidence ? ` · confidence ${p.ai_confidence}` : ""}</footer></blockquote>
        )}
        {p.abstract && <p style={{ marginTop: 8 }}>{p.abstract}</p>}
        {insts.length > 0 && <p className="small"><b>Institutions:</b> {insts.join("; ")}{p.affiliation_confidence && p.affiliation_confidence !== "high" ? ` (affiliation confidence: ${p.affiliation_confidence})` : ""}</p>}
        <p className="small muted">
          {p.id} · {p.talk_type}{p.merged_with.length ? ` · merged talk with ${p.merged_with.join(", ")}` : ""}
          {p.arxiv_id ? ` · arXiv:${p.arxiv_id}v${p.arxiv_version} (${p.arxiv_date})` : ""}{p.arxiv_extra.length ? ` + ${p.arxiv_extra.join(", ")}` : ""}
          {p.field_secondary ? ` · secondary field: ${fieldName(d, p.field_secondary)}` : ""}{p.field_source && p.field_source !== "model" ? ` · field from ${p.field_source}` : ""}
          {p.notes ? ` · ${p.notes}` : ""}
        </p>
      </details>
    </div>
  );
}

export function PaperList({ papers, title, limit = 40, showYear = false, onClose }: { papers: Paper[]; title?: ReactNode; limit?: number; showYear?: boolean; onClose?: () => void }) {
  const [n, setN] = useState(limit);
  return (
    <div>
      {title && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}><h3>{title}</h3>{onClose && <button className="linkbtn" onClick={onClose}>clear</button>}</div>}
      <div className="small muted" style={{ margin: "2px 0 6px" }}>{papers.length} paper{papers.length === 1 ? "" : "s"}</div>
      <div className="plist">{papers.slice(0, n).map((p) => <PaperItem key={p.id} p={p} showYear={showYear} />)}</div>
      {papers.length > n && <button className="linkbtn" style={{ marginTop: 8 }} onClick={() => setN(n + 60)}>show more ({papers.length - n} left)</button>}
    </div>
  );
}

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return <div className="page-head"><div className="kicker">{kicker}</div><h1 style={{ fontSize: "clamp(26px,3.4vw,40px)" }}>{title}</h1>{children && <p>{children}</p>}</div>;
}
export function Pending({ what }: { what: string }) {
  return <div className="pending"><b>Not available yet.</b><br />{what}</div>;
}
export function Stat({ v, l, d }: { v: ReactNode; l: string; d?: ReactNode }) {
  return <div className="stat"><div className="v">{v}</div><div className="l">{l}</div>{d && <div className="d">{d}</div>}</div>;
}
