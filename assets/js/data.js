export const profile = {
  name: "Bumhee Lee",
  subtitle: "Wireless PHY Engineer — Algorithm to Verified Silicon",
  tagline: "RF/DSP Algorithm Design · FPGA/RFSoC Implementation · Bit-Exact Hardware Verification",
  intro:
    "I take wireless PHY from DSP algorithm to verified silicon — backed by industry experience in FPGA-based SoC validation and cellular modems.",
  email: "zealatan@gmail.com",
  linkedin: "https://www.linkedin.com/in/bumhee-lee-357417138/",
};

export const nav = [
  { label: "FPGA", href: "index.html#fpga" },
  { label: "Research", href: "index.html#research" },
  { label: "Demos", href: "demos.html" },
];



export const sections = [
  {
    id: "fpga",
    title: "FPGA",
    intro:
      "FPGA/RFSoC Implementation · Bit-Exact Hardware Verification",
    layout: "grid",
    cards: [
      {
        badge: "ZedBoard + AD9361 · RF → RTL",
        status: "ongoing",
        title: "ZedBoard + AD9361 — OFDM Radio, Sync RTL",
        result:
          "The ongoing build toward an FR3-bandwidth (200/400 MHz) receiver: one OFDM waveform taken from algorithm to a real AD9361 radio, and hardened into a timing-closed L=2 receive front-end sustaining 246 MSPS (RTL only) — bit-exact to a golden model.",
        metrics: [
          "L=2 front-end: 246 MSPS (RTL only), two-clock 122.88/123 MHz MET (block +0.049)",
          "report_cdc 0 Critical, no waiver · E2E bit-exact at decimation D=1/2/4/8",
          "parallel L (1–16): 1,746-run simulation gate, 0 failures · timing in progress",
        ],
        image: "assets/zedboard-sync-rtl.png",
        imageAlt:
          "Synchronizer RTL block diagram: async CDC FIFO and rate adapter feeding the sync_top_l2 timing and CFO paths",
        links: [
          { label: "Project details →", href: "project-zedboard-ofdm.html" },
        ],
      },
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
        ],
      },
      {
        badge: "RISC-V SoC · HW/SW Split",
        status: "planned",
        title: "RISC-V SoC Architecture — Software Control over a Hardware Sync Chain",
        result:
          "A planned SoC around the existing parallel-L synchronization chain: the sample-rate path (preamble correlation, peak detection, CFO estimation and correction) stays in hardware, and a RISC-V core takes the software side — hypothesis association, pruning, and control. Core, bus, target board, and performance numbers are not yet decided.",
        metrics: [
          "HW/SW split decided: sample-rate sync in RTL, control in SW",
          "Core / bus / target board / numbers: TBD",
          "Sync chain today: simulation-verified, timing in progress",
        ],
        links: [
          { label: "Project details →", href: "project-riscv-soc.html" },
        ],
      },
    ],
  },
  {
    id: "research",
    title: "Research",
    intro:
      "Over-the-air SDR and mmWave research, a standards-faithful NTN acquisition baseline, and live PHY simulators that run entirely in the browser.",
    layout: "grid",
    cards: [
      {
        badge: "NR-NTN · Standards Baseline",
        status: "ongoing",
        title: "GNSS-Free NR Initial Access over LEO — Baseline Simulation",
        result:
          "A specification-faithful NR initial-access stack — PSS/SSS/PBCH per TS 38.211/38.212 — run through LEO geometry and NTN channels, validated by reproducing published results.",
        metrics: [
          "LEO geometry matches TR 38.742 references",
          "published LEO blind-access result reproduced",
          "TS 38.211/212-faithful PSS/SSS/PBCH stack",
        ],
        note: "Simulation study; source in a private repository.",
        links: [
          { label: "NTN NR UL E2E — algorithm & block diagram →", href: "nr-ul-e2e/theory.html" },
          { label: "Live UL simulator →", href: "nr-ul-e2e/index.html" },
        ],
      },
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
      {
        badge: "Browser E2E Transceiver",
        title: "OFDM E2E Live Simulator — Sample-Level Transceiver",
        result:
          "A true end-to-end OFDM transceiver on complex IQ samples — modulation, channel impairments, synchronization, channel estimation and equalization — running entirely in the browser.",
        metrics: ["32-check numerical test suite", "Monte-Carlo BER/EVM in a worker", "versioned IQ test-vector export"],
        links: [
          { label: "Open E2E Simulator →", href: "ofdm-e2e/index.html" },
          { label: "Open Live Dashboard →", href: "ofdm-sim/index.html" },
          { label: "Open NTN NR UL E2E →", href: "nr-ul-e2e/theory.html" },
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
      "Developed multi-rate, high-throughput OFDM transceiver systems on RFSoC.",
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
