export const profile = {
  name: "Sajay",
  intro: "Competitions, Tensors, Codex and a lot of twitter ;)",
  notes: "This is where I keep my notes and whatever else.",
  description: "Sajay’s notes on ML, AI, competitions, and whatever else.",
  email: "sajayrqkv@gmail.com",
  socials: {
    kaggle: "https://www.kaggle.com/sajayr",
    github: "https://github.com/SajayR",
    x: "https://x.com/SajayRRR",
  },
};

export const competitionResults = {
  sample: false,
  entries: [
    {
      id: "adia-structural-break-2026",
      prize: 20000,
      rank: "2nd Place",
      name: "ADIA Structural Break Challenge: Real-Time Edition 2026",
      url: "https://www.adialab.ae/adia-lab-x-crunch-the-structural-break-challenge-2026",
      note: "Online change-point detection in streaming time series, with sequential confidence estimates for shifts in statistical behavior.",
    },
    {
      id: "anrf-aisehack-polymers-2026",
      prize: 2000,
      rank: "1st Place",
      name: "ANRF AISEHack — Polymer Property Prediction 2026",
      url: "https://www.kaggle.com/competitions/aisehack-2-0",
      note: "Prediction of seven thermal, electronic, and optical polymer properties from SMILES, with interpretable models and invariance to equivalent representations of the same polymer structure.",
    },
    {
      id: "solafune-nowcasting-2026",
      prize: 2500,
      rank: "2nd Place",
      name: "Solafune Precipitation Nowcasting From Space 2026",
      url: "https://community.solafune.com/competitions/f87811b8-1964-4f4b-84b3-6fddd67ec4b1?menu=about&tab=overview",
      note: "Satellite-only precipitation estimation from multispectral Himawari, GOES, and Meteosat imagery, with temporal modeling and generalization across regions.",
    },
    {
      id: "global-quantum-ai-2026",
      prize: 500,
      rank: "3rd Place",
      name: "Global Quantum AI Competition 2026",
      url: "https://nq-hackathon.co.kr/",
      note: "Quantum-circuit approximation of a molecular ground state in a 14-electron, 12-orbital active space, balancing energy minimization under a two-qubit gate budget with noise-resilient state preparation on IBM quantum hardware.",
    },
    {
      id: "comma-video-compression-2026",
      prize: 1000,
      rank: "1st Place",
      name: "comma.ai Video Compression Challenge 2026",
      url: "https://github.com/commaai/comma_video_compression_challenge",
      note: "Semantic-preserving neural dashcam video compression with learned video representations, temporal consistency modeling, quantization-aware optimization, and compact payloads.",
    },
    {
      id: "urban-flood-bench-2026",
      rank: "6th Place",
      name: "UrbanFloodBench: Flood Modelling 2026",
      url: "https://www.kaggle.com/competitions/urban-flood-modelling",
      note: "Autoregressive water-level prediction across coupled drainage networks and surface flow, using rainfall, hydraulic states, and urban geometry.",
    },
    {
      id: "myllia-cell-challenge-2026",
      prize: 1000,
      rank: "2nd Place",
      name: "Myllia: Echoes of Silenced Genes Cell Challenge 2026",
      url: "https://www.kaggle.com/competitions/echoes-of-silenced-genes",
      note: "Virtual-cell modeling of transcriptional responses to CRISPR-interference perturbations in human cancer cells, with generalization to unseen perturbations.",
    },
    {
      id: "airr-ml-25",
      prize: 3000,
      rank: "2nd Place",
      name: "AIRR-ML-25: Adaptive Immune Profiling Challenge 2025",
      url: "https://uio-bmi.github.io/adaptive_immune_profiling_challenge_2025/",
      note: "Immune-state classification from adaptive immune receptor repertoires, with identification of label-associated receptor sequences for immunodiagnostics.",
    },
    {
      id: "mmloso-language-2025",
      prize: 1000,
      rank: "1st Place",
      name: "MMLoSo Language Challenge 2025",
      url: "https://mmloso-workshop.github.io/task/",
      note: "Machine translation from high-resource languages to low-resource tribal languages.",
    },
    {
      id: "icpr-rider-intent-2024",
      prize: 1000,
      rank: "1st Place",
      name: "IIIT Hyderabad / ICPR Rider Intent Prediction Contest — Aug 2024",
      url: "https://mobility.iiit.ac.in/icpr_2024_rip/",
      note: "Video-based rider and driver intent prediction in Indian traffic scenes. Method presented in the ICPR 2024 competition paper.",
    },
  ],
};

