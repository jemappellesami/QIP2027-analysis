// Small SVG chart components (D3 for scales and layouts, React for the DOM).
import { useEffect, useRef, useState, createContext, useContext, ReactNode } from "react";
import * as d3 from "d3";
import { SEQ, wilson } from "./data";

// ---------- tooltip ----------
type TipState = { x: number; y: number; html: ReactNode } | null;
const TipCtx = createContext<(t: TipState) => void>(() => {});
export function TipProvider({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<TipState>(null);
  return (
    <TipCtx.Provider value={setTip}>
      {children}
      {tip && <div className="tip" style={{ left: Math.min(tip.x + 14, window.innerWidth - 310), top: tip.y + 14 }}>{tip.html}</div>}
    </TipCtx.Provider>
  );
}
export function useTip() {
  const set = useContext(TipCtx);
  return (html: ReactNode) => ({
    onMouseMove: (e: React.MouseEvent) => set({ x: e.clientX, y: e.clientY, html }),
    onMouseLeave: () => set(null),
  });
}

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((es) => setW(Math.max(260, es[0].contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
const trunc = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
export const textOn = (bg: string) => (d3.hsl(bg).l < 0.55 ? "#fff" : "#0e2a33");

// ---------- horizontal bars ----------
export type BarRow = { key: string; label: string; value: number; color?: string; note?: string; tip?: ReactNode };
export function HBars({ rows, max, onClick, selected, format = (v) => String(v), labelWidth }: { rows: BarRow[]; max?: number; onClick?: (k: string) => void; selected?: string | null; format?: (v: number) => string; labelWidth?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const lw = labelWidth ?? Math.min(240, w * 0.42), rh = 26, vw = 92;
  const x = d3.scaleLinear([0, max ?? d3.max(rows, (r) => r.value) ?? 1], [0, Math.max(10, w - lw - vw)]);
  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${w} ${rows.length * rh + 2}`} role="img">
        {rows.map((r, i) => (
          <g key={r.key} transform={`translate(0,${i * rh})`} className={onClick ? "click" : ""} tabIndex={onClick ? 0 : undefined}
            onClick={() => onClick?.(r.key)} onKeyDown={(e) => e.key === "Enter" && onClick?.(r.key)} {...tip(r.tip ?? <><b>{r.label}</b><br />{format(r.value)} {r.note}</>)}>
            <rect x={0} y={0} width={w} height={rh} fill={selected === r.key ? "#e6f5f7" : "transparent"} rx={5} />
            <text className="lbl" x={lw - 8} y={rh / 2 + 4} textAnchor="end" fontWeight={selected === r.key ? 500 : 400}>{trunc(r.label, Math.floor(lw / 6.6))}</text>
            <rect className="bar" x={lw} y={5} width={Math.max(1.5, x(r.value))} height={rh - 10} rx={4} fill={r.color ?? "#1f93a3"} />
            <text className="val" x={lw + x(r.value) + 6} y={rh / 2 + 4}>{format(r.value)}{r.note ? ` · ${r.note}` : ""}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

// ---------- stacked horizontal bars (counts shown inside segments) ----------
export type Seg = { key: string; label: string; value: number; color: string };
export function StackedBars({ rows, normalize = false, onClick }: { rows: { key: string; label: string; segs: Seg[] }[]; normalize?: boolean; onClick?: (row: string, seg: string) => void }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const lw = Math.min(230, w * 0.4), rh = 28, vw = 46;
  const totals = rows.map((r) => d3.sum(r.segs, (s) => s.value));
  const maxT = d3.max(totals) || 1;
  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${w} ${rows.length * rh + 2}`} role="img">
        {rows.map((r, i) => {
          const T = totals[i] || 1;
          const x = d3.scaleLinear([0, normalize ? T : maxT], [0, Math.max(10, w - lw - vw)]);
          let acc = 0;
          return (
            <g key={r.key} transform={`translate(0,${i * rh})`}>
              <text className="lbl" x={lw - 8} y={rh / 2 + 4} textAnchor="end">{trunc(r.label, Math.floor(lw / 6.6))}</text>
              {r.segs.map((s) => {
                const x0 = x(acc); acc += s.value; const ww = x(s.value);
                if (!s.value) return null;
                return (
                  <g key={s.key} className={onClick ? "click" : ""} onClick={() => onClick?.(r.key, s.key)} {...tip(<><b>{r.label}</b><br />{s.label}: {s.value} of {totals[i]} ({((100 * s.value) / T).toFixed(0)}%)</>)}>
                    <rect className="bar" x={lw + x0 + 1} y={5} width={Math.max(1, ww - 2)} height={rh - 10} rx={3} fill={s.color} />
                    {ww > 20 && <text x={lw + x0 + ww / 2} y={rh / 2 + 4} textAnchor="middle" fontSize={11.5} fill={textOn(s.color)} style={{ fill: textOn(s.color) }}>{s.value}</text>}
                  </g>
                );
              })}
              <text className="val" x={lw + x(totals[i]) + 6} y={rh / 2 + 4}>{totals[i]}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- treemap ----------
export function Treemap({ items, onClick, selected, height = 340 }: { items: { key: string; label: string; value: number; color: string }[]; onClick?: (k: string) => void; selected?: string | null; height?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const total = d3.sum(items, (d) => d.value) || 1;
  const root = d3.treemap<any>().size([w, height]).paddingInner(3).round(true)(d3.hierarchy({ children: items } as any).sum((d: any) => d.value).sort((a, b) => (b.value || 0) - (a.value || 0)));
  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${w} ${height}`} role="img">
        {root.leaves().map((l) => {
          const d = l.data as any, ww = l.x1 - l.x0, hh = l.y1 - l.y0, fg = textOn(d.color);
          const words: string[] = d.label.split(" "), lines: string[] = [];
          const maxc = Math.max(6, Math.floor((ww - 16) / 7.2));
          for (const wd of words) { if (lines.length && (lines[lines.length - 1] + " " + wd).length <= maxc) lines[lines.length - 1] += " " + wd; else lines.push(wd); }
          const fit = hh > 30 + lines.length * 15 && ww > 70;
          return (
            <g key={d.key} transform={`translate(${l.x0},${l.y0})`} className="click" tabIndex={0} onClick={() => onClick?.(d.key)} onKeyDown={(e) => e.key === "Enter" && onClick?.(d.key)}
              {...tip(<><b>{d.label}</b><br />{d.value} papers ({((100 * d.value) / total).toFixed(0)}%)</>)}>
              <rect className="bar" width={ww} height={hh} rx={7} fill={d.color} stroke={selected === d.key ? "#0e2a33" : "none"} strokeWidth={2.5} />
              {ww > 44 && hh > 26 && <text x={9} y={22} fontSize={18} fontWeight={700} style={{ fill: fg, fontFamily: "var(--display)" }}>{((100 * d.value) / total).toFixed(0)}%</text>}
              {fit && lines.map((ln, i) => <text key={i} x={9} y={40 + i * 15} fontSize={12.5} style={{ fill: fg }}>{ln}</text>)}
              {fit && <text x={9} y={42 + lines.length * 15} fontSize={11.5} style={{ fill: fg, opacity: 0.85 }}>{d.value} papers</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- heatmap with counts and row percentages ----------
export function Heat({ rows, cols, cell, rowTotal, pctOf = "row", onClick }: { rows: { key: string; label: string }[]; cols: { key: string; label: string }[]; cell: (r: string, c: string) => number; rowTotal: (r: string) => number; pctOf?: "row"; onClick?: (r: string, c: string) => void }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const lw = Math.min(220, w * 0.36), ch = 34, top = 40, tw = 44;
  const cw = (w - lw - tw) / cols.length;
  const maxShare = d3.max(rows.flatMap((r) => cols.map((c) => (rowTotal(r.key) ? cell(r.key, c.key) / rowTotal(r.key) : 0)))) || 1;
  const col = d3.scaleQuantize<string>().domain([0, maxShare]).range(SEQ.slice(0, 7));
  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${w} ${rows.length * ch + top + 4}`} role="img">
        {cols.map((c, j) => <text key={c.key} className="axis" x={lw + j * cw + cw / 2} y={top - 10} textAnchor="middle">{trunc(c.label, Math.max(4, Math.floor(cw / 6.3)))}</text>)}
        <text className="axis" x={w - tw + 6} y={top - 10}>n</text>
        {rows.map((r, i) => {
          const T = rowTotal(r.key);
          return (
            <g key={r.key} transform={`translate(0,${top + i * ch})`}>
              <text className="lbl" x={lw - 8} y={ch / 2 + 4} textAnchor="end">{trunc(r.label, Math.floor(lw / 6.6))}</text>
              {cols.map((c, j) => {
                const v = cell(r.key, c.key), share = T ? v / T : 0, bg = v ? col(share) : "#f4f7f8";
                return (
                  <g key={c.key} className={onClick && v ? "click" : ""} onClick={() => v && onClick?.(r.key, c.key)} {...tip(<><b>{r.label}</b> × <b>{c.label}</b><br />{v} of {T} papers ({(100 * share).toFixed(0)}%)</>)}>
                    <rect className="bar" x={lw + j * cw + 1.5} y={1.5} width={cw - 3} height={ch - 3} rx={5} fill={bg} />
                    <text x={lw + j * cw + cw / 2} y={ch / 2 + 4.5} textAnchor="middle" fontSize={12.5} fontWeight={500} style={{ fill: v ? textOn(bg) : "#b8c6ca" }}>
                      {v}{v > 0 && cw > 62 && <tspan fontWeight={400} fontSize={11} opacity={0.85}> · {(100 * share).toFixed(0)}%</tspan>}
                    </text>
                  </g>
                );
              })}
              <text className="val" x={w - tw + 6} y={ch / 2 + 4}>{T}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ---------- shares by category, one bar per series (year), with Wilson intervals and counts ----------
export type ShareSeries = { key: string; label: string; color: string; n: number };
export function ShareBars({ cats, series, k, maxShare }: { cats: { key: string; label: string }[]; series: ShareSeries[]; k: (cat: string, series: string) => number; maxShare?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const tip = useTip();
  const lw = Math.min(230, w * 0.38), bh = 13, gap = 10, vw = 96;
  const gh = series.length * bh + gap;
  const mx = maxShare ?? Math.min(1, (d3.max(cats.flatMap((c) => series.map((s) => wilson(k(c.key, s.key), s.n)[1]))) || 0.1) * 1.02);
  const x = d3.scaleLinear([0, mx], [0, Math.max(10, w - lw - vw)]);
  const ticks = x.ticks(4);
  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${w} ${cats.length * gh + 24}`} role="img">
        {ticks.map((t) => (<g key={t}><line x1={lw + x(t)} x2={lw + x(t)} y1={0} y2={cats.length * gh} stroke="#e4eef0" /><text className="axis" x={lw + x(t)} y={cats.length * gh + 15} textAnchor="middle">{Math.round(t * 100)}%</text></g>))}
        {cats.map((c, i) => (
          <g key={c.key} transform={`translate(0,${i * gh})`}>
            <text className="lbl" x={lw - 8} y={(gh - gap) / 2 + 4} textAnchor="end">{trunc(c.label, Math.floor(lw / 6.6))}</text>
            {series.map((s, j) => {
              const kk = k(c.key, s.key), p = s.n ? kk / s.n : 0, [lo, hi] = wilson(kk, s.n);
              return (
                <g key={s.key} {...tip(<><b>{c.label}</b> · {s.label}<br />{kk} of {s.n} papers = {(100 * p).toFixed(1)}%<br /><span className="t2">95% interval {(100 * lo).toFixed(0)}–{(100 * hi).toFixed(0)}%</span></>)}>
                  <rect x={lw} y={j * bh} width={w - lw} height={bh} fill="transparent" />
                  <rect className="bar" x={lw} y={j * bh + 1.5} width={Math.max(1.5, x(p))} height={bh - 3} rx={3} fill={s.color} />
                  {s.n > 0 && <line x1={lw + x(lo)} x2={lw + x(Math.min(hi, mx))} y1={j * bh + bh / 2} y2={j * bh + bh / 2} stroke="#0e2a33" strokeWidth={1} opacity={0.55} />}
                  <text className="val" x={lw + x(Math.min(hi, mx)) + 6} y={j * bh + bh / 2 + 4} fontSize={10.5}>{kk}/{s.n}</text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return <div className="legend">{items.map((i) => <span key={i.label}><i style={{ background: i.color }} />{i.label}</span>)}</div>;
}
