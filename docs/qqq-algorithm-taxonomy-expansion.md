# QQQ Algorithm Intelligence — Expanded Taxonomy

**Registry version:** 0.2.0  
**Catalogue records:** 538  
**Taxonomy categories:** 48  
**Status:** DESIGN_ONLY — no algorithm in this catalogue is thereby implemented, tested, benchmarked, approved or production-enabled.

## Purpose

This is the expanded algorithm and algorithmic-method landscape for the existing QQQ intelligence domain. It extends the original 38-entry catalogue with 500 additional candidate records. It does not create a second master platform, a new execution service, or an autonomous authority.

The taxonomy is deliberately broad: it includes classical algorithms, data-structure procedures, statistical methods, solvers, heuristics, machine-learning methods, AI inference methods, systems algorithms and domain-specific computational methods. The registry records the method type so that a formula, model family, solver, protocol or heuristic is not silently represented as the same kind of thing.

Broad, deduplicated, non-exhaustive capability landscape covering classical algorithms, data structures, statistics, machine learning, optimization, metaheuristics, AI, systems and domain methods. The literature is open-ended; aliases, minor variants and every newly published proposal are not claimed to be exhaustively enumerated.

## Inventory by family

### anomaly (12)

Novelty detection, robust outlier scoring and temporal anomaly methods.

- Statistical thresholding
- Isolation forest
- Change-point detection
- Robust outlier scoring
- Local outlier factor
- One-class support vector machine
- Robust covariance anomaly detection
- Histogram-based outlier score
- Robust principal-component analysis
- Autoencoder anomaly detection
- Extreme-value-tail anomaly scoring
- Seasonal hybrid ESD

### audio (9)

Speech and audio feature processing, alignment, decoding and filtering.

- Short-time Fourier transform
- Mel-frequency cepstral coefficients
- Dynamic time warping
- YIN pitch detection
- Voice activity detection
- Connectionist temporal classification decoding
- Wiener audio filtering
- Adaptive least-mean-squares filtering
- Delay-and-sum beamforming

### bayesian (9)

Bayesian inference, posterior sampling, approximate inference and probabilistic propagation.

- Metropolis-Hastings sampling
- Gibbs sampling
- Hamiltonian Monte Carlo
- No-U-Turn sampler
- Variational inference
- Belief propagation
- Particle filtering
- Bayesian model averaging
- Expectation-maximization estimation

### bioinformatics (10)

Sequence alignment, read mapping, assembly, phylogenetics and biological inference.

- Needleman-Wunsch sequence alignment
- Smith-Waterman local alignment
- BLAST heuristic sequence search
- Burrows-Wheeler read alignment
- Viterbi hidden-Markov decoding
- Baum-Welch parameter estimation
- De Bruijn graph genome assembly
- K-mer counting
- Neighbour-joining phylogeny
- UPGMA phylogenetic clustering

### causal (9)

Causal identification, effect estimation, matching, weighting and quasi-experimental designs.

- Propensity-score matching
- Inverse-probability weighting
- Difference-in-differences estimation
- Instrumental variables two-stage least squares
- Regression discontinuity design
- Synthetic control method
- Causal forest estimation
- Double machine learning
- Do-calculus identification

### compiler (6)

Parsing, grammar recognition and register-allocation procedures.

- Earley parsing
- CYK parsing
- LL parser construction
- LR parser construction
- Register allocation graph colouring
- Common-subexpression elimination

### compression (10)

Entropy coding, dictionary coding, transforms and compact representation.

- Huffman coding
- Arithmetic coding
- Range coding
- Lempel-Ziv-Welch
- Run-length encoding
- Burrows-Wheeler transform
- Delta encoding
- DEFLATE compression
- LZ77 compression
- LZ78 compression

### control (8)

Feedback control, state estimation, robust, adaptive and predictive control.

- PID control
- Linear-quadratic regulator
- Model-predictive control
- Kalman state estimator
- Extended Kalman filter
- Unscented Kalman filter
- Robust H-infinity control
- Adaptive control