export const publications = [
  {
    id: "ves",
    title: "VeS: Teaching Pixels to Listen Without Supervision",
    url: "https://arxiv.org/pdf/2507.22008",
    venue: "ICCV",
    year: 2025,
  },
  {
    id: "adaptive-immune-profiling",
    title: "A Community Challenge to Benchmark Machine Learning Methods for Adaptive Immune Profiling",
    url: "https://springernature.figshare.com/articles/journal_contribution/A_Community_Challenge_to_Benchmark_Machine_Learning/31680751?file=62714098",
    venue: "Nature Methods",
    year: 2026,
  },
  {
    id: "loras-in-all-directions",
    title: "LoRAs in All Directions: Directional Adapters and Noisy-Channel Reranking for Indic MT",
    url: "https://aclanthology.org/2025.mmloso-1.10/",
    venue: "AACL",
    year: 2025,
  },
];

export const posts = [
  {
    slug: "antitheta",
    title: "What Does Theta Actually Learn About Neural Network Weights?",
    category: "Weights",
    date: null,
    excerpt: "Weight Space Labs trained 200M–3B autoencoders on 50,000 open-weight models. Across noise controls, unseen benchmarks, latent optimization, and permutation tests, Theta mostly acts as a chunk-local float codec alongside checkpoint memorization.",
    sections: [
      { id: "section-the-cat-test", title: "The cat test", level: 2 },
      { id: "section-pure-noise", title: "Pure noise and chunk locality", level: 3 },
      { id: "section-unseen-models", title: "Unseen models", level: 2 },
      { id: "section-real-vs-shuffled", title: "Real weights vs. scrambled garbage", level: 3 },
      { id: "section-downstream-baselines", title: "Do decoded models actually work?", level: 3 },
      { id: "section-structured-error", title: "Structured error", level: 3 },
      { id: "section-latent-optimization", title: "Latent-space optimization", level: 2 },
      { id: "section-memorization-and-priors", title: "Memorization and real weight priors", level: 2 },
      { id: "section-model-embeddings", title: "Model embeddings", level: 3 },
      { id: "section-takeaway", title: "Takeaway", level: 2 },
    ],
  },
  {
    slug: "avit-quadtree",
    title: "Out of the corner of its eye: Active Vision Transformers that pick where to look",
    category: "Vision",
    date: null,
    excerpt: "aViT teaches a ViT to watch video the way an eye does, but something still has to tell it where to look. We spent a weekend letting the frame decide, with no retraining and no detector.",
    sections: [
      { id: "section-the-tree", title: "The tree", level: 2 },
      { id: "section-frozen-weight-benchmarks", title: "Frozen-weight benchmarks", level: 2 },
      { id: "section-killing-the-priority-queue", title: "Killing the priority queue", level: 2 },
      { id: "section-free-peripheral-surprise", title: "Free peripheral surprise", level: 2 },
    ],
  },
  {
    slug: "lumma-inf-optim",
    title: "Making Lumma inference up to 77% faster on a Radeon RX 7900 XTX",
    category: "Inference",
    date: null,
    excerpt: "An entire night of inference optimization: Gated DeltaNet kernels, ROCm, and GEMM tuning for Lumma’s 4B decision model.",
    sections: [
      { id: "section-a-quick-intro-to-lumma-and-decision-models", title: "A quick intro to Lumma (and decision models)", level: 2 },
      { id: "section-baseline-perf", title: "Baseline Perf", level: 2 },
      { id: "section-the-first-rabbit-hole-the-gdn-layers", title: "The first rabbit hole, the GDN layers.", level: 2 },
      { id: "section-so-how-do-we-optimize-gdn-s-inference", title: "So how do we optimize GDN's inference", level: 2 },
      { id: "section-giving-the-data-fewer-errands", title: "So, what could we actually fuse?", level: 3 },
      { id: "section-letting-the-compiler-choose", title: "When fusion runs out of registers :(", level: 3 },
      { id: "section-and-the-convolution-op", title: "And the convolution op", level: 3 },
      { id: "section-from-2-5-to-2-2", title: "From 2^5 calls to 2^2", level: 3 },
      { id: "section-the-old-school-components-need-some-love", title: "The old-school components need some love", level: 2 },
      { id: "section-divide-and-conquer-on-the-gemm-front-i-guess", title: "Divide and conquer on the GEMM front I guess?", level: 2 },
      { id: "section-attention-wants-attention", title: "Attention wants attention", level: 2 },
      { id: "section-two-tiny-little-plays", title: "Two tiny little plays", level: 2 },
      { id: "section-decision-about-the-decision-making", title: "Decision about the decision making", level: 2 },
      { id: "section-thats-it-for-now", title: "Thats it for now", level: 2 },
    ],
  },
];

export function formatDate(date, short = false) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: short ? "short" : "long",
    day: "numeric",
    year: "numeric",
  });
}

export function readingTime(post) {
  const text = post.plainText || [post.intro, ...post.body.map((b) => b.text)].join(" ");
  const words = text.trim().split(/\s+/).length;
  return Math.max(2, Math.ceil(words / 180));
}
