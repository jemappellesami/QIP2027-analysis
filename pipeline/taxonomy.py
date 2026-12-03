"""Fixed taxonomies and scales. Single source of truth for agents, pipeline and site."""

LABEL_MODEL = "claude-fable-5-2"   # fields, finding tags, AI reading of 2027, arXiv match review
# Which model did which labelling task (shown on the methodology page).
TASK_MODELS = [
    ("Fields and finding tags, all years (first and second rater)", "claude-fable-5-2"),
    ("AI statements, QIP 2027 full reading (first and second rater)", "claude-fable-5-2"),
    ("Splitting the QIP 2027 affiliation strings into institutions", "claude-fable-5-2"),
    ("Hand review of uncertain arXiv matches, 2025 and 2026", "claude-fable-5-2"),
    ("Affiliations from the first page of the paper, 2025 and 2026", "claude-sonnet-5-5"),
    ("Review of AI keyword hits, 2025 and 2026", "claude-sonnet-5-5"),
]

FIELDS = [
    ("crypto", "Quantum cryptography",
     "Cryptographic primitives, protocols and security proofs involving quantum information: QKD, unclonable cryptography, pseudorandom states/unitaries used as primitives, post-quantum security, proofs of quantumness, delegation and verification protocols with cryptographic assumptions."),
    ("qec", "Error correction and fault tolerance",
     "Quantum codes (LDPC, topological, bosonic), decoders, logical gates, magic-state distillation, fault-tolerance thresholds and overhead, self-correcting memories."),
    ("learning", "Quantum learning theory and tomography",
     "Learning, testing, certifying and benchmarking quantum states, channels, Hamiltonians and processes: tomography, shadow estimation, property testing, sample-complexity bounds, quantum machine-learning theory."),
    ("manybody", "Hamiltonian simulation and many-body physics",
     "Simulating quantum dynamics, preparing ground and Gibbs states, thermalization and mixing, phases of matter, entanglement structure of many-body states, tensor networks, Lieb-Robinson bounds, classical simulability of physical systems."),
    ("algorithms", "Quantum algorithms",
     "Algorithms and speedups for computational problems (optimization, linear algebra, search, number theory, sampling), algorithmic primitives (QSVT, block encodings, walks), circuit synthesis and compilation, resource estimates for algorithms."),
    ("complexity", "Complexity theory",
     "Complexity classes and their relations (QMA, BQP, MIP*, QCMA ...), oracle separations, query and communication complexity, circuit lower bounds, Hamiltonian complexity as a complexity question, nonlocal games studied for their computational power, random circuits and unitary designs as complexity objects, quantum advantage arguments."),
    ("foundations", "Quantum foundations",
     "Nonlocality, Bell inequalities and self-testing, contextuality, causal structure, measurement and reference frames, generalized probabilistic theories, quantum thermodynamics as a foundational question."),
    ("shannon", "Quantum Shannon theory and communication",
     "Channel capacities, coding theorems, entropies and divergences, hypothesis testing, entanglement theory and resource theories, quantum networks and communication protocols without computational assumptions."),
    ("misc", "Other topics",
     "Anything that fits none of the above: metrology and sensing, architectures and hardware-facing theory, experiments, mathematics motivated by quantum information, analogue devices."),
]
FIELD_IDS = [f[0] for f in FIELDS]