### cryptography (14)

Cryptographic primitives, signatures, key derivation and integrity proofs. Inclusion is not certification.

- AES authenticated encryption
- ChaCha20-Poly1305 authenticated encryption
- RSA-OAEP encryption
- Elliptic-curve Diffie-Hellman
- ECDSA digital signatures
- EdDSA digital signatures
- HKDF key derivation
- PBKDF2 password derivation
- Argon2 password hashing
- scrypt password hashing
- HMAC message authentication
- SHA-2 hashing
- SHA-3 hashing
- Merkle-tree proof verification

### data (10)

Probabilistic membership, cardinality, sampling, indexing and set operations.

- Bloom filter
- Cuckoo hashing
- 2-left hashing
- Count-Min Sketch
- HyperLogLog
- Reservoir sampling
- Union-find disjoint sets
- Skip-list operations
- Consistent hashing
- Merkle-tree construction

### database (9)

Joins, indexing, query optimization, transaction visibility and recovery.

- Nested-loop join
- Hash join
- Sort-merge join
- Dynamic-programming query optimization
- B-tree lookup and update
- LSM-tree compaction
- MVCC snapshot visibility
- ARIES database recovery
- Top-k query processing

### deeplearning (17)

Neural architectures, representation learning, graph learning and optimization procedures.

- Multilayer perceptron training
- Convolutional neural network
- Residual network
- U-Net segmentation network
- Vision transformer
- Recurrent neural network
- Long short-term memory network
- Gated recurrent unit
- Transformer encoder-decoder
- Graph convolutional network
- Graph attention network
- GraphSAGE aggregation
- Siamese network learning
- Contrastive representation learning
- Triplet-loss embedding
- Masked autoencoder pretraining
- Dropout regularization

### diffusion (9)

Denoising, score-based, flow-matching and consistency-based generative methods.

- Denoising diffusion probabilistic model
- Denoising diffusion implicit model
- Score-based generative modelling
- Latent diffusion model
- Classifier-guided diffusion
- Flow matching
- Rectified flow
- Consistency model sampling
- Probability-flow ODE sampler

### dimensionality (11)

Feature projection, manifold learning, factorization and representation compression.

- Principal component analysis
- Kernel PCA
- Independent component analysis
- Non-negative matrix factorization
- t-distributed stochastic neighbour embedding
- Uniform manifold approximation and projection
- Isomap embedding
- Locally linear embedding
- Multidimensional scaling
- Factor analysis
- Truncated singular-value decomposition

### distributed (10)

Consensus, logical time, replication, coordination and distributed data processing.

- Raft consensus
- Paxos consensus
- Practical Byzantine fault tolerance
- Gossip dissemination
- Vector-clock ordering
- Lamport logical clocks
- Conflict-free replicated data type merge
- MapReduce execution
- Two-phase commit coordination
- Consistent-hash partition assignment

### explainability (7)

Feature attribution, local surrogates, counterfactuals and dependence analysis.

- SHAP feature attribution
- LIME local surrogate explanation
- Permutation feature importance
- Integrated gradients attribution
- Counterfactual explanation search
- Partial dependence estimation
- Accumulated local effects

### fairness (4)

Fairness preprocessing, post-processing, representation and counterfactual assessment.

- Reweighing fairness preprocessor
- Equalized-odds threshold adjustment
- Fair representation learning
- Counterfactual fairness testing

### finance (8)

Volatility, risk, portfolio construction and financial decision methods.

- GARCH volatility estimation
- EWMA volatility estimation
- Historical-simulation value-at-risk
- Monte-Carlo value-at-risk
- Conditional-value-at-risk optimization
- Risk-parity portfolio allocation
- Binomial option-pricing tree
- Kelly position-sizing optimization

### forecasting (22)

Classical and neural time-series forecasting, decomposition, state-space and intermittent demand.

