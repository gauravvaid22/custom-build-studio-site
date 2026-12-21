import { services, type Service } from "./services";

export const printingPages: Service[] = [
  {
    ...services[0],
    id: "fdm-3d-printing",
    name: "FDM 3D Printing",
    short: "Structural & engineering polymer fabrication",
    intro:
      "Commercial FDM 3D printing in Edmonton with carbon-fibre, glass-fibre, flame-retardant, and high-temperature filaments across a 305 × 305 × 400 mm build envelope. Built for MRO replacements, fixtures, enclosures, and bridge production runs.",
    description:
      "Industrial FDM printing up to 305 × 305 × 400 mm in engineering polymers (PA6-CF, PA12-CF, PC-FR, ASA-CF, PPS-CF) for functional prototypes, fixtures, and repeatable small-batch production.",
    applications: [
      "MRO replacement parts, structural brackets & gear mounts",
      "Pre-machining fit-check & functional engineering prototypes",
      "Electrical enclosures, cable routing modules & workshop jigs",
      "Single validation parts through repeatable low-volume batch runs",
    ],
    materials:
      "PA6-CF, PA12, PA12-GF, PA12-CF, ASA-CF, PET-CF, Polycarbonate, PC-FR, PPS-CF, ASA, ABS, PETG, TPU, and PLA. We review mechanical load, continuous operating temperature, UV/chemical exposure, and print orientation prior to production.",
  },
  {
    ...services[0],
    id: "resin-3d-printing",
    name: "Resin 3D Printing",
    image: null,
    alt: "",
    short: "High-resolution MSLA prototypes & precision detail",
    intro:
      "High-resolution MSLA resin 3D printing in Edmonton on our Anycubic Photon P1 for smooth-surface appearance prototypes, compact enclosures, fine-feature test models, and master patterns.",
    description:
      "Fine-feature MSLA resin printing for visual validation prototypes, precision micro-enclosures, architectural scale models, and master patterns with crisp surface quality.",
    applications: [
      "Smooth-surface product appearance & visual validation prototypes",
      "Compact electronics housings & fine-feature assemblies",
      "Master patterns, casting appearance models & precision lettering",
      "Architectural scale models, trade-show displays & detailed replicas",
    ],
    materials:
      "Resin grade and colour are matched to each project. Standard photopolymers excel at fine detail and smooth aesthetics; parts requiring higher impact, heat, or casting compatibility undergo material review prior to printing. Washing, UV curing, and support removal are built into every quote.",
    bring:
      "Submit STEP, STL, or OBJ files with required scale, quantity, surface-finish expectations, and operating context. Any file preparation or CAD adjustments are quoted transparently upfront.",
    outcome:
      "Orientation, support strategy, and resin grade are confirmed with your quote, followed by printing, washing, curing, support cleanup, and inspection.",
  },
];
export const allServices = [...services, ...printingPages];
export const quoteServiceId = (id: string) =>
  id === "fdm-3d-printing"
    ? "3d-printing"
    : id === "resin-3d-printing"
      ? "resin-printing"
      : id;
export const serviceDetails: Record<
  string,
  { heading: string; price: string; pricing: string; faqs: [string, string][] }
