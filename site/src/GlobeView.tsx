// Interactive globe: countries (and US states) shaded by score; one packed-dot glyph per city.
import { useEffect, useMemo, useRef, useState } from "react";
import Globe from "globe.gl";
import * as d3 from "d3";
import { feature } from "topojson-client";
import { Geo, GeoMode, SEQ, fmt, Institution } from "./data";

const COUNTRY_ALIAS: Record<string, string> = { "United States": "United States of America", "The Netherlands": "Netherlands", "Czech Republic": "Czechia", "Hong Kong SAR China": "Hong Kong", "Russia": "Russia", "South Korea": "South Korea" };
export type Sel = { kind: "country" | "state" | "city" | "inst"; key: string } | null;

let shapes: Promise<any[]> | null = null;
function loadShapes() {
  if (!shapes) {
    const b = import.meta.env.BASE_URL;
    shapes = Promise.all([fetch(`${b}geo/countries-50m.json`).then((r) => r.json()), fetch(`${b}geo/states-10m.json`).then((r) => r.json())]).then(([w, us]) => {
      const countries = (feature(w, w.objects.countries) as any).features.filter((f: any) => f.properties.name !== "United States of America" && f.properties.name !== "Antarctica")
        .map((f: any) => ({ ...f, properties: { kind: "country", name: f.properties.name } }));
      const states = (feature(us, us.objects.states) as any).features.map((f: any) => ({ ...f, properties: { kind: "state", name: f.properties.name } }));
      return [...countries, ...states];
    });
  }
  return shapes;
}

/** Radius in px of a disc whose AREA is proportional to the score. */
export const rOf = (score: number, k: number) => Math.max(2.2, k * Math.sqrt(score));

/** One city glyph: dashed ring = the city's total, each solid dot = one institution. */
export function cityGlyph(insts: { id: string; score: number }[], total: number, k: number) {
  const R = rOf(total, k) + 1.5;
  const root = d3.pack<any>().size([2 * R, 2 * R]).padding(1.2)(d3.hierarchy({ children: insts } as any).sum((d: any) => Math.max(d.score, 1e-6)));
  return { R, dots: root.leaves().map((l) => ({ id: (l.data as any).id, x: l.x, y: l.y, r: Math.max(1.6, l.r) })) };
}