- Moving average
- Exponential smoothing
- Regression forecasting
- Seasonal decomposition
- Autoregressive model
- Moving-average time-series model
- ARMA
- ARIMA
- Seasonal ARIMA
- SARIMAX
- Vector autoregression
- Vector error-correction model
- Holt linear trend
- Holt-Winters seasonal method
- TBATS
- STL decomposition
- Theta forecasting method
- Croston intermittent-demand method
- Kalman-filter state estimation
- DeepAR probabilistic forecasting
- N-BEATS forecasting
- Temporal fusion transformer forecasting

### game (6)

Adversarial search, game-tree evaluation and equilibrium learning.

- Minimax search
- Alpha-beta pruning
- Expectimax search
- Monte-Carlo game-tree search
- Nash-equilibrium support enumeration
- Regret matching

### generative (12)

Generative modelling, latent-variable modelling, sequence generation and retrieval-augmented workflows.

- Generative adversarial network
- Wasserstein GAN
- Variational autoencoder
- Autoregressive generation
- Normalizing-flow generation
- Energy-based model sampling
- Masked-language-model pretraining
- Denoising autoencoder
- Latent-variable generative modelling
- Classifier-free guidance
- Retrieval-augmented generation pipeline
- Speculative candidate generation

### geospatial (8)

Spatial indexing, geometry predicates, geometry simplification and map matching.

- R-tree spatial indexing
- Geohash spatial partitioning
- H3 hierarchical spatial indexing
- Ray-casting point-in-polygon
- Winding-number point-in-polygon
- Douglas-Peucker geometry simplification
- Hidden-Markov map matching
- Spatial network shortest path

### graph (20)

Traversal, shortest paths, spanning trees, connectivity, flow and ranking.

- Breadth-first search
- Depth-first search
- Dijkstra shortest path
- A* search
- Topological sort
- Bellman-Ford shortest path
- Floyd-Warshall all-pairs shortest path
- Johnson all-pairs shortest path
- Prim minimum spanning tree
- Kruskal minimum spanning tree
- Boruvka minimum spanning tree
- Tarjan strongly connected components
- Kosaraju strongly connected components
- Dinic maximum flow
- Edmonds-Karp maximum flow
- Push-relabel maximum flow
- Hopcroft-Karp bipartite matching
- PageRank
- HITS authority ranking
- Minimum-cost maximum-flow

### health (6)

Survival, epidemiological and clinical-data analysis methods; domain validation is mandatory.

- Cox proportional-hazards estimation
- Kaplan-Meier survival analysis
- Competing-risks cumulative-incidence estimation
- Generalized estimating equations
- Multiple-imputation clinical-data workflow
- Bayesian hierarchical disease mapping

### llm (15)

Tokenization, decoding, attention/inference optimization, expert routing, adaptation and preference optimization.

- Byte-pair encoding
- WordPiece tokenization
- SentencePiece tokenization
- Beam-search decoding
- Top-k sampling
- Nucleus sampling
- Temperature sampling
- Paged attention
- FlashAttention
- Mixture-of-experts gating
- Low-rank adaptation
- Direct preference optimization
- Proximal policy optimization for preference alignment
- Retrieval-augmented decoding
- KV-cache eviction

### metaheuristic (32)

Population, trajectory, swarm, evolutionary and hybrid approximate search. Research proposals require baseline comparison and novelty review.

- Particle swarm optimization
- Ant colony optimization
- Artificial bee colony
- Differential evolution
- CMA-ES
- Evolution strategies
- Evolutionary programming
- Simulated annealing
- Tabu search
- Variable neighbourhood search
- Greedy randomized adaptive search
- Iterated local search
- Firefly algorithm
- Bat algorithm
- Cuckoo search
- Grey wolf optimizer
- Whale optimization algorithm
- Moth-flame optimization
- Salp swarm algorithm
- Sine-cosine algorithm
- Gravitational search algorithm
- Harmony search
- Teaching-learning-based optimization
- Harris hawks optimization
- Slime mould algorithm
- Mayfly optimization
- Flower pollination algorithm
- JAYA optimization
- Artificial ecosystem optimization
- Memetic algorithm
- Scatter search
- Reactive search optimization

