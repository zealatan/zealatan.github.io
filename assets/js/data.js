export const profile = {
  name: "Bumhee Lee",
  subtitle: "Wireless PHY Engineer — Algorithm to Verified Silicon",
  tagline: "RF/DSP Algorithm Design · FPGA/RFSoC Implementation · Bit-Exact Hardware Verification",
  intro:
    "I take wireless PHY from DSP algorithm to verified silicon — backed by industry experience in FPGA-based SoC validation and cellular modems.",
  email: "zealatan@gmail.com",
  linkedin: "https://www.linkedin.com/in/bumhee-lee-357417138/",
  github: "https://github.com/zealatan",
};

export const nav = [
  { label: "Portfolio", href: "index.html" },
  { label: "Hardware", href: "index.html#hw" },
  { label: "Demos", href: "demos.html" },
  { label: "GitHub", href: profile.github },
];



export const sections = [
  {
    id: "hw",
    title: "Hardware-Verified (ZedBoard + AD9361)",
    intro:
      "One waveform, one board — from an RF loopback to radar sensing to a timing-closed receive front-end in RTL.",
    layout: "grid",
    cards: [
      {
        badge: "ZedBoard + AD9361 · RF → ISAC → RTL",
        title: "ZedBoard + AD9361 — OFDM Radio, ISAC Sensing, Sync RTL",
        result:
          "One OFDM waveform taken from algorithm to a real AD9361 radio, reused as a radar for human-motion sensing, and hardened into a timing-closed L=2 receive front-end — bit-exact to a golden model.",
        metrics: [
          "ISAC: walking human +15.9 dB (measured)",
          "L=2 front-end: two-clock 122.88/123 MHz MET (block +0.049)",
          "report_cdc 0 Critical, no waiver · E2E bit-exact D=1/2/4/8",
        ],
        diff:
          "The design call behind those numbers: a −0.994 ns timing miss was closed by registering only the feedforward combine — the MACC accumulate loops stayed untouched — while the peak detector's twice-per-clock feedback loop was deliberately not pipelined (splitting it would change the arithmetic and break bit-exactness) and was closed through implementation directives instead.",
        image: "assets/isac-walking-detection.png",
        imageAlt:
          "Measured Range-Doppler map: live walking human detected at +15.9 dB over a static control",
        links: [
          { label: "Project details →", href: "project-zedboard-ofdm.html" },
          { label: "L=2 multirate front-end →", href: "project-l2-frontend.html" },
          { label: "CDC FIFO →", href: "project-cdc-fifo.html" },
        ],
      },
    ],
  },
  {
    id: "rfsoc",
    title: "RFSoC / FPGA (ZCU216)",
    intro:
      "A wideband OFDM transceiver in synthesizable Verilog, proven bit-exact and on RFSoC silicon.",
    layout: "grid",
    cards: [
      {
        badge: "RFSoC Silicon · RTL",
        title: "Real-Time FPGA OFDM PHY — ZCU216 RFSoC",
        result:
          "Mode-selectable OFDM transceiver, bit-exact to a C/NumPy golden model and running at full sample rate on ZCU216 silicon with zero bit errors.",
        metrics: ["187.5 MHz silicon, BER 0 (16-QAM)", "post-route Fmax 232 MHz", "LUT 7.5% · DSP 7.8% · 1.27 W"],
        image: "assets/project-fpga.jpg",
        imageAlt: "ZCU216 RFSoC evaluation board with RF front-end on the bench",
        links: [
          { label: "Project details →", href: "project-ofdm-phy.html" },
          { label: "RTL Explorer →", href: "rtl-explorer/index.html" },
          { label: "GitHub →", href: "https://github.com/zealatan/realtime-Gbps-OFDM-for-Wideband" },
        ],
      },
    ],
  },
  {
    id: "sims",
    title: "Interactive Simulators (in-browser)",
    intro:
      "Live PHY simulators that run entirely in the browser.",
    layout: "feature-list",
    cards: [
      {
        badge: "Representative · Browser E2E Transceiver",
        title: "OFDM E2E Live Simulator — Sample-Level Transceiver",
        result:
          "A true end-to-end OFDM transceiver on complex IQ samples — modulation, channel impairments, synchronization, channel estimation and equalization — running entirely in the browser.",
        metrics: ["32-check numerical test suite", "Monte-Carlo BER/EVM in a worker", "versioned IQ test-vector export"],
        links: [
          { label: "Open E2E Simulator →", href: "ofdm-e2e/index.html" },
          { label: "Open Live Dashboard →", href: "ofdm-sim/index.html" },
        ],
      },
    ],
  },
  {
    id: "ntn",
    title: "Satellite NTN — 5G NR over LEO (Simulation Study)",
    intro:
      "A standards-faithful study of GNSS-free 5G NR initial access over LEO.",
    layout: "grid",
    cards: [
      {
        badge: "NR-NTN · Standards Baseline",
        title: "GNSS-Free NR Initial Access over LEO — Baseline Simulation",
        result:
          "A specification-faithful NR initial-access stack — PSS/SSS/PBCH per TS 38.211/38.212 — run through LEO geometry and NTN channels, validated by reproducing published results.",
        metrics: [
          "LEO geometry matches TR 38.742 references",
          "published LEO blind-access result reproduced",
          "TS 38.211/212-faithful PSS/SSS/PBCH stack",
        ],
        note: "Simulation study; source in a private repository.",
        links: [],
      },
    ],
  },
  {
    id: "research",
    title: "SDR · mmWave Research & Publications",
    intro:
      "Over-the-air SDR and mmWave research from the RWTH Aachen Chair for Distributed Signal Processing.",
    layout: "grid",
    cards: [
      {
        badge: "mmWave MU-MIMO · WCNC 2025",
        title: "28 GHz mmWave MU-MIMO Testbed",
        result:
          "A programmable multi-user MIMO prototype operated live over the air at 28 GHz with real-time beam tracking. First-author paper, IEEE WCNC 2025.",
        metrics: ["28 GHz over-the-air", "2-user MIMO + real-time beam tracking", "IEEE WCNC 2025 (first author)"],
        image: "assets/testbed-poster.jpg",
        imageAlt: "28 GHz mmWave MU-MIMO testbed",
        links: [
          { label: "IEEE Paper →", href: "https://ieeexplore.ieee.org/document/10978370" },
          { label: "Project details →", href: "project-mmwave-mimo.html" },
          { label: "Demo →", href: "demos.html" },
        ],
      },
      {
        badge: "Hardware-Aware AI",
        title: "Hardware-Aware ML for PHY Synchronization",
        result:
          "A two-stage CNN synchronizer — offline-trained filter plus online calibration — demonstrated on a USRP X410 under harsh channel conditions.",
        metrics: ["2-stage CNN (offline + online)", "USRP X410 SDR", "harsh-channel BER-vs-SNR measured"],
        image: "assets/project-ber.jpg",
        imageAlt: "Measured BER-vs-SNR comparison from the AI synchronizer",
        links: [
          { label: "Project details →", href: "project-ai-phy-sync.html" },
          { label: "Demo →", href: "demos.html" },
        ],
      },
    ],
  },
];

