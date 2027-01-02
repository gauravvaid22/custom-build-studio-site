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
    price: "FDM from $35 · Resin & CF-Polymers from $45 CAD",
    pricing:
      "Process and polymer selection are matched to your part’s mechanical, thermal, and finish requirements. Standard functional FDM jobs start at $35 CAD; carbon-fibre/high-temp polymers and MSLA resin start at $45 CAD.",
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
    price: "From $35 CAD per job",
    pricing:
      "Standard functional polymers (PETG, ASA, ABS, TPU, PLA) start at $35 CAD; reinforced and flame-retardant grades (PA6-CF, PA12-CF, PC-FR, ASA-CF) start at $45 CAD. Batch runs include volume breaks.",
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
    price: "From $45 CAD per job",
    pricing:
      "Resin volume, build height, support density, IPA washing, UV post-curing, and cleanup are included in every quote starting from $45 CAD.",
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
      "Engineering scope, revision rounds, and required CAD file formats are confirmed upfront (1-hour / $75 CAD minimum). Defined functional parts and prototype sprints can be quoted at a fixed flat fee before work begins.",
    faqs: [
      [
        "What does a typical functional CAD + prototype project cost?",
        "Simple functional brackets, caps, or adapters with a physical test print typically run $95–$185 CAD. Custom multi-part enclosures, mechanisms, or labeled shop-floor jigs typically run $245–$595 CAD, always quoted upfront before modeling starts.",
      ],
      [
        "Can we meet in person in Edmonton, or work together remotely across Canada?",
        "Yes to both. Edmonton and area clients can meet by appointment in South Edmonton with sketches, mating hardware, or broken parts. Clients anywhere in Canada connect via phone/video discovery call, review 3D CAD remotely, and receive tested physical prototypes via tracked courier.",
      ],
      [
        "Do you design organic figurines, characters, or tabletop miniatures?",
        "No. We focus 100% on functional mechanical CAD, technical enclosures, custom brackets, shop-floor jigs/fixtures, and industrial replacement parts. We do not accept organic character sculpting, figurines, miniatures, or cosplay projects.",
      ],
      [
        "Which CAD deliverable formats do we receive?",
        "Standard deliverables include editable STEP and IGES solid models alongside manufacturing-ready STL/3MF files for internal PLM archives, 3D printing, or downstream CNC machining.",
      ],
    ],
  },
  "3d-scanning": {
    heading: "3D Scanning & Reverse Engineering in Edmonton",
    price: "$75 CAD / hour",
    pricing:
      "Scan capture, caliper datum verification, and parametric CAD reconstruction are scoped upfront ($75 CAD/hr; common functional replacement parts typically run $135–$295 CAD including a test replacement print).",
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