### multimodal (7)

Cross-modal representation, fusion, alignment, temporal localization and retrieval.

- Contrastive image-text alignment
- Cross-modal attention fusion
- Late-fusion ensemble
- Early-fusion multimodal encoder
- Audio-text alignment
- Video temporal-action localization
- Multimodal embedding retrieval

### numerical (16)

Linear algebra, iterative solvers, optimization, root-finding, sampling and numerical stability.

- Gaussian elimination
- LU decomposition
- Cholesky decomposition
- QR decomposition
- Singular-value decomposition
- Conjugate-gradient solver
- GMRES iterative solver
- Newton-Raphson root finding
- BFGS quasi-Newton optimization
- L-BFGS optimization
- Adam optimizer
- AdamW optimizer
- RMSProp optimizer
- Kahan compensated summation
- Sobol quasi-Monte-Carlo sampling
- Halton quasi-Monte-Carlo sampling

### optimization (16)

Mathematical programming, continuous optimization, decomposition and constrained search.

- Linear programming
- Constraint solving
- Genetic algorithms
- Dynamic programming
- Simplex method
- Dual simplex method
- Interior-point method
- Branch and bound
- Cutting-plane method
- Branch and cut
- Column generation
- Lagrangian relaxation
- Coordinate descent
- Proximal gradient method
- Alternating direction method of multipliers
- Subgradient optimization

### privacy (6)

Differential privacy and privacy-preserving computation. Formal budget and threat-model review are mandatory.

- Laplace mechanism differential privacy
- Gaussian mechanism differential privacy
- Randomized response
- Private set intersection
- Secure aggregation
- Differentially private stochastic gradient descent

### recommendation (9)

Collaborative, content-based, ranking, hybrid and contextual recommendation.

- User-based collaborative filtering
- Item-based collaborative filtering
- Matrix-factorization recommendation
- Alternating-least-squares recommendation
- Bayesian personalized ranking
- Content-based recommendation
- Hybrid recommender
- Two-tower retrieval model
- Contextual-bandit recommendation

### reconciliation (5)

Algorithmic methods requiring problem-specific evaluation.

- Exact record matching
- Fuzzy record matching
- Duplicate detection
- Conflict and variance analysis
- Many-to-one reconciliation

### reinforcement (27)

Value-based, policy-gradient, actor-critic, model-based, imitation and bandit methods.

- Q-learning
- SARSA
- Expected SARSA
- Monte Carlo control
- Deep Q-network
- Double DQN
- Dueling DQN
- Rainbow DQN
- REINFORCE policy gradient
- Actor-critic
- Advantage actor-critic
- Asynchronous advantage actor-critic
- Proximal policy optimization
- Trust-region policy optimization
- Deep deterministic policy gradient
- Twin delayed DDPG
- Soft actor-critic
- Hindsight experience replay
- Conservative Q-learning
- Implicit Q-learning
- Behaviour cloning
- Monte Carlo tree search
- AlphaZero-style planning
- Upper-confidence-bound bandit
- Thompson sampling bandit
- Model-predictive control for RL
- Generative adversarial imitation learning

### relationships (4)

Algorithmic methods requiring problem-specific evaluation.

- Entity resolution
- Graph matching
- Link prediction
- Community detection

### retrieval (11)

Sparse, dense and hybrid information retrieval, indexing and reranking.

- TF-IDF ranking
- BM25 ranking
- Inverted-index retrieval
- Dense-vector retrieval
- Hybrid sparse-dense retrieval
- Cross-encoder reranking
- Reciprocal-rank fusion
- Maximal marginal relevance
- HNSW approximate nearest-neighbour search
- Inverted-file vector search
- Product quantization

### routing (10)

Travelling-salesperson, vehicle-routing, pickup/delivery and route improvement.