export function GlobeView({ geo, mode, inst, sel, onSelect }: { geo: Geo; mode: GeoMode; inst: Map<string, Institution>; sel: Sel; onSelect: (s: Sel) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const gl = useRef<any>(null);
  const [polys, setPolys] = useState<any[] | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; text: string; sub: string } | null>(null);
  const selRef = useRef(sel); selRef.current = sel;
  const onSel = useRef(onSelect); onSel.current = onSelect;

  useEffect(() => { loadShapes().then(setPolys); }, []);

  const scoreOf = useMemo(() => {
    const cmap = new Map<string, number>();
    for (const c of geo.country.values()) cmap.set(COUNTRY_ALIAS[c.name] ?? c.name, c.score);
    return (f: any) => (f.properties.kind === "state" ? geo.state.get(f.properties.name)?.score : cmap.get(f.properties.name)) ?? 0;
  }, [geo]);
  const maxScore = useMemo(() => Math.max(1, ...[...geo.country.values()].filter((c) => c.name !== "United States").map((c) => c.score), ...[...geo.state.values()].map((s) => s.score)), [geo]);
  const color = useMemo(() => { const s = d3.scaleSqrt([0, maxScore], [0, 1]); const it = d3.interpolateRgbBasis(SEQ); return (v: number) => (v > 0 ? it(0.08 + 0.92 * s(v)) : "#f4f6f5"); }, [maxScore]);
  const k = useMemo(() => { const m = Math.max(1, ...[...geo.city.values()].map((c) => c.score)); return 15 / Math.sqrt(m); }, [geo]);

  // create once
  useEffect(() => {
    if (!wrap.current) return;
    const g = new (Globe as any)(wrap.current, { animateIn: false, rendererConfig: { antialias: true, alpha: true, preserveDrawingBuffer: true } })
      .backgroundColor("rgba(0,0,0,0)").showAtmosphere(true).atmosphereColor("#7fd6e6").atmosphereAltitude(0.12)
      .showGraticules(false).polygonAltitude(0.007).polygonSideColor(() => "rgba(7,58,72,0.25)").polygonStrokeColor(() => "#8fb3bb")
      .polygonsTransitionDuration(0).htmlTransitionDuration(0);
    const mat = g.globeMaterial(); mat.color.set("#cfeaf1"); mat.emissive?.set("#bfe2ea"); mat.emissiveIntensity = 0.35; mat.shininess = 4;
    g.pointOfView({ lat: 38, lng: -42, altitude: 1.75 }, 0);
    g.controls().enableDamping = true; g.controls().minDistance = 115; g.controls().maxDistance = 520; g.controls().zoomSpeed = 0.8;
    const setScale = () => { const a = g.pointOfView().altitude; wrap.current?.style.setProperty("--gs", String(Math.max(0.7, Math.min(3.2, 2.6 / (a + 0.35) - 0.25)))); };
    g.controls().addEventListener("change", setScale); setScale();
    g.htmlElementVisibilityModifier?.((el: HTMLElement, vis: boolean) => { el.style.opacity = vis ? "1" : "0"; el.style.pointerEvents = vis ? "auto" : "none"; });
    gl.current = g;
    (window as any).__globe = g;
    const ro = new ResizeObserver(() => { if (wrap.current) g.width(wrap.current.clientWidth).height(wrap.current.clientHeight); });
    ro.observe(wrap.current);
    return () => { ro.disconnect(); g._destructor?.(); gl.current = null; if (wrap.current) wrap.current.querySelectorAll("canvas,div.scene-container").forEach((n) => n.remove()); };
  }, []);

  // polygons
  useEffect(() => {
    const g = gl.current; if (!g || !polys) return;
    g.polygonsData(polys)
      .polygonCapColor((f: any) => { const s = selRef.current; const on = s && s.kind === f.properties.kind && (s.key === f.properties.name || COUNTRY_ALIAS[s.key] === f.properties.name); return on ? "#f2c14e" : color(scoreOf(f)); })
      .polygonLabel(() => "")
      .onPolygonHover((f: any) => { wrap.current!.style.cursor = f && scoreOf(f) > 0 ? "pointer" : "grab"; (wrap.current as any).__hoverPoly = f; })
      .onPolygonClick((f: any) => {
        if (scoreOf(f) <= 0) return onSel.current(null);
        const name = f.properties.kind === "country" ? Object.keys(COUNTRY_ALIAS).find((kk) => COUNTRY_ALIAS[kk] === f.properties.name && geo.country.has(kk)) ?? f.properties.name : f.properties.name;
        onSel.current({ kind: f.properties.kind, key: name });
      });
  }, [polys, color, scoreOf, geo, sel]);

  // polygon hover tooltip follows the mouse
  const onMove = (e: React.MouseEvent) => {
    const f = (wrap.current as any)?.__hoverPoly;
    if ((e.target as HTMLElement).closest?.(".citymark")) return;
    if (f) { const v = scoreOf(f); const r = wrap.current!.getBoundingClientRect(); setHover({ x: e.clientX - r.left, y: e.clientY - r.top, text: f.properties.name, sub: v > 0 ? `${fmt(v, mode)} ${mode === "fractional" ? "paper-points" : "papers"}` : "no papers" }); } else setHover(null);
  };

  // city glyphs
  useEffect(() => {
    const g = gl.current; if (!g) return;
    const cities = [...geo.city.values()].sort((a, b) => b.score - a.score);
    g.htmlElementsData(cities).htmlLat((c: any) => c.lat).htmlLng((c: any) => c.lon).htmlAltitude(0.012)
      .htmlElement((c: any) => {
        const insts = c.insts.map((id: string) => ({ id, score: geo.inst.get(id)?.score ?? 0 }));
        const { R, dots } = cityGlyph(insts, c.score, k);
        const el = document.createElement("div");
        el.className = "citymark"; el.style.width = el.style.height = `${2 * R}px`; el.style.pointerEvents = "auto";
        el.innerHTML = `<svg width="${2 * R}" height="${2 * R}" style="overflow:visible;display:block"><circle class="ring" cx="${R}" cy="${R}" r="${R}"/>${dots.map((d) => `<circle class="inst" data-id="${d.id}" cx="${d.x}" cy="${d.y}" r="${d.r}"/>`).join("")}</svg>`;
        const show = (ev: MouseEvent) => {
          const t = ev.target as SVGElement; const id = t.getAttribute?.("data-id"); const r = wrap.current!.getBoundingClientRect();
          const i = id ? inst.get(id) : null; const e = id ? geo.inst.get(id) : null;
          setHover({ x: ev.clientX - r.left, y: ev.clientY - r.top, text: i ? i.canonical_name : `${c.name}, ${c.country}`,
            sub: i && e ? `${fmt(e.score, mode)} · ${c.name}` : `${fmt(c.score, mode)} across ${c.insts.length} institution${c.insts.length > 1 ? "s" : ""}` });
        };
        el.addEventListener("mousemove", (ev) => { ev.stopPropagation(); show(ev); });
        el.addEventListener("mouseleave", () => setHover(null));
        el.addEventListener("click", (ev) => { ev.stopPropagation(); const id = (ev.target as SVGElement).getAttribute?.("data-id"); onSel.current(id ? { kind: "inst", key: id } : { kind: "city", key: c.key }); });
        return el;
      });
  }, [geo, k, mode, inst]);

  const legendCity = useMemo(() => {
    const one = cityGlyph([{ id: "a", score: 9 }, { id: "b", score: 0.6 }, { id: "c", score: 0.4 }], 10, 6);
    const many = cityGlyph([3, 2, 1.5, 1.2, 1, 0.7, 0.6].map((s, i) => ({ id: String(i), score: s })), 10, 6);
    return { one, many };
  }, []);

  return (
    <div className="globe-wrap" style={{ height: "min(72vh, 640px)" }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <div ref={wrap} style={{ position: "absolute", inset: 0 }} data-testid="globe" />
      <div className="globe-hint">drag to rotate · scroll to zoom · click for details</div>
      <div className="globe-legend">
        <b>Shading</b>: {mode === "fractional" ? "fractional paper-points" : "papers with ≥ 1 author"} per country / US state
        <div className="ramp" style={{ background: `linear-gradient(90deg, ${SEQ.join(",")})` }} />
        <div className="ends"><span>0</span><span>{fmt(maxScore, mode)}</span></div>
        <div style={{ display: "flex", gap: 14, marginTop: 8, alignItems: "center" }}>
          {[legendCity.one, legendCity.many].map((gph, i) => (
            <div key={i} style={{ textAlign: "center" }}>
              <svg className="glyph" width={2 * gph.R + 2} height={2 * gph.R + 2} style={{ overflow: "visible" }}>
                <circle className="ring" cx={gph.R} cy={gph.R} r={gph.R} />
                {gph.dots.map((d) => <circle key={d.id} className="inst" cx={d.x} cy={d.y} r={d.r} />)}
              </svg>
              <div>{i === 0 ? "one institution dominates" : "many institutions share"}</div>
            </div>
          ))}
        </div>
      </div>
      {hover && <div className="tip" style={{ position: "absolute", left: Math.min(hover.x + 14, (wrap.current?.clientWidth ?? 600) - 240), top: hover.y + 14 }}><b>{hover.text}</b><br /><span className="t2">{hover.sub}</span></div>}
    </div>
  );
}