> = {
  "3d-printing": {
    heading: "Commercial 3D Printing in Edmonton",
    price: "FDM from $20 · Resin from $30 CAD",
    pricing:
      "Process and polymer selection are matched to your part’s mechanical, thermal, and finish requirements. Final quotes reflect material, machine time, quantity breaks, and any DFM preparation.",
    faqs: [
      [
        "Should our part be produced via FDM or MSLA resin?",
        "Choose FDM when mechanical strength, thermal/UV resistance, larger dimensions (up to 305 × 305 × 400 mm), or reinforced engineering polymers (PA6-CF, PA12-CF, PC-FR, ASA-CF) are required. Choose MSLA resin for smooth surface finish, crisp lettering, compact enclosures, and intricate visual prototypes.",
      ],
      [
        "Do you offer batch pricing for low-volume production runs?",
        "Yes. We regularly print repeatable multi-unit arrays (such as jigs, wire-routing blocks, and exterior fleet badges). Include target quantity and reorder cadence in your RFQ so we can quote volume efficiency.",
      ],
      [
        "How are tolerances and fit-critical dimensions handled?",
        "Before production, we review mating clearances, print orientation, and shrinkage characteristics for the chosen polymer. Tell us which surfaces mate with hardware, bearings, or fasteners so we can optimize orientation and test critical fits.",
      ],
      [
        "Can we execute an NDA before sending proprietary CAD files?",
        "Yes. Check the NDA option on the quote form or note it in your email, and we will coordinate confidentiality terms prior to receiving full production assemblies.",
      ],
    ],
  },
  "fdm-3d-printing": {
    heading: "Industrial FDM 3D Printing in Edmonton",
    price: "From $20 CAD per job",
    pricing:
      "Polymer grade, build time, support strategy, and batch quantity determine the final quote. CAD revisions, hardware inserts, or extra finishing are itemized separately.",
    faqs: [
      [
        "Can you print a replacement for a broken or obsolete OEM part?",
        "Yes. Send photos, key dimensions, and the operating environment (heat, load, oil/UV exposure). If CAD does not exist, we can pair 3D scanning and CAD reconstruction before printing.",
      ],
      [
        "What is the minimum or maximum order quantity?",
        "There is no minimum order—we support single validation prototypes as well as small-batch bridge production runs. Quantity breaks are reflected directly in your formal quote.",
      ],
      [
        "When should we specify carbon-fibre or flame-retardant filaments?",
        "PA6-CF, PA12-CF, PET-CF, and ASA-CF offer markedly higher stiffness and heat deflection for brackets, mounts, and tooling. PC-FR is available for electrical routing and enclosures needing flame-retardant performance.",
      ],
    ],
  },
  "resin-3d-printing": {
    heading: "High-Detail MSLA Resin 3D Printing in Edmonton",
    price: "From $30 CAD per job",
    pricing:
      "Resin volume, build height, support density, washing, UV curing, and cleanup determine the quote. Specialty resins, CAD prep, and post-finishing are quoted transparently upfront.",
    faqs: [
      [
        "What is the maximum resin build envelope?",
        "Our Photon P1 offers a 223 × 126 × 230 mm nominal build volume. Actual usable dimensions depend on optimal part angle, support placement, and clearance. Send your CAD file for a feasibility check.",
      ],
      [
        "Is MSLA resin suitable for load-bearing functional parts?",
        "Standard photopolymers excel at surface quality and fine detail rather than heavy structural loads. Share your mechanical, thermal, and chemical requirements—we will recommend either an engineering resin or an FDM polymer like PA12-CF or ASA-CF.",
      ],
      [
        "How are resin parts delivered after printing?",
        "Standard quotes include washing, UV post-curing, and support removal. Light sanding of support contact points or custom surface finishing can be scoped separately if required for presentation or trade-show use.",
      ],
    ],
  },
  "cad-design": {
    heading: "3D Modeling & CAD Design in Edmonton",
    price: "$75 CAD / hour",
    pricing:
      "Engineering scope, revision rounds, and required CAD file formats are agreed before work begins. Simple parts may be quoted at a fixed fee; fabrication is quoted separately.",
    faqs: [
      [
        "Can you design directly from sketches, specs, or mating hardware?",
        "Yes. Share dimensioned sketches, reference photos, or mating component specs. We clarify functional requirements and build parametric models for your review before any manufacturing.",
      ],
      [
        "Which CAD deliverable formats do we receive?",
        "Standard deliverables include STEP, IGES, and manufacturing-ready STL/3MF files. Let us know if your team needs editable solid geometry for downstream CNC machining, tooling, or internal PLM archives.",
      ],
      [
        "Do you review and optimize existing CAD files for 3D printing (DFM)?",
        "Yes. We audit wall thicknesses, overhang geometry, fastener clearances, and print orientation to reduce part cost and improve structural performance prior to production.",
      ],
    ],
  },
  "3d-scanning": {
    heading: "3D Scanning & Reverse Engineering in Edmonton",
    price: "$75 CAD / hour",
    pricing:
      "Scan capture and parametric CAD reconstruction depend on part complexity, surface finish, and required dimensional fidelity. Scope and deliverables are confirmed in advance.",
    faqs: [
      [
        "Is a raw 3D scan immediately ready for manufacturing?",
        "A raw scan outputs a dense surface mesh. For reliable tolerances, clean holes, flat mating planes, or modifications, we reconstruct clean parametric CAD geometry (STEP/IGES) from the scan data.",
      ],
      [
        "Can you reproduce worn or discontinued OEM parts?",
        "Yes. Send photos, approximate dimensions, and how the part operates. Even when tabs are cracked or worn down, we can scan the surviving geometry, rebuild missing features in CAD, and verify fit.",
      ],
      [
        "Can you deliver CAD files only without printing?",
        "Yes. Many commercial clients use our scanning and reverse-engineering service strictly to obtain verified STEP/IGES files for CNC machining, sheet metal, or internal documentation.",
      ],
    ],
  },
  "cnc-woodworking": {
    heading: "CNC Woodworking & Router Services in Edmonton",
    price: "From $100 CAD per project",
    pricing:
      "Sheet stock, dimensions, toolpaths, setup, and finishing determine the final quote for commercial signage, templates, panels, and millwork.",
    faqs: [
      [
        "Do you handle both one-off fixtures and commercial batch routing?",
        "Yes. Commercial signage, routing templates, display panels, and repeat millwork components are quoted around your drawings and quantity.",
      ],
      [
        "Which sheet materials can be routed?",
        "MDF, plywood, and hardwood stock can be quoted. Material grade, thickness, tooling access, and finishing are confirmed before cutting begins.",
      ],
    ],
  },
};
