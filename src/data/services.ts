const serviceCatalog = [
  {
    id: "3d-printing",
    number: "01",
    name: "Custom 3D Printing",
    short: "Production-grade additive manufacturing",
    description:
      "Industrial FDM up to 305 × 305 × 400 mm in carbon-fibre, flame-retardant, and UV-stable polymers, flush 4-head multi-color jig markings, and MSLA resin for fine-feature enclosures.",
    intro:
      "Commercial FDM and MSLA resin 3D printing in South Edmonton with tracked shipping across Canada. Submit CAD files or specifications for functional prototypes, MRO replacement components, labeled shop-floor jigs, and repeatable short-run batches (1 to 100+ units).",
    applications: [
      "Functional prototypes, housings & electronics enclosures",
      "MRO replacement parts, mounts & structural brackets",
      "Production jigs, soft jaws & flush multi-color labeled gauges",
      "Automotive, fleet & industrial fit-check assemblies",
      "High-detail MSLA appearance prototypes & micro-enclosures",
    ],
    materials:
      "FDM polymers include PA6-CF, PA12, PA12-GF, PA12-CF, ASA-CF, PET-CF, Polycarbonate, PC-FR, PPS-CF, ASA, ABS, PETG, TPU, and PLA. MSLA resin grades are selected per project based on feature resolution, surface finish, and mechanical requirements.",
    bring:
      "STEP, STL, IGES, or native CAD exports, along with target quantities, operating environment (load, heat, outdoor/UV, chemicals), and critical mating dimensions.",
    image: "/images/work/pa6cf-gear-mount-1.jpg",
    alt: "3D printed gear and motor mount assembly in PA6-CF carbon-reinforced nylon",
    outcome:
      "Production-verified parts manufactured to agreed tolerances, material specs, and batch repeatability.",
  },
  {
    id: "cad-design",
    number: "02",
    name: "3D Modeling / CAD Design",
    short: "Functional mechanical CAD & DFM built for production",
    description:
      "Functional parametric 3D CAD, mechanical enclosures, jigs, and Design for Manufacturing (DFM)—meet in-person in South Edmonton or consult remotely across Canada.",
    intro:
      "Reliable parts start with accurate engineering geometry. Meet locally in South Edmonton or connect via phone/video anywhere in Canada—we engineer functional parametric 3D models around real tolerances, mating hardware, and in-house prototype validation. (Functional & mechanical components only; no organic figurines or miniatures.)",
    applications: [
      "Functional product prototypes, mechanisms & custom enclosures",
      "Custom brackets, adapters, jigs, fixtures & MRO replacements",
      "Pre-machining fit-check assemblies & brass heat-set insert bosses",
      "DFM geometry optimization & tested physical prototype delivery",
    ],
    materials:
      "Parametric 3D CAD · STEP / IGES · Precision 3D Scanning & Metrology. Deliverable formats (STEP, IGES, STL, 3MF) and critical clearances are confirmed upfront in your quote.",
    bring:
      "Dimensioned sketches, technical drawings, existing CAD files, reference photos, or mating hardware specifications along with load and clearance requirements.",
    image: "/images/work/gauge-pod.jpg",
    alt: "Dashboard gauge pod CAD model alongside the finished printed component",
    outcome:
      "Reviewable 3D models followed by agreed production CAD files (STEP/IGES/STL) or manufactured prototypes.",
  },
  {
    id: "3d-scanning",
    number: "03",
    name: "3D Scanning / Reverse Engineering",
    short: "Accurate digital reconstruction from physical parts",
    description:
      "Capture worn, broken, or discontinued OEM parts via 3D scanning and reconstruct clean parametric CAD models for repair, modification, or reproduction.",
    intro:
      "When original drawings or OEM supply no longer exist, the physical component becomes the blueprint. Drop off worn or broken parts in South Edmonton—or mail them in from anywhere in Canada—for 3D scanning, caliper verification, and clean parametric CAD reconstruction.",
    applications: [
      "Discontinued & legacy OEM replacement components",
      "Custom-fit field adapters & retrofit brackets",
      "Automotive, heavy equipment & fleet hardware",
      "Modification & strengthening of existing physical parts",
    ],
    materials:
      "Scanning suitability depends on part size, surface finish, condition, and required detail. Critical tolerances, threads, and mating datums are verified with precision measurement.",
    bring:
      "Photos and approximate dimensions of the physical part, details on worn or broken features to restore, and how the replacement part operates in service.",
    image: "/images/work/hose-adapter.jpg",
    alt: "Reverse-engineered one-piece vacuum hose adapter for commercial air-duct cleaning",
    outcome:
      "Physical part → 3D scan capture → parametric CAD reconstruction → DFM modifications → STEP files or manufactured replacement parts.",
  },
  {
    id: "cnc-woodworking",
    number: "04",
    name: "CNC Woodworking",
    short: "Custom commercial routing & panel fabrication",
    description:
      "CNC router services for commercial signage, architectural panels, templates, fixtures, and custom millwork components.",
    intro:
      "Custom CNC routing in Edmonton for commercial clients, builders, designers, and fabricators requiring accurate signage, templates, panels, and small-batch wood components.",
    applications: [
      "Commercial signs, branding & precision engraving",
      "Architectural wall & display panels",
      "Cabinetry, millwork & fixture components",
      "Production templates, patterns & jigs",
    ],
    materials:
      "MDF, Baltic birch plywood, and hardwood sheet stock. Material grade, thickness, tooling access, and finishing scope are confirmed in your quote.",
    bring:
      "Vector files (DXF/SVG), CAD drawings, reference images, dimensions, material specifications, and installation environment.",
    image: null,
    alt: "",
    outcome:
      "A confirmed CAD/CAM routing plan and accurately machined panels, signage, or fixture components.",
  },
];
// Temporarily hidden at the owner’s request. Keep the service details for restoration.
export const services = serviceCatalog.filter(service => service.id !== "cnc-woodworking");
export type Service = (typeof serviceCatalog)[number];
export const quoteServices = [
  { id: "cad-design", name: "3D Modeling / Functional CAD Design" },
  { id: "3d-printing", name: "3D Printing — FDM / Engineering Polymers" },
  { id: "3d-scanning", name: "3D Scanning / Reverse Engineering" },
  { id: "resin-printing", name: "3D Printing — High-Detail MSLA Resin" },
];