FINDING_TAGS = [
    ("optimality", "Proven optimality or tightness", "The paper proves that a bound, rate, protocol or algorithm is optimal or tight (matching upper and lower bounds), possibly up to constants or log factors."),
    ("lower_bound", "Proven lower bound", "A proven limit on resources (queries, samples, depth, overhead, communication) that any method needs."),
    ("upper_bound", "Upper bound or improved algorithm", "A new or improved algorithm, protocol or achievability bound with a proven guarantee: a better upper bound on the resources needed."),
    ("conjecture", "Conjecture proved or refuted", "The paper resolves a named conjecture or explicitly stated open problem, by proof or by counterexample."),
    ("complexity", "Complexity-theoretic statement", "A separation, containment, hardness or completeness result about complexity classes or computational problems."),
    ("nogo", "Impossibility or no-go result", "A proof that something cannot be done at all (not a quantitative lower bound): no-go theorems, impossibility of a primitive, non-existence."),
    ("construction", "New construction, protocol or code", "An explicit new object: a code, a protocol, a cryptographic scheme, a state or circuit family, a gadget."),
    ("framework", "New framework or definition", "A new model, definition, formalism, unifying framework or conceptual viewpoint is the main contribution."),
    ("experimental", "Experimental or numerical result", "Evidence comes from an experiment on hardware or from numerical simulation or heuristics rather than proof."),
]
TAG_IDS = [t[0] for t in FINDING_TAGS]

AI_SCALE = [
    (0, "No AI involvement", "The paper says no AI was used, or no disclosure is found."),
    (1, "Light assistance", "AI helped with writing, editing, literature search, or code and numerics."),
    (2, "Contributed to proofs", "AI contributed to proofs or to the technical arguments."),
    (3, "Discovered the central result", "AI discovered the central idea or result, and the humans checked it."),
]

# Keyword families for the keyword method. Regexes are applied case-insensitively to title and to title+abstract.
KEYWORD_FAMILIES = [
    ("optimal_word", 'The word "optimal"', r"\boptimal\b"),
    ("optimal", "optimal / optimality / tight", r"\b(optimal(ly|ity)?|near-optimal|tight(ly|ness)?|sharp(ly)? (bound|threshold|characteri[sz]ation))\b"),
    ("lower_bound", "lower bound", r"\blower[- ]bound(s|ed)?\b"),
    ("upper_bound", "upper bound", r"\bupper[- ]bound(s|ed)?\b"),
    ("conjecture", "conjecture proved / resolved / refuted",
     r"(\b(prov\w*|resolv\w*|settl\w*|disprov\w*|refut\w*|confirm\w*|counterexample\w*|false|answer\w*|clos\w*|solv\w*)\b[^.]{0,80}\b(conjecture\w*|open (problem|question)s?)\b)|(\b(conjecture\w*|open (problem|question)s?)\b[^.]{0,80}\b(prov\w*|resolv\w*|settl\w*|disprov\w*|refut\w*|is false|counterexample\w*|answer\w*|clos\w*|solv\w*)\b)"),
    ("complexity", "hardness / completeness / separation / class names",
     r"\b(hardness|\w+-hard|\w+-complete(ness)?|oracle separation|separations?|QMA\w*|QCMA|BQP\w*|MIP\*?|NP|PSPACE|StoqMA|QIP|PH|BPP|NISQ|QAC0?|NC0?|AC0|PostBQP|QPIP|NEXP|RE)\b"),
    ("nogo", "impossibility / no-go", r"\b(impossib\w+|no-go|no go theorem|cannot be|can not be|does not exist|do not exist|non-?existence|rule[sd]? out)\b"),
]

AI_TERMS = (
    r"artificial intelligence|\bAI\b|\bAIs\b|AI[- ](system|tool|model|assist\w*|generated)|generative|large language model|language model|\bLLMs?\b|"
    r"ChatGPT|OpenAI|\bGPT\b|GPT-?\s?\d|\bo[134]-(mini|pro|preview)\b|\bClaude\b|Anthropic|Gemini|Copilot|\bOpus\b|\bFable\b|\bMythos\b|\bSonnet\b|"
    r"AlphaEvolve|AlphaProof|AlphaGeometry|DeepMind|Deep Think|DeepThink|Grok|\bxAI\b|DeepSeek|Mistral|Llama|Perplexity|Codex|Cursor|Aristotle|"
    r"Harmonic|\bLean\s?4?\b|autoformali[sz]\w*|chatbot|chat bot|AI co-?scientist|FunSearch|Kimi|Qwen|Doubao"
)
