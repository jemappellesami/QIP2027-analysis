# Labelling instructions: field and finding type

You label accepted papers of the QIP conference (quantum information theory). For each paper you get: id, title, abstract, arXiv categories. Read each title and abstract yourself and judge it; do NOT write a script or use keyword matching to decide labels.

## Field (exactly one primary, optionally one secondary)

Pick the field of the paper's main contribution. Give a secondary field only when the paper clearly straddles two fields; otherwise null.

- `crypto` — **Quantum cryptography**: Cryptographic primitives, protocols and security proofs involving quantum information: QKD, unclonable cryptography, pseudorandom states/unitaries used as primitives, post-quantum security, proofs of quantumness, delegation and verification protocols with cryptographic assumptions.
- `qec` — **Error correction and fault tolerance**: Quantum codes (LDPC, topological, bosonic), decoders, logical gates, magic-state distillation, fault-tolerance thresholds and overhead, self-correcting memories.
- `learning` — **Quantum learning theory and tomography**: Learning, testing, certifying and benchmarking quantum states, channels, Hamiltonians and processes: tomography, shadow estimation, property testing, sample-complexity bounds, quantum machine-learning theory.
- `manybody` — **Hamiltonian simulation and many-body physics**: Simulating quantum dynamics, preparing ground and Gibbs states, thermalization and mixing, phases of matter, entanglement structure of many-body states, tensor networks, Lieb-Robinson bounds, classical simulability of physical systems.
- `algorithms` — **Quantum algorithms**: Algorithms and speedups for computational problems (optimization, linear algebra, search, number theory, sampling), algorithmic primitives (QSVT, block encodings, walks), circuit synthesis and compilation, resource estimates for algorithms.
- `complexity` — **Complexity theory**: Complexity classes and their relations (QMA, BQP, MIP*, QCMA ...), oracle separations, query and communication complexity, circuit lower bounds, Hamiltonian complexity as a complexity question, nonlocal games studied for their computational power, random circuits and unitary designs as complexity objects, quantum advantage arguments.
- `foundations` — **Quantum foundations**: Nonlocality, Bell inequalities and self-testing, contextuality, causal structure, measurement and reference frames, generalized probabilistic theories, quantum thermodynamics as a foundational question.
- `shannon` — **Quantum Shannon theory and communication**: Channel capacities, coding theorems, entropies and divergences, hypothesis testing, entanglement theory and resource theories, quantum networks and communication protocols without computational assumptions.
- `misc` — **Other topics**: Anything that fits none of the above: metrology and sensing, architectures and hardware-facing theory, experiments, mathematics motivated by quantum information, analogue devices.

Tie-breaking rules:
- Classify by the question answered, not by the tools used. A learning lower bound proved with cryptography is `learning` (secondary `crypto`).
- Pseudorandom states/unitaries: `crypto` when built from or used for cryptographic assumptions/primitives; `complexity` when about designs, random circuits, circuit depth.
- Hamiltonian complexity (QMA-hardness of local Hamiltonian, PCP): `complexity`, secondary `manybody`. Algorithms for ground/Gibbs state preparation or dynamics simulation: `manybody`, secondary `algorithms`.
- Magic-state distillation, logical gates, decoders, fault-tolerant architectures: `qec`.
- Nonlocal games: `complexity` if about MIP*/computational power/compiled games soundness as complexity; `crypto` if compiled with cryptography as the core; `foundations` if about Bell nonlocality, self-testing as physics.
- Entanglement and resource theories: `shannon`.
- Use `misc` sparingly, only when nothing else fits.

## Finding tags (zero or more; usually one to three)

Tag what kind of result the paper CLAIMS in its title/abstract. Only tag what is clearly claimed.

- `optimality` — **Proven optimality or tightness**: The paper proves that a bound, rate, protocol or algorithm is optimal or tight (matching upper and lower bounds), possibly up to constants or log factors.
- `lower_bound` — **Proven lower bound**: A proven limit on resources (queries, samples, depth, overhead, communication) that any method needs.
- `upper_bound` — **Upper bound or improved algorithm**: A new or improved algorithm, protocol or achievability bound with a proven guarantee: a better upper bound on the resources needed.
- `conjecture` — **Conjecture proved or refuted**: The paper resolves a named conjecture or explicitly stated open problem, by proof or by counterexample.
- `complexity` — **Complexity-theoretic statement**: A separation, containment, hardness or completeness result about complexity classes or computational problems.
- `nogo` — **Impossibility or no-go result**: A proof that something cannot be done at all (not a quantitative lower bound): no-go theorems, impossibility of a primitive, non-existence.
- `construction` — **New construction, protocol or code**: An explicit new object: a code, a protocol, a cryptographic scheme, a state or circuit family, a gadget.
- `framework` — **New framework or definition**: A new model, definition, formalism, unifying framework or conceptual viewpoint is the main contribution.
- `experimental` — **Experimental or numerical result**: Evidence comes from an experiment on hardware or from numerical simulation or heuristics rather than proof.

Rules:
- `optimality` requires an explicit claim of optimal/tight/matching bounds (also 'optimal up to log factors'). If so, also add `lower_bound` and/or `upper_bound` only if the abstract presents them as separate contributions.
- `conjecture` requires that a conjecture or a stated open problem/question is resolved (proved, refuted, answered). Merely mentioning or posing a conjecture does not count.
- `upper_bound` covers new/improved algorithms, protocols with proven performance, achievability results.
- `experimental` only when hardware experiments or numerics are a main source of evidence.

## Output

Write one JSON object per line (JSONL), one line per paper, covering EVERY paper of the batch, in the same order, to the output path you are given:

`{"id": "2027-0101", "field_primary": "qec", "field_secondary": null, "field_confidence": "high", "finding_tags": ["construction", "upper_bound"], "why": "one short phrase"}`

`field_confidence` is `high`, `medium` or `low`. Use only the ids listed above. After writing, re-read the file to check it is valid JSONL with the right number of lines, and reply with just the count of lines written.
