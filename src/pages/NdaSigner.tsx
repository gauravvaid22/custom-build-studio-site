import { useRef, useState } from "react";
import { PageIntro } from "../components/Shared";
import SignaturePad, { type SignaturePadHandle } from "../components/SignaturePad";
import { business } from "../data/business";
import {
  countersignExistingPdf,
  generateSignedNdaPdf,
  NDA_BLANK_PDF_URL,
  triggerPdfDownload,
  type NdaFormData,
} from "../lib/ndaPdfFiller";
import "../nda-signer.css";

function todayIsoEdmonton(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Edmonton",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value || "2027";
    const m = parts.find((p) => p.type === "month")?.value || "01";
    const d = parts.find((p) => p.type === "day")?.value || "01";
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function makeInitialForm(): NdaFormData {
  const today = todayIsoEdmonton();
  return {
    partyBName: "",
    partyBEntityType: "",
    partyBAddress: "",
    partyBContact: "",
    partyBEmailPhone: "",
    partyBWebsite: "",
    projectRef: "",
    effectiveDateMode: "last_sig",
    effectiveDateSpecific: today,
    sharingWindow: "2yr",
    survivalPeriod: "3yr",
    optNoPortfolio: false,
    optNoAi: false,
    optNoReverseEng: false,
    optScrapDestruction: false,
    specialTerms: "",
    initA: "",
    initB: "",
    partyAPrintedName: "",
    partyATitle: "Owner / Principal",
    partyALegalEntity: "Custom Build Studio (AB Sole Prop.)",
    partyADate: "",
    partyAEmail: business.email,
    partyAPhone: business.phone,
    partyBPrintedName: "",
    partyBTitle: "",
    partyBLegalEntity: "",
    partyBDate: today,
    partyBEmail: "",
    partyBPhone: "",
  };
}

function slugPart(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return cleaned || fallback;
}

export default function NdaSigner() {
  const [tab, setTab] = useState<"new" | "countersign" | "blank">("new");
  const [form, setForm] = useState<NdaFormData>(() => makeInitialForm());
  const [flattenNew, setFlattenNew] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [successFile, setSuccessFile] = useState("");

  // Track manual overrides for mirrored Page 3 Party B fields
  const manualBEntity = useRef(false);
  const manualBPrinted = useRef(false);
  const manualBEmail = useRef(false);
  const manualBPhone = useRef(false);

  const sigARef = useRef<SignaturePadHandle | null>(null);
  const sigBRef = useRef<SignaturePadHandle | null>(null);

  // Countersign tab state
  const [csFile, setCsFile] = useState<File | null>(null);
  const [csParty, setCsParty] = useState<"a" | "b">("a");
  const [csName, setCsName] = useState("");
  const [csTitle, setCsTitle] = useState("");
  const [csEntity, setCsEntity] = useState("");
  const [csDate, setCsDate] = useState(() => todayIsoEdmonton());
  const [csEmail, setCsEmail] = useState("");
  const [csPhone, setCsPhone] = useState("");
  const [csInitials, setCsInitials] = useState("");
  const [csFlatten, setCsFlatten] = useState(true);
  const csSigRef = useRef<SignaturePadHandle | null>(null);

  const update = <K extends keyof NdaFormData>(key: K, value: NdaFormData[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "partyBName" && !manualBEntity.current) {
        next.partyBLegalEntity = String(value);
      }
      if (key === "partyBContact" && !manualBPrinted.current) {
        next.partyBPrintedName = String(value);
      }
      if (key === "partyBEmailPhone") {
        const raw = String(value);
        const emailMatch = raw.match(/[^\s,|;·]+@[^\s,|;·]+\.[^\s,|;·]+/);
        const phoneMatch = raw.match(/(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
        if (emailMatch && !manualBEmail.current) next.partyBEmail = emailMatch[0];
        if (phoneMatch && !manualBPhone.current) next.partyBPhone = phoneMatch[0];
      }
      return next;
    });
    setError("");
  };

  async function handleDownloadSignedNew() {
    setError("");
    setSuccessFile("");
    setBusy(true);
    try {
      const [sigAPng, sigBPng] = await Promise.all([
        sigARef.current?.exportPngBytes() ?? Promise.resolve(null),
        sigBRef.current?.exportPngBytes() ?? Promise.resolve(null),
      ]);

      const nextData: NdaFormData = {
        ...form,
        partyADate:
          form.partyADate || (sigAPng ? todayIsoEdmonton() : form.partyADate),
        partyBDate:
          form.partyBDate || (sigBPng ? todayIsoEdmonton() : form.partyBDate),
      };

      const bytes = await generateSignedNdaPdf(nextData, sigAPng, sigBPng, {
        flatten: flattenNew,
      });
      const label = slugPart(
        form.partyBName || form.projectRef,
        "Mutual_NDA",
      );
      const filename = `Custom_Build_Studio_NDA_${label}_Signed.pdf`;
      triggerPdfDownload(bytes, filename);
      setSuccessFile(filename);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not build the signed PDF. Please try again or download the blank PDF.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCountersign() {
    setError("");
    setSuccessFile("");
    if (!csFile) {
      setError("Choose the signed NDA PDF file you want to countersign first.");
      return;
    }
    setBusy(true);
    try {
      const sigPng = (await csSigRef.current?.exportPngBytes()) ?? null;
      if (!sigPng && !csName.trim()) {
        setError("Draw or type a signature (or enter your Printed Name) before downloading.");
        setBusy(false);
        return;
      }
      const srcBytes = new Uint8Array(await csFile.arrayBuffer());
      const outBytes = await countersignExistingPdf(srcBytes, {
        party: csParty,
        sigPng,
        printedName: csName,
        dateSigned: csDate || todayIsoEdmonton(),
        initials: csInitials,
        title: csParty === "b" ? csTitle : undefined,
        legalEntity: csParty === "b" ? csEntity : undefined,
        email: csParty === "b" ? csEmail : undefined,
        phone: csParty === "b" ? csPhone : undefined,
        flatten: csFlatten,
      });
      const base = csFile.name.replace(/\.pdf$/i, "");
      const filename = `${base}_Countersigned.pdf`;
      triggerPdfDownload(outBytes, filename);
      setSuccessFile(filename);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not countersign that PDF. Make sure it is Custom Build Studio's 3-page Mutual NDA PDF.",
      );
    } finally {
      setBusy(false);
    }
  }

  const mailtoSubject = encodeURIComponent(
    `Signed Mutual NDA — ${form.projectRef || form.partyBName || "Confidential Project"}`,
  );
  const mailtoBody = encodeURIComponent(
    `Hi Custom Build Studio,\n\nAttached is our signed Mutual NDA (CBS-MNDA-2027.2).\n\nProject / Company: ${form.projectRef || form.partyBName || ""}\n`,
  );

  return (
    <>
      <PageIntro
        eyebrow="MUTUAL NDA · CBS-MNDA-2027.2 · ALBERTA, CANADA"
        title="Fill & sign our 3-page Mutual NDA"
        description="Sign directly with Apple Pencil, finger, mouse, or typed signature — or download the blank fillable PDF for print or Adobe Acrobat."
      />

      <section className="section nda-section">
        <div className="container nda-wrap">
          <div className="nda-privacy-banner" role="note">
            <span>
              <strong>100% private &amp; on-device:</strong> Your details and
              signature are stamped into the PDF right inside your browser —
              nothing is uploaded or stored on any server.
            </span>
            <span>Edmonton, AB · Alberta Law</span>
          </div>

          <div
            className="nda-mode-tabs"
            role="tablist"
            aria-label="NDA signing options"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "new"}
              className={tab === "new" ? "nda-mode-tab active" : "nda-mode-tab"}
              onClick={() => {
                setTab("new");
                setError("");
                setSuccessFile("");
              }}
            >
              <strong>1. Fill &amp; Sign New NDA</strong>
              <span>iPad Apple Pencil, finger, mouse, or typed</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "countersign"}
              className={
                tab === "countersign" ? "nda-mode-tab active" : "nda-mode-tab"
              }
              onClick={() => {
                setTab("countersign");
                setError("");
                setSuccessFile("");
              }}
            >
              <strong>2. Countersign Returned PDF</strong>
              <span>Upload a signed copy &amp; add the 2nd signature</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "blank"}
              className={
                tab === "blank" ? "nda-mode-tab active" : "nda-mode-tab"
              }
              onClick={() => {
                setTab("blank");
                setError("");
                setSuccessFile("");
              }}
            >
              <strong>3. Download Blank PDF</strong>
              <span>Print &amp; wet-ink sign, Acrobat, or DocuSign</span>
            </button>
          </div>

          {tab === "new" && (
            <>
              <div className="nda-card">
                <div className="nda-card-head">
                  <h2>
                    <span className="nda-step-badge">01</span> Parties
                  </h2>
                  <span className="nda-card-hint">
                    Party A is pre-filled · Enter Party B (Client) below
                  </span>
                </div>

                <div
                  className="nda-party-a-summary"
                  aria-label="Party A Custom Build Studio details"
                >
                  <div>
                    <small>Party A — Operating Name</small>
                    <span>Custom Build Studio</span>
                  </div>
                  <div>
                    <small>Entity &amp; Location</small>
                    <span>Sole Proprietorship · Edmonton, AB</span>
                  </div>
                  <div>
                    <small>Contact</small>
                    <span>
                      {business.email} · {business.phone}
                    </span>
                  </div>
                </div>

                <div className="nda-grid-2">
                  <div className="nda-field">
                    <label htmlFor="nda-party-b-name">
                      Party B — Client Legal / Business Name
                    </label>
                    <input
                      id="nda-party-b-name"
                      type="text"
                      value={form.partyBName}
                      placeholder="e.g., Northstar Robotics Inc. or Your Full Name"
                      onChange={(e) => update("partyBName", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-party-b-type">
                      Entity Type / Jurisdiction
                    </label>
                    <input
                      id="nda-party-b-type"
                      type="text"
                      value={form.partyBEntityType}
                      placeholder="e.g., Alberta Corporation / Individual"
                      onChange={(e) =>
                        update("partyBEntityType", e.target.value)
                      }
                    />
                  </div>
                  <div className="nda-field full">
                    <label htmlFor="nda-party-b-address">Mailing Address</label>
                    <input
                      id="nda-party-b-address"
                      type="text"
                      value={form.partyBAddress}
                      placeholder="Street, City, Province/State, Postal/ZIP, Country"
                      onChange={(e) => update("partyBAddress", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-party-b-contact">Primary Contact</label>
                    <input
                      id="nda-party-b-contact"
                      type="text"
                      value={form.partyBContact}
                      placeholder="Full name"
                      onChange={(e) => update("partyBContact", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-party-b-email-phone">
                      Notice Email &amp; Telephone
                    </label>
                    <input
                      id="nda-party-b-email-phone"
                      type="text"
                      value={form.partyBEmailPhone}
                      placeholder="name@company.com · 780-555-0100"
                      onChange={(e) =>
                        update("partyBEmailPhone", e.target.value)
                      }
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-party-b-website">
                      Website (optional)
                    </label>
                    <input
                      id="nda-party-b-website"
                      type="url"
                      value={form.partyBWebsite}
                      placeholder="https://example.com"
                      onChange={(e) => update("partyBWebsite", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-project-ref">
                      Project Name / RFQ Reference
                    </label>
                    <input
                      id="nda-project-ref"
                      type="text"
                      value={form.projectRef}
                      placeholder="e.g., Sensor Enclosure Gen-3 / CBS-RFQ-2027-01"
                      onChange={(e) => update("projectRef", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="nda-card">
                <div className="nda-card-head">
                  <h2>
                    <span className="nda-step-badge">02</span> Agreement Terms &amp;
                    Optional Protections
                  </h2>
                  <span className="nda-card-hint">
                    Alberta law · Edmonton courts · UN CISG excluded
                  </span>
                </div>

                <div className="nda-grid-2">
                  <div className="nda-field full">
                    <span className="nda-field-legend">Effective Date</span>
                    <div className="nda-radio-group">
                      <label className="nda-radio-pill">
                        <input
                          type="radio"
                          name="eff-mode"
                          checked={form.effectiveDateMode === "last_sig"}
                          onChange={() =>
                            update("effectiveDateMode", "last_sig")
                          }
                        />
                        Date of last signature (Default)
                      </label>
                      <label className="nda-radio-pill">
                        <input
                          type="radio"
                          name="eff-mode"
                          checked={form.effectiveDateMode === "specific"}
                          onChange={() =>
                            update("effectiveDateMode", "specific")
                          }
                        />
                        Specific date
                      </label>
                      {form.effectiveDateMode === "specific" && (
                        <input
                          type="date"
                          aria-label="Specific Effective Date"
                          value={form.effectiveDateSpecific}
                          style={{ width: "185px" }}
                          onChange={(e) =>
                            update("effectiveDateSpecific", e.target.value)
                          }
                        />
                      )}
                    </div>
                  </div>

                  <div className="nda-field">
                    <span className="nda-field-legend">
                      Sharing Window (Sec. 10.1)
                    </span>
                    <div className="nda-radio-group">
                      {(
                        [
                          ["2yr", "2 years (Default)"],
                          ["1yr", "1 year"],
                          ["3yr", "3 years"],
                        ] as const
                      ).map(([val, lbl]) => (
                        <label className="nda-radio-pill" key={val}>
                          <input
                            type="radio"
                            name="sharing-win"
                            checked={form.sharingWindow === val}
                            onChange={() => update("sharingWindow", val)}
                          />
                          {lbl}
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="nda-field">
                    <span className="nda-field-legend">
                      Confidentiality Survival (Trade secrets stay protected
                      while secret)
                    </span>
                    <div className="nda-radio-group">
                      {(
                        [
                          ["3yr", "3 years (Default)"],
                          ["5yr", "5 years"],
                          ["perp", "In perpetuity"],
                        ] as const
                      ).map(([val, lbl]) => (
                        <label className="nda-radio-pill" key={val}>
                          <input
                            type="radio"
                            name="survival-win"
                            checked={form.survivalPeriod === val}
                            onChange={() => update("survivalPeriod", val)}
                          />
                          {lbl}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: "18px" }}>
                  <p
                    className="nda-field-legend"
                    style={{ marginBottom: "8px" }}
                  >
                    Optional Protections (unchecked by default — tap any to
                    enable for this project)
                  </p>
                  <div className="nda-safeguards-grid">
                    <label className="nda-safeguard-opt">
                      <input
                        type="checkbox"
                        checked={form.optNoPortfolio}
                        onChange={(e) =>
                          update("optNoPortfolio", e.target.checked)
                        }
                      />
                      <div>
                        <strong>No Portfolio or Social Media Posts (Sec. 8)</strong>
                        <span>
                          No photos, posts, or client mentions online or in
                          marketing without written permission.
                        </span>
                      </div>
                    </label>
                    <label className="nda-safeguard-opt">
                      <input
                        type="checkbox"
                        checked={form.optNoAi}
                        onChange={(e) => update("optNoAi", e.target.checked)}
                      />
                      <div>
                        <strong>No Public AI / ML Training (Sec. 4.2)</strong>
                        <span>
                          No uploading CAD, drawings, or scan files into public
                          AI tools that train on inputs.
                        </span>
                      </div>
                    </label>
                    <label className="nda-safeguard-opt">
                      <input
                        type="checkbox"
                        checked={form.optNoReverseEng}
                        onChange={(e) =>
                          update("optNoReverseEng", e.target.checked)
                        }
                      />
                      <div>
                        <strong>
                          No Reverse Engineering / Copying (Sec. 4.1)
                        </strong>
                        <span>
                          No unauthorized scanning, disassembly, or
                          manufacturing for third parties.
                        </span>
                      </div>
                    </label>
                    <label className="nda-safeguard-opt">
                      <input
                        type="checkbox"
                        checked={form.optScrapDestruction}
                        onChange={(e) =>
                          update("optScrapDestruction", e.target.checked)
                        }
                      />
                      <div>
                        <strong>Prototype &amp; Scrap Destruction (Sec. 6)</strong>
                        <span>
                          Covers test prints, failed prints, jigs, molds, and
                          scan meshes — no keeping samples.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="nda-grid-2" style={{ marginTop: "16px" }}>
                  <div className="nda-field full">
                    <label htmlFor="nda-special-terms">
                      Special Terms / Amendments (optional — overrides
                      conflicting Standard Terms)
                    </label>
                    <textarea
                      id="nda-special-terms"
                      value={form.specialTerms}
                      placeholder="Leave blank if none, or list PO/quote numbers or pre-approved subcontractors."
                      onChange={(e) => update("specialTerms", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-init-a">
                      Party A Initials (optional)
                    </label>
                    <input
                      id="nda-init-a"
                      type="text"
                      maxLength={6}
                      value={form.initA}
                      placeholder="e.g., CBS"
                      onChange={(e) => update("initA", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="nda-init-b">
                      Party B Initials (optional)
                    </label>
                    <input
                      id="nda-init-b"
                      type="text"
                      maxLength={6}
                      value={form.initB}
                      placeholder="e.g., JP"
                      onChange={(e) => update("initB", e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="nda-card">
                <div className="nda-card-head">
                  <h2>
                    <span className="nda-step-badge">03</span> Review Standard
                    Terms (Sections 1–10)
                  </h2>
                  <span className="nda-card-hint">
                    Full text embedded identically in your downloaded 3-page PDF
                  </span>
                </div>
                <details className="nda-terms-accordion">
                  <summary>
                    <span>
                      Read full Standard Terms (Sections 1–10 · CBS-MNDA-2027.2)
                    </span>
                    <span aria-hidden="true">▾</span>
                  </summary>
                  <div className="nda-terms-body">
                    <h3>1. What Is Confidential</h3>
                    <p>
                      Covers non-public CAD/CAM files (.STEP, .STP, .IGES, .STL,
                      .3MF, .DXF, .OBJ, .SVG, SolidWorks/Fusion), drawings,
                      tolerances, BOMs, 3D scan meshes, physical prototypes,
                      reference parts, jigs, tooling, failed/scrap prints,
                      studio slicer/manufacturing know-how, pricing, and project
                      discussions.
                    </p>
                    <h3>2. Use, Protection &amp; Subcontractors</h3>
                    <p>
                      Purpose-only use; at least reasonable care for digital and
                      physical items; written breach notice within 72 hours of
                      discovery; need-to-know team sharing; outside machine
                      shops or finishers require prior written approval.
                    </p>
                    <h3>3. What Is Not Confidential</h3>
                    <p>
                      Public information, prior lawful ownership, rightful
                      third-party receipt, or documented independent
                      development (combination rule applies).
                    </p>
                    <h3>4. Reverse Engineering, AI &amp; Export Control</h3>
                    <p>
                      If checked on Page 1: no reverse engineering, 3D/CT
                      scanning, chemical testing, or unauthorized third-party
                      manufacturing (Sec. 4.1); no uploading files into public
                      AI/ML training tools (zero-retention local/enterprise
                      tools allowed, Sec. 4.2). Both parties comply with
                      Canadian/U.S. export-control laws (Sec. 4.3).
                    </p>
                    <h3>5. Legally Required Disclosures</h3>
                    <p>
                      Prompt advance notice where legally allowed, minimum
                      disclosure required; does not restrict legal/regulatory
                      reporting or seeking legal advice.
                    </p>
                    <h3>6. Return or Destruction (Including Scrap Parts)</h3>
                    <p>
                      Applies if checked on Page 1 (otherwise digital files are
                      returned or deleted on request): within 10 business days,
                      return or permanently destroy digital files, physical
                      prototypes, jigs, and failed/scrap prints (rendered
                      unidentifiable). Encrypted automated digital backups
                      exempt until overwritten; physical samples/scrap never
                      exempt.
                    </p>
                    <h3>7. IP Ownership &amp; Moral Rights</h3>
                    <p>
                      Each party keeps its own pre-existing IP and background
                      know-how. No license granted outside the Purpose. New CAD
                      copyright assignments and moral rights waivers under
                      Canada’s Copyright Act (s. 13(4), s. 14.1) are handled in
                      a separate signed quote acceptance or Statement of Work.
                    </p>
                    <h3>8. No Portfolio, Photos, or Publicity (if checked)</h3>
                    <p>
                      Without written permission, neither party may photograph,
                      post, or reference the other party’s parts, CAD, name, or
                      logo on websites, social media, or marketing. Private QC
                      photos between the parties remain confidential.
                    </p>
                    <h3>9. No Residuals, “AS IS” &amp; No Obligation</h3>
                    <p>
                      No “residuals” right; all disclosures are “AS IS” with no
                      warranty under this NDA; neither party is obligated to
                      proceed with an order.
                    </p>
                    <h3>10. Term, Remedies &amp; General Provisions</h3>
                    <p>
                      Default 2-year Sharing Window (30 days’ notice early
                      termination); default 3-year Survival Period from last
                      disclosure (trade secrets protected while legally secret).
                      Urgent equitable relief available in any competent court.
                      Governed by Alberta law (Edmonton Court of King’s Bench);
                      UN CISG excluded; respects Alberta Limitations Act;
                      electronic signatures valid under Alberta’s Electronic
                      Transactions Act.
                    </p>
                  </div>
                </details>
              </div>

              <div className="nda-card">
                <div className="nda-card-head">
                  <h2>
                    <span className="nda-step-badge">04</span> Signatures
                  </h2>
                  <span className="nda-card-hint">
                    Draw with Apple Pencil, finger, or mouse — or switch to Type
                  </span>
                </div>

                <div className="nda-sig-cards">
                  <div className="nda-sig-party-box">
                    <div className="nda-sig-party-head party-b">
                      Party B — Client / Counterparty
                    </div>
                    <div className="nda-sig-party-inner">
                      <SignaturePad
                        ref={sigBRef}
                        id="party-b"
                        label="Party B Signature"
                        hint="Sign here with Apple Pencil, finger, or mouse"
                      />
                      <div className="nda-field">
                        <label htmlFor="sig-b-printed">Printed Name</label>
                        <input
                          id="sig-b-printed"
                          type="text"
                          value={form.partyBPrintedName}
                          placeholder="Full printed name"
                          onChange={(e) => {
                            manualBPrinted.current = true;
                            update("partyBPrintedName", e.target.value);
                          }}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-title">Title</label>
                        <input
                          id="sig-b-title"
                          type="text"
                          value={form.partyBTitle}
                          placeholder="e.g., Founder / Lead Engineer"
                          onChange={(e) =>
                            update("partyBTitle", e.target.value)
                          }
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-entity">Legal Entity</label>
                        <input
                          id="sig-b-entity"
                          type="text"
                          value={form.partyBLegalEntity}
                          placeholder="Company or Individual"
                          onChange={(e) => {
                            manualBEntity.current = true;
                            update("partyBLegalEntity", e.target.value);
                          }}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-date">Date Signed</label>
                        <input
                          id="sig-b-date"
                          type="date"
                          value={form.partyBDate}
                          onChange={(e) => update("partyBDate", e.target.value)}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-email">Notice Email</label>
                        <input
                          id="sig-b-email"
                          type="email"
                          value={form.partyBEmail}
                          placeholder="name@company.com"
                          onChange={(e) => {
                            manualBEmail.current = true;
                            update("partyBEmail", e.target.value);
                          }}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-phone">Telephone</label>
                        <input
                          id="sig-b-phone"
                          type="tel"
                          value={form.partyBPhone}
                          placeholder="780-555-0100"
                          onChange={(e) => {
                            manualBPhone.current = true;
                            update("partyBPhone", e.target.value);
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="nda-sig-party-box">
                    <div className="nda-sig-party-head">
                      Party A — Custom Build Studio
                    </div>
                    <div className="nda-sig-party-inner">
                      <SignaturePad
                        ref={sigARef}
                        id="party-a"
                        label="Party A Signature (Studio)"
                        hint="Leave blank if Client signs first — Studio countersigns later"
                      />
                      <div className="nda-field">
                        <label htmlFor="sig-a-printed">
                          Printed Name (Studio)
                        </label>
                        <input
                          id="sig-a-printed"
                          type="text"
                          value={form.partyAPrintedName}
                          placeholder="Leave blank if Client signs first"
                          onChange={(e) =>
                            update("partyAPrintedName", e.target.value)
                          }
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-a-title">Title</label>
                        <input
                          id="sig-a-title"
                          type="text"
                          value={form.partyATitle}
                          onChange={(e) =>
                            update("partyATitle", e.target.value)
                          }
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-a-entity">Legal Entity</label>
                        <input
                          id="sig-a-entity"
                          type="text"
                          value={form.partyALegalEntity}
                          onChange={(e) =>
                            update("partyALegalEntity", e.target.value)
                          }
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-a-date">Date Signed</label>
                        <input
                          id="sig-a-date"
                          type="date"
                          value={form.partyADate}
                          onChange={(e) => update("partyADate", e.target.value)}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-a-email">Notice Email</label>
                        <input
                          id="sig-a-email"
                          type="email"
                          value={form.partyAEmail}
                          onChange={(e) =>
                            update("partyAEmail", e.target.value)
                          }
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-a-phone">Telephone</label>
                        <input
                          id="sig-a-phone"
                          type="tel"
                          value={form.partyAPhone}
                          onChange={(e) =>
                            update("partyAPhone", e.target.value)
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="nda-export-bar">
                <label className="nda-flatten-toggle">
                  <input
                    type="checkbox"
                    checked={flattenNew}
                    onChange={(e) => setFlattenNew(e.target.checked)}
                  />
                  <span>
                    <strong>
                      Lock &amp; flatten filled fields (Recommended)
                    </strong>{" "}
                    — guarantees your text and checkboxes display identically on
                    every iPad, Mac, and Windows viewer. The other party can
                    still countersign in 10 seconds using the{" "}
                    <strong>Countersign Returned PDF</strong> tab above.
                  </span>
                </label>

                <div className="nda-export-buttons">
                  <button
                    type="button"
                    className="nda-primary-btn"
                    disabled={busy}
                    onClick={() => void handleDownloadSignedNew()}
                  >
                    {busy
                      ? "Generating 3-page PDF…"
                      : "Download Signed 3-Page PDF"}
                  </button>
                  <a
                    className="nda-secondary-btn"
                    href={NDA_BLANK_PDF_URL}
                    download="Custom_Build_Studio_Mutual_NDA_2027.pdf"
                  >
                    Download Blank PDF Instead
                  </a>
                </div>

                {error && (
                  <div className="nda-alert error" role="alert">
                    {error}
                  </div>
                )}

                {successFile && (
                  <div className="nda-alert success" role="status">
                    <strong>Downloaded {successFile}.</strong> Email the
                    downloaded PDF to{" "}
                    <a
                      href={`mailto:${business.email}?subject=${mailtoSubject}&body=${mailtoBody}`}
                      style={{ textDecoration: "underline", fontWeight: 700 }}
                    >
                      {business.email}
                    </a>{" "}
                    (attach the file before sending) so Custom Build Studio can
                    countersign and begin reviewing your CAD files.
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "countersign" && (
            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-badge">CS</span> Countersign a
                  Returned NDA PDF
                </h2>
                <span className="nda-card-hint">
                  Works on both flattened and editable copies of CBS-MNDA-2027.2
                </span>
              </div>

              <div className="nda-grid-2">
                <div className="nda-field full">
                  <label htmlFor="cs-pdf-upload">
                    1. Select the signed 3-page NDA PDF
                  </label>
                  <div className="nda-upload-drop">
                    <input
                      id="cs-pdf-upload"
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => {
                        setCsFile(e.target.files?.[0] || null);
                        setError("");
                        setSuccessFile("");
                      }}
                    />
                    <span className="nda-card-hint">
                      {csFile
                        ? `Selected: ${csFile.name} (${Math.round(csFile.size / 1024)} KB)`
                        : "Pick the PDF from your iPad Files, Downloads, or Desktop (stays 100% on your device)."}
                    </span>
                  </div>
                </div>

                <div className="nda-field full">
                  <span className="nda-field-legend">
                    2. Which party are you signing as?
                  </span>
                  <div className="nda-radio-group">
                    <label className="nda-radio-pill">
                      <input
                        type="radio"
                        name="cs-party"
                        checked={csParty === "a"}
                        onChange={() => setCsParty("a")}
                      />
                      Party A — Custom Build Studio (Default)
                    </label>
                    <label className="nda-radio-pill">
                      <input
                        type="radio"
                        name="cs-party"
                        checked={csParty === "b"}
                        onChange={() => setCsParty("b")}
                      />
                      Party B — Client / Counterparty
                    </label>
                  </div>
                </div>

                <div className="nda-field full">
                  <SignaturePad
                    ref={csSigRef}
                    id="countersign"
                    label={
                      csParty === "a"
                        ? "3. Party A Signature (Custom Build Studio)"
                        : "3. Party B Signature (Client)"
                    }
                    hint="Draw with Apple Pencil, finger, or mouse — or tap Type"
                    emptyStatus="Draw or type your signature above to stamp on Page 3"
                  />
                </div>

                <div className="nda-field">
                  <label htmlFor="cs-name">Printed Name</label>
                  <input
                    id="cs-name"
                    type="text"
                    value={csName}
                    placeholder="Full printed name"
                    onChange={(e) => setCsName(e.target.value)}
                  />
                </div>
                <div className="nda-field">
                  <label htmlFor="cs-date">Date Signed</label>
                  <input
                    id="cs-date"
                    type="date"
                    value={csDate}
                    onChange={(e) => setCsDate(e.target.value)}
                  />
                </div>
                <div className="nda-field">
                  <label htmlFor="cs-init">Page 1 Initials (optional)</label>
                  <input
                    id="cs-init"
                    type="text"
                    maxLength={6}
                    value={csInitials}
                    placeholder={csParty === "a" ? "e.g., CBS" : "e.g., JP"}
                    onChange={(e) => setCsInitials(e.target.value)}
                  />
                </div>

                {csParty === "b" && (
                  <>
                    <div className="nda-field">
                      <label htmlFor="cs-title">Title (optional)</label>
                      <input
                        id="cs-title"
                        type="text"
                        value={csTitle}
                        onChange={(e) => setCsTitle(e.target.value)}
                      />
                    </div>
                    <div className="nda-field">
                      <label htmlFor="cs-entity">Legal Entity (optional)</label>
                      <input
                        id="cs-entity"
                        type="text"
                        value={csEntity}
                        onChange={(e) => setCsEntity(e.target.value)}
                      />
                    </div>
                    <div className="nda-field">
                      <label htmlFor="cs-email">Notice Email (optional)</label>
                      <input
                        id="cs-email"
                        type="email"
                        value={csEmail}
                        onChange={(e) => setCsEmail(e.target.value)}
                      />
                    </div>
                    <div className="nda-field">
                      <label htmlFor="cs-phone">Telephone (optional)</label>
                      <input
                        id="cs-phone"
                        type="tel"
                        value={csPhone}
                        onChange={(e) => setCsPhone(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="nda-export-bar" style={{ marginTop: "18px" }}>
                <label className="nda-flatten-toggle">
                  <input
                    type="checkbox"
                    checked={csFlatten}
                    onChange={(e) => setCsFlatten(e.target.checked)}
                  />
                  <span>
                    <strong>Flatten final countersigned PDF</strong> (recommended
                    so both signatures and fields are locked cleanly)
                  </span>
                </label>

                <div className="nda-export-buttons">
                  <button
                    type="button"
                    className="nda-primary-btn"
                    disabled={busy}
                    onClick={() => void handleCountersign()}
                  >
                    {busy
                      ? "Stamping signature…"
                      : "Stamp Signature & Download Final PDF"}
                  </button>
                </div>

                {error && (
                  <div className="nda-alert error" role="alert">
                    {error}
                  </div>
                )}
                {successFile && (
                  <div className="nda-alert success" role="status">
                    <strong>Downloaded {successFile}.</strong> Both signatures
                    are now permanently stamped on Page 3 — ready to archive and
                    send back to your client.
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "blank" && (
            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-badge">PDF</span> Blank 3-Page
                  Fillable Mutual NDA
                </h2>
                <span className="nda-card-hint">
                  270 KB · 35 fillable fields · Open signature lines ·
                  DocuSign-ready
                </span>
              </div>
              <p style={{ marginBottom: "16px" }}>
                Prefer to print and sign with wet ink, fill in Adobe Acrobat /
                Microsoft Edge / Mac Preview, or upload to DocuSign? Download
                our lightweight 3-page master PDF below.
              </p>
              <div className="nda-export-buttons">
                <a
                  className="nda-primary-btn"
                  href={NDA_BLANK_PDF_URL}
                  download="Custom_Build_Studio_Mutual_NDA_2027.pdf"
                >
                  Download Blank 3-Page Fillable PDF (270 KB)
                </a>
              </div>

              <div className="nda-guide-grid">
                <div className="nda-guide-box">
                  <h3>iPad / iPhone (Apple Pencil or Finger)</h3>
                  <p>
                    Fastest option: use <strong>Tab 1 above</strong> right in
                    Safari. If signing the PDF in Apple Files or Mail, tap the{" "}
                    <strong>Markup pen icon</strong> (top right) →{" "}
                    <strong>+</strong> → <strong>Add Signature</strong> and drag
                    it onto the open line.
                  </p>
                </div>
                <div className="nda-guide-box">
                  <h3>Windows (Microsoft Edge or Adobe Acrobat)</h3>
                  <p>
                    Type into all shaded boxes, then use{" "}
                    <strong>Edge Draw</strong> (pen icon in top bar) or{" "}
                    <strong>Adobe Fill &amp; Sign → Sign → Draw/Type</strong> on
                    the open signature line.
                  </p>
                </div>
                <div className="nda-guide-box">
                  <h3>Mac (Preview)</h3>
                  <p>
                    Click fields to type, then click{" "}
                    <strong>Markup Toolbar → Sign</strong> to sign with your
                    Trackpad, Camera, or iPhone and place it on the line.
                  </p>
                </div>
                <div className="nda-guide-box">
                  <h3>Print &amp; Wet-Ink or DocuSign</h3>
                  <p>
                    Print on US Letter paper and sign by hand, or upload the PDF
                    directly to DocuSign / Adobe Sign — all 35 AcroForm fields
                    auto-detect automatically.
                  </p>
                </div>
              </div>
            </div>
          )}

          <p className="nda-legal-foot">
            Document ID: <strong>CBS-MNDA-2027.2</strong> · Custom Build Studio
            · Edmonton, Alberta, Canada · Streamlined drafting template (not
            legal advice; consult an Alberta business or IP lawyer before
            high-value execution).
          </p>
        </div>
      </section>
    </>
  );
}
