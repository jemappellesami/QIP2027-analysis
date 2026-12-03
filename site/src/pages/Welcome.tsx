// Landing page: what the site asks, three headline numbers, and where to go for what.
import { useApp, fieldName } from "../common";
import { YEARS } from "../data";

export function Welcome() {
  const { d } = useApp();
  const m = d.meta;
  const a27 = d.agg["2027|all"];
  const any = a27 ? a27.levels[1] + a27.levels[2] + a27.levels[3] : 0;
  const l3 = a27 ? Object.entries(a27.by_field).map(([f, v]) => [f, v[3]] as [string, number]).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]) : [];
  const share = (tag: string) => YEARS.map((y) => { const ps = d.papers.filter((p) => p.year === y); return ps.length ? Math.round((100 * ps.filter((p) => p.finding_tags.includes(tag)).length) / ps.length) : null; });
  const opt = share("optimality"), conj = share("conjecture");
  const arrow = (xs: (number | null)[]) => xs.map((x) => (x == null ? "–" : `${x}%`)).join(" → ");
  const total = YEARS.reduce((s, y) => s + (m.years[y]?.papers ?? 0), 0);
  const cards: [string, string, string, string][] = [
    ["How much AI went into these papers?", "Every QIP 2027 paper was read for what it says about its own use of AI, from none to “AI found the central result”. Each rating comes with the sentence quoted from the paper.", "#/ai", "AI usage"],
    ["Are more papers settling open questions?", "Optimal bounds, lower bounds, conjectures resolved, impossibility results: how often each kind of claim appears, and how that changed over three years.", "#/findings", "Findings"],
    ["What changed between 2025, 2026 and 2027?", "The three editions side by side: fields, kinds of result, AI statements and geography, as shares with their uncertainty.", "#/compare", "Compare years"],
    ["Do AI use, field and kind of result go together?", "Which fields state the most AI involvement, and whether papers claiming optimality or a resolved conjecture state more of it.", "#/cross", "Cross-analysis"],
    ["Where does the work come from?", "An interactive globe of institutions, cities, US states and countries, with a ranking for each.", "#/geography", "Geography"],
    ["Which fields are represented?", "Cryptography, error correction, complexity, learning, many-body physics and more: the size of each field and its papers.", "#/fields", "Fields"],
    ["Looking for a specific paper?", `All ${total} papers in one searchable, filterable table, with every label and a link to arXiv.`, "#/papers", "All papers"],
    ["Want to run your own analysis?", "Download everything, or a selection, as CSV, JSON or a documented archive, with a script that fetches the PDFs from arXiv.", "#/data", "Data"],
  ];
  return (
    <div className="welcome">
      <section className="hero">
        <div className="kicker">QIP 2025 · 2026 · 2027 — accepted papers</div>
        <h1>Quantum information research in the age of AI</h1>
        <p className="hero-lead">
          How can a list of accepted papers show what AI is doing to fundamental research?
          QIP is the main yearly conference on the theory of quantum information. For its 2027 edition, authors were asked to say how AI contributed to their work.
          This site reads the {total} papers accepted over three editions and counts what can be counted: what the papers state about their use of AI,
          what kind of result they claim, which field they belong to and where they were written.
        </p>
        <p className="hero-sub">An independent, automated analysis; not affiliated with the QIP organisers. Start with one of the numbers below, or pick a question.</p>
      </section>

      <div className="grid g3 hl">
        {a27 && <a className="stat link" href="#/ai"><div className="v">{Math.round((100 * any) / a27.n)}%</div><div className="l">of QIP 2027 papers state some AI involvement</div><div className="d">{any} of {a27.n} papers · {a27.levels[2]} say AI contributed to proofs</div><span className="go">AI usage →</span></a>}
        {a27 && <a className="stat link" href="#/ai"><div className="v">{a27.levels[3]}</div><div className="l">papers say that AI found their central result</div><div className="d">{l3.slice(0, 3).map(([f, n]) => `${n} in ${fieldName(d, f).replace(/^Quantum /, "").replace(/ and .*/, "").toLowerCase().replace("hamiltonian", "Hamiltonian")}`).join(" · ")}</div><span className="go">See which ones →</span></a>}
        <a className="stat link" href="#/compare"><div className="v sm">{arrow(opt)}</div><div className="l">of papers claim a proven optimal or tight result, {YEARS.join(" → ")}</div><div className="d">Conjecture proved or refuted: {arrow(conj)} · labels assigned by a language model</div><span className="go">Compare years →</span></a>
      </div>

      <div className="section">
        <h2>What do you want to know?</h2>
        <div className="grid g4 qcards">
          {cards.map(([q, t, href, label]) => <a key={href} className="card qcard" href={href}><h3>{q}</h3><p>{t}</p><span className="go">{label} →</span></a>)}
        </div>
      </div>

      <div className="section grid g2">
        <div className="card">
          <h3>How to read this site</h3>
          <ul className="read">
            <li><b>AI levels quote the papers.</b> A rating rests on a sentence the authors wrote about their own use of AI, shown next to it. Nothing is inferred from style or topic, so the ratings are faithful to what is written and blind to what is left out.</li>
            <li><b>Fields and kinds of result were assigned by a language model</b> from each title and abstract, following written definitions. They can be wrong for individual papers.</li>
            <li><b>The years are not measured alike.</b> 2027 papers were read in full; 2025 and 2026 were only searched for AI-related terms, at a time when stating AI use was unusual.</li>
            <li><b>The samples are small.</b> With 150 to 230 papers a year, a difference of a few papers is noise.</li>
          </ul>
          <p style={{ marginTop: 10 }}><a href="#/methodology">Full methodology and known limitations →</a></p>
        </div>
        {m.repo_url && (
          <div className="card idea" data-testid="idea">
            <h3>Have an idea for a better metric?</h3>
            <p>
              The open question behind this site is how to quantify a common feeling: that AI tools accelerate research, so that major results come faster and in greater number.
              The counts here are a first attempt, and better measures are welcome. Suggestions for a metric, an experiment or a feature can be made as an issue on the repository.
            </p>
            <p style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <a className="btn primary" href={`${m.repo_url}/issues/new`} target="_blank" rel="noreferrer">Open an issue</a>
              <a className="btn" href="#/data">Download the data</a>
              <a className="btn" href={m.repo_url} target="_blank" rel="noreferrer">View the repository</a>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