export const experience = [
  {
    org: "RWTH Aachen University",
    location: "Aachen, Germany",
    roleLine: "Research Assistant, Chair for Distributed Signal Processing",
    dateRange: "Aug 2023 – Aug 2026",
    description: null,
    highlights: [
      "Developed multi-rate, high-throughput OFDM transceiver systems on RFSoC (187.5 MHz silicon, BER 0; sustained-rate closure in progress).",
      "Designed an AI-native neural synchronizer on SDR.",
      "Built a programmable 28GHz MU-MIMO testbed with mmWave real-time beam tracking.",
    ],
    roles: null,
  },
  {
    org: "Samsung Electronics (System LSI)",
    location: "Hwaseong, South Korea",
    roleLine: "SoC FPGA Validation, Modem Protocols, and NPU Algorithm Research",
    dateRange: null,
    description: null,
    roles: [
      {
        title: "Algorithm Researcher — Next Generation Task Force",
        dateRange: "Nov 2017 – May 2018",
        description:
          "Researched memory-efficient neural network optimization for NPUs (NAS, quantization, pruning) and conducted model compression to reduce inference memory footprint; generated fixed-point test vectors for NPU verification.",
      },
      {
        title: "Software Engineer — Protocol Team",
        dateRange: "Sep 2015 – Oct 2017",
        description:
          "Developed HRPD (High-Rate Packet Data) protocol features, designed Layer-1 downlink modules for mobility and cell management per 3GPP2 C.S0074, and resolved Layer-1 issues in closed-loop power control, HARQ, and symbol detection.",
      },
      {
        title: "FPGA Test Engineer — Multimedia Core Team",
        dateRange: "Mar 2013 – Aug 2015",
        description:
          "Performed functional verification of multi-format video codec IPs (VP9, MPEG, HEVC, H.264) on FPGA (HAPS) across 100,000+ test cases, and contributed to test automation that reduced overall test time by up to 15%.",
      },
    ],
  },
];