- Held-Karp travelling-salesperson dynamic programming
- Christofides travelling-salesperson approximation
- Nearest-neighbour TSP heuristic
- Clarke-Wright savings heuristic
- Sweep routing heuristic
- 2-opt route improvement
- 3-opt route improvement
- Vehicle-routing local search
- Pickup-and-delivery insertion heuristic
- Time-dependent shortest path

### scheduling (9)

Assignment, precedence, resource allocation, sequencing and timetable construction.

- Critical path method
- Program evaluation and review technique
- Earliest due date scheduling
- Shortest processing time scheduling
- Johnson's two-machine rule
- List scheduling
- Gale-Shapley stable matching
- Hungarian assignment method
- Job-shop branch-and-bound

### search (14)

Exact, ordered, unstructured, spatial and nearest-neighbour lookup.

- Linear search
- Binary search
- Interpolation search
- Exponential search
- Jump search
- Hash/index lookup
- Fibonacci search
- Ternary search
- Galloping search
- Range search
- Nearest-neighbour search
- KD-tree search
- Ball-tree search
- Best-first search

### signal (9)

Transforms, filtering, denoising and spectral analysis.

- Fast Fourier transform
- Cooley-Tukey FFT
- Bluestein FFT
- Wavelet transform
- Savitzky-Golay smoothing
- FIR filter design
- IIR filter design
- LMS adaptive filtering
- Median filtering

### simulation (6)

Discrete-event, agent-based, stochastic and system-dynamics simulation.

- Discrete-event simulation
- Agent-based simulation
- Monte-Carlo simulation
- Latin-hypercube sampling
- System-dynamics simulation
- Gillespie stochastic simulation

### sorting (15)

Ordering, selection and external-memory sorting.

- Merge sort
- Quick sort
- Heap sort
- Insertion sort
- Counting sort
- Radix sort
- Shell sort
- Timsort
- Introsort
- Bucket sort
- Selection sort
- Cocktail shaker sort
- Comb sort
- External merge sort
- Bitonic sort

### statistics (10)

Resampling, hypothesis testing, multiplicity control, survival and robust estimation.

- Bootstrap resampling
- Jackknife estimation
- Permutation testing
- Mann-Whitney U test
- Kolmogorov-Smirnov test
- Benjamini-Hochberg false-discovery control
- Kaplan-Meier survival estimator
- Cox partial-likelihood estimation
- Multiple imputation by chained equations
- Robust M-estimation

### streaming (6)

Online aggregation, heavy hitters, approximate counting and streaming change detection.

- Sliding-window aggregation
- Reservoir stream sampling
- Count-distinct HyperLogLog sketch
- Misra-Gries heavy hitters
- Space-Saving heavy-hitter detection
- Online change-point detection

### strings (11)

Pattern matching, sequence search, edit distance, tries and suffix structures.

- Knuth-Morris-Pratt
- Boyer-Moore
- Rabin-Karp
- Aho-Corasick
- Z algorithm
- Suffix-array construction
- Suffix-tree construction
- Trie search
- Levenshtein distance
- Damerau-Levenshtein distance
- Myers diff algorithm

### supervised (19)

Regression, classification, ensemble learning and supervised estimation.

- Ordinary least squares
- Logistic regression
- Ridge regression
- Lasso regression
- Elastic-net regression
- Support vector machine
- Random forest
- Extra trees ensemble
- AdaBoost
- Gradient boosting
- Naive Bayes
- K-nearest neighbours classifier
- CART decision tree
- Linear discriminant analysis
- Quadratic discriminant analysis
- Gaussian process regression
- Quantile regression
- Huber regression
- Passive-aggressive classifier

### unsupervised (13)

Clustering, density estimation, latent grouping and structure discovery.

- K-means clustering
- Mini-batch K-means
- K-medoids clustering
- DBSCAN clustering
- HDBSCAN clustering
- OPTICS clustering
- Spectral clustering
- Agglomerative clustering
- Mean-shift clustering
- BIRCH clustering
- Affinity propagation
- Gaussian mixture EM
- Self-organizing map