export const skills = [
  "Verilog / SystemVerilog",
  "C / C++ / Python",
  "Xilinx Vivado / Vitis",
  "RFSoC (ZCU216) / USRP X410",
  "AXI4 / DMA / ARM Integration",
  "Wideband OFDM / Real-time PHY",
  "MIMO / Beamforming / RIS",
  "LTE / NR / EVDO PHY",
  "NPU Quantization / Pruning / NAS",
  "Spectrum Analyzer / Oscilloscope",
  "Trace32 / Git",
  "Streaming Dataflow Design",
];

export const education = [
  {
    degree: "M.Sc. in Communication and Multimedia Engineering",
    school: "Friedrich-Alexander-Universität Erlangen-Nürnberg, Germany",
    detail:
      "Institute for Digital Communications (IDC) — Supervisor: Prof. Laura Cottatellucci; Examiner: Prof. Robert Schober",
    dateRange: "Oct 2019 – Dec 2022",
    note: "Master's thesis: power-efficient reconfigurable intelligent surface (RIS)-assisted wireless power transfer algorithms, achieving ~11% transmission power reduction in simulation.",
  },
  {
    degree: "B.Sc. in Electronics and Computer Engineering",
    school: "Hanyang University, Seoul, South Korea",
    dateRange: "Mar 2006 – Feb 2013",
    note: null,
  },
];

export const educationNote = "Completed mandatory military service from 2008 to 2010.";

export const publications = [
  {
    title: "Programmable 28 GHz mmWave MU-MIMO Testbed",
    authorLine: "First Author, Proc. IEEE WCNC 2025, Milan, Italy",
    links: [
      { label: "Paper →", href: "https://ieeexplore.ieee.org/document/10978370" },
      { label: "Project Page →", href: "project-mmwave-mimo.html" },
      { label: "Demo Video →", href: "demos.html" },
    ],
  },
];

export const demos = [
  {
    title: "Programmable 28 GHz mmWave MU-MIMO Testbed",
    video: "assets/28GHz-mmWave-MU-MIMO-Testbed-demo.mp4",
    poster: "assets/testbed-poster.jpg",
    description:
      "Demonstration of a 28 GHz mmWave MU-MIMO experimental platform with programmable beam control and real-time system-level validation capability.",
    tags: ["28 GHz", "MU-MIMO", "Beam Control", "SDR", "Real-time Validation"],
    links: [
      { label: "Related Paper →", href: "https://ieeexplore.ieee.org/document/10978370" },
      { label: "Project Page →", href: "project-mmwave-mimo.html" },
    ],
  },
  {
    title: "AI-Native Synchronizer on X410",
    video: "assets/ai_sync.mp4",
    poster: "assets/ai_sync-poster.jpg",
    description:
      "A two-stage CNN-based synchronizer deployed on USRP X410, combining offline-trained filters with online training for calibration and synchronization under harsh channel conditions.",
    tags: ["X410", "2-Stage CNN", "Offline + Online Training", "Harsh Channel Conditions"],
    links: [{ label: "Project Page →", href: "project-ai-phy-sync.html" }],
  },
];

export const footerText = "© 2026 Bumhee Lee. All rights reserved.";