### verification (9)

Property-based testing, fuzzing, symbolic reasoning, model checking and formal constraints.

- Property-based testing
- Coverage-guided fuzz testing
- Symbolic execution
- Bounded model checking
- SAT solving
- SMT solving
- Abstract interpretation
- Differential testing
- Metamorphic testing

### vision (13)

Feature extraction, geometry, optical flow, segmentation, detection and tracking.

- Sobel edge detection
- Canny edge detection
- Hough transform
- Scale-invariant feature transform
- ORB feature detection
- Lucas-Kanade optical flow
- Farneback optical flow
- RANSAC geometric fitting
- Watershed segmentation
- GrabCut segmentation
- Non-maximum suppression
- Optical character recognition decoding
- Kalman object tracking


## Entry contract and evidence discipline

Every record contains a stable ID, name, category, purpose, typed input/output expectations, complexity placeholder, resource and side-effect constraints, test/evidence states, version, owner, independent reviewer, lifecycle state, production flag, method type, maturity classification, reference IDs, evaluation requirements and known limitations.

Current initial states are intentionally conservative:

- Lifecycle: `DESIGN_ONLY`
- Test status: `NOT_RUN`
- Evidence status: `NOT_VERIFIED`
- Complexity: `TO_BE_BENCHMARKED`
- Owner: `UNASSIGNED`
- Independent reviewer: `REQUIRED`
- Production enabled: `false`

`UNASSESSED` means the registry has not yet established maturity or operational fitness. `RESEARCH_REVIEW_REQUIRED` marks proposed or research-heavy metaheuristics that must be checked for reproducibility, novelty and baseline performance before being treated as a distinct capability.

## How QQQ should select an algorithm

1. Define the problem class and objective before naming an algorithm.
2. Verify input type, data grain, scale, missingness, time scope, constraints and privacy classification.
3. Identify exact, approximate, probabilistic, statistical, learning, optimization or control requirements.
4. Choose the simplest well-understood baseline first; keep a strong classical baseline when evaluating newer or metaphor-inspired proposals.
5. Compare candidate methods using representative data, fixed evaluation protocols, independent random seeds where relevant, complexity/resource bounds and declared metrics.
6. Record optimality gaps, uncertainty, calibration, failure modes, sensitivity and distribution-shift risks.
7. Preserve source provenance, version, parameters, environment, test vectors and benchmark artefacts.
8. Require independent review and domain approval before any operational deployment.

No universal ranking is implied. Performance is workload-, dataset-, model-, parameter-, hardware- and objective-dependent.

## Additional evaluation requirements by risk class

- **Metaheuristics:** independent seeds, convergence analysis, statistical comparison to classical baselines, ablations and reproducibility. A new name or biological metaphor is not evidence of a new search mechanism.
- **Machine learning and generative AI:** leakage, calibration, robustness, subgroup performance, drift, memorization, output safety and provenance.
- **Reinforcement learning:** environment/reward integrity, multi-seed evaluation, safe exploration, offline evaluation and sim-to-real limitations.
- **Optimization and logistics:** feasibility, resource and capacity constraints, optimality gaps, sensitivity and operational cost.
- **Cryptography:** vetted implementations, standards-conformant test vectors, key lifecycle and independent cryptographic review.
- **Privacy:** formal privacy accounting, threat model, composition and privacy-utility trade-off.
- **Finance:** look-ahead and survivorship-bias controls, liquidity, transaction cost, regime stress and tail-risk evaluation.
- **Health:** clinical validity, censoring/missingness, population transportability, subgroup effects and safety oversight.
- **Distributed/database systems:** concurrency, partitions, replay, fault injection, consistency and recovery guarantees.
- **Numerical/statistical methods:** assumptions, conditioning, convergence, precision, uncertainty and multiple-testing effects.

## Research and source register

- **NIST-DADS — NIST Dictionary of Algorithms and Data Structures.** Algorithms, data structures, techniques, archetypal problems, terminology and aliases. [Reference](https://xlinux.nist.gov/dads/)
- **NISTIR-8318 — DADS: The On-Line Dictionary of Algorithms and Data Structures (NISTIR 8318).** DADS purpose, structure, indexing, coverage and maintenance philosophy. [Reference](https://doi.org/10.6028/NIST.IR.8318)
- **SPRINGER-EOA-2016 — Encyclopedia of Algorithms, second edition.** Cross-disciplinary algorithm problems and solution families, including bioinformatics, geometry, networks, optimization and modern computing. [Reference](https://doi.org/10.1007/978-1-4939-2864-4)
- **SCIKIT-LEARN-GUIDE — scikit-learn User Guide.** Supervised and unsupervised learning, clustering, dimensionality reduction, model selection, calibration and preprocessing. [Reference](https://scikit-learn.org/stable/user_guide.html)
- **OPENAI-SPINNINGUP-RL — Spinning Up: Kinds of RL Algorithms.** Non-exhaustive reinforcement-learning taxonomy and representative value-based, policy-gradient and model-based algorithms. [Reference](https://spinningup.openai.com/en/latest/spinningup/rl_intro2.html)
- **GOOGLE-ORTOOLS — Google OR-Tools Optimization Guides.** Linear, integer and constraint programming, routing, scheduling, packing, assignment and network-flow solvers. [Reference](https://developers.google.com/optimization)
- **OPTIMIZATION-TAXONOMY-2020 — Comprehensive Taxonomies of Nature- and Bio-inspired Optimization.** Behaviour-based and inspiration-based classification; critical comparison of 518 nature- and bio-inspired solver proposals. [Reference](https://arxiv.org/abs/2002.08136)
- **BIOINSPIRED-SURVEY-2025 — A Comprehensive Survey on Bio-Inspired Algorithms: Taxonomy, Applications, and Future Directions.** Evolutionary, swarm, physics-inspired, ecosystem, predator-prey, neural-inspired, human-inspired and hybrid families. [Reference](https://arxiv.org/abs/2506.04238)
- **NIST-AI-RMF — NIST AI Risk Management Framework.** Trustworthiness, validity, reliability, safety, security, transparency, privacy and fairness evaluation controls. [Reference](https://www.nist.gov/itl/ai-risk-management-framework)

## Source-access note

The supplied DeepSeek shared-chat URL could not be retrieved by the available page-fetch route (the host returned a bot-blocked response). Therefore its conversation-specific content is **not claimed as ingested**. The attached search-results extract was inspected and used as a reference lead for NIST DADS, the Springer Encyclopedia of Algorithms, classical algorithm-design topics, complexity classes and optimization-taxonomy literature. The exact DeepSeek material still needs a readable export before its unique claims or algorithm names can be attributed to it.

## Governance and integration boundaries

- Q remains responsible for evidence, provenance, identity, policy and approvals.
- Z remains responsible for strategic objectives and outcome definitions.
- QZ remains responsible for reconciliation, telemetry and assurance.
- QQQ owns algorithm orchestration, evaluation and recommendations.
- OMEGA/MASIA provide the wider assurance and strategic-intelligence context.
- Existing SIN↔QQQ and SAADA relationships are preserved; this expansion does not assert new live integrations.
- Algorithm selection may recommend or simulate, but may not self-approve, change governing policy or perform external side effects.
- Unknown inputs, failed tests, stale evidence, unsupported assumptions or unresolved conflicts result in HOLD/INCONCLUSIVE.

## Maintenance rule

Treat the registry as a living, deduplicated catalogue rather than a claim to list every algorithm ever published. New entries require a distinct problem or mechanism, a stable definition, source references, known limitations, comparison against existing baselines, a named owner and an evaluation plan. Aliases and minor parameter variants should be recorded as aliases or versions, not inflated into separate algorithms.
