import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { business } from "../data/business";
import { quoteServices } from "../data/services";
import { PageIntro } from "../components/Shared";
import { trackQuote, trackQuoteStart, trackModelDiscovery } from "../components/Analytics";
import { ModelLibraries, useModelDiscovery } from "../components/ModelDiscovery";

const ALLOWED_EXTENSIONS =
  ".stl,.step,.stp,.iges,.igs,.obj,.3mf,.dxf,.svg,.jpg,.jpeg,.png,.webp,.pdf,.zip";
export const MAX_FILE_BYTES = 7_000_000; // Leave room below Netlify's 8 MB request limit for fields and multipart headers.
const UPLOAD_SLOTS = [1, 2, 3, 4, 5];
const QUOTE_DRAFT_KEY = "cbs-quote-draft-v1";

type QuoteDraft = {
  name: string;
  company: string;
  email: string;
  phone: string;
  service: string;
  projectType: string;
  fileLink: string;
  message: string;
  sizePreference: string;
  colourPreference: string;
  quantity: string;
  material: string;
  deadline: string;
  location: string;
  contactMethod: string;
  ndaRequested: boolean;
  notes: string;
};

const EMPTY_DRAFT: QuoteDraft = {
  name: "",
  company: "",
  email: "",
  phone: "",
  service: "",
  projectType: "",
  fileLink: "",
  message: "",
  sizePreference: "",
  colourPreference: "",
  quantity: "",
  material: "",
  deadline: "",
  location: "",
  contactMethod: "",
  ndaRequested: false,
  notes: "",
};

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export default function Contact() {
  const [params] = useSearchParams();
  const fromNda = params.get("from") === "nda";
  const modelDiscovery = useModelDiscovery();
  const hasStartParam = params.get("start") === "link" || params.get("start") === "idea";
  const [startingPoint, setStartingPoint] = useState<"link" | "file" | "idea">(
    params.get("start") === "link"
      ? "link"
      : params.get("start") === "idea"
        ? "idea"
        : "file",
  );
  const requested = params.get("service") || "";
  const isInitialPersonal = params.get("start") === "link" || params.get("mode") === "personal";
  const initialService =
    params.get("start") === "link"
      ? "model-link-print"
      : quoteServices.some((s) => s.id === requested)
        ? requested
        : isInitialPersonal
          ? "model-link-print"
          : "";
  const [draft, setDraft] = useState<QuoteDraft>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(QUOTE_DRAFT_KEY) || "null");
      if (saved && typeof saved === "object") {
        return {
          ...EMPTY_DRAFT,
          ...saved,
          service: initialService || saved.service || "",
        };
      }
    } catch {}
    return { ...EMPTY_DRAFT, service: initialService };
  });
  const [files, setFiles] = useState([1]);
  const [slotHasFile, setSlotHasFile] = useState<Record<number, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [restoredDraft, setRestoredDraft] = useState(false);
  useEffect(() => {
    if (initialService) {
      setDraft((prev) => (prev.service === initialService ? prev : { ...prev, service: initialService }));
    }
  }, [initialService]);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(QUOTE_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && (parsed.name || parsed.email || parsed.message || parsed.fileLink)) {
          setRestoredDraft(true);
        }
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      const hasAnyValue = Object.entries(draft).some(([k, v]) => k !== "service" && Boolean(v));
      if (hasAnyValue || draft.service) {
        sessionStorage.setItem(QUOTE_DRAFT_KEY, JSON.stringify(draft));
      }
    } catch {}
  }, [draft]);
  const isPersonalPrint =
    params.get("start") === "link" ||
    params.get("mode") === "personal" ||
    draft.service === "model-link-print";
  const updateField = <K extends keyof QuoteDraft>(key: K, value: QuoteDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle");
  const [error, setError] = useState("");
  const [bytes, setBytes] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const started = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const reportError = (message: string) => {
    setError(message);
    setStatus("error");
    requestAnimationFrame(() => errorRef.current?.focus());
  };
  const countBytes = () => {
    const inputs =
      formRef.current?.querySelectorAll<HTMLInputElement>("input[type=file]");
    let total = 0;
    const nextSlots: Record<number, boolean> = {};
    inputs?.forEach((input) => {
      const match = input.id.match(/^file_(\d+)$/);
      const slotNum = match ? Number(match[1]) : 0;
      const selected = Array.from(input.files || []);
      if (slotNum) nextSlots[slotNum] = selected.length > 0;
      selected.forEach((file) => {
        total += file.size;
      });
    });
    setSlotHasFile(nextSlots);
    setBytes(total);
    return total;
  };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const nextFieldErrors: Record<string, string> = {};
    const trimmedName = draft.name.trim();
    const trimmedEmail = draft.email.trim();
    const trimmedMessage = draft.message.trim();
    const normalizedLink = normalizeExternalUrl(draft.fileLink);

    if (!trimmedName) nextFieldErrors.name = "Enter your name so we know who to address the quote to.";
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = "Enter a valid email address (for example, name@example.com).";
    }
    if (!draft.service) nextFieldErrors.service = "Choose the service that best matches your project.";
    if (startingPoint !== "link" && !trimmedMessage) {
      nextFieldErrors.message = "Share a short description of your part, dimensions, or goal.";
    }
    if (startingPoint === "link") {
      try {
        const url = new URL(normalizedLink);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
        if (normalizedLink !== draft.fileLink) updateField("fileLink", url.href);
      } catch {
        nextFieldErrors.fileLink = "Paste a valid model or shared-folder link (for example, makerworld.com/… or https://drive.google.com/…).";
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const firstKey = Object.keys(nextFieldErrors)[0];
      const idMap: Record<string, string> = {
        name: "name",
        email: "email",
        service: "service",
        message: "message",
        fileLink: "file-link",
      };
      const targetEl = formRef.current?.querySelector<HTMLElement>(`#${idMap[firstKey] || firstKey}`);
      targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
      targetEl?.focus();
      setError("Please check the highlighted fields above before sending.");
      setStatus("error");
      return;
    }

    const data = new FormData(form);
    // Omit unselected file inputs; each selected file keeps its own Netlify field.
    for (const [name, value] of Array.from(data.entries())) {
      if (value instanceof File && !value.name) data.delete(name);
    }
    if (startingPoint === "link") {
      data.set("file-link", normalizedLink);
      if (!trimmedMessage) data.set("message", "Please quote printing the model at the supplied link. See the size, colour and quantity fields for my preferences.");
    }
    data.set("starting-point", startingPoint);
    if (startingPoint !== "link") {
      if (countBytes() > MAX_FILE_BYTES) {
        reportError(
          "Your attachments are over 7 MB in total. Remove a file or add a shared download link below, then send again.",
        );
        return;
      }
      for (const value of data.values()) {
        if (
          value instanceof File &&
          value.size &&
          !ALLOWED_EXTENSIONS.split(",").some((ext) =>
            value.name.toLowerCase().endsWith(ext),
          )
        ) {
          reportError(
            "One attachment uses an unsupported format. Use a listed file type or share a download link.",
          );
          return;
        }
      }
    }
    if (data.get("bot-field")) {
      reportError(
        "Your request could not be sent. Please contact us by email.",
      );
      return;
    }
    const company = String(data.get("company") || "").trim();
    data.set(
      "subject",
      `[Custom Build Studio] Quote request from ${trimmedName}${company ? ` (${company})` : ""}`,
    );
    setError("");
    setFieldErrors({});
    setStatus("sending");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 35000);
    try {
      const response = await fetch("/contact", {
        method: "POST",
        body: data,
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("submission-failed");
      try {
        sessionStorage.removeItem(QUOTE_DRAFT_KEY);
      } catch {}
      const highTicket =
        draft.service === "cad-design" ||
        draft.service === "3d-scanning" ||
        draft.projectType === "small-batch" ||
        draft.projectType === "cad-reverse-eng" ||
        startingPoint === "idea";
      await trackQuote({
        isCommercial: !isPersonalPrint,
        valueCad: highTicket ? 150 : 65,
        email: trimmedEmail,
      });
      if (startingPoint === "link") trackModelDiscovery("model_quote_sent", { starting_point: "link" });
      navigate("/thank-you", { state: { submitted: true } });
    } catch {
      reportError(
        "We couldn’t confirm your request was received. Your details are still here. Please try again, or email custombuildstudio@gmail.com. If the connection timed out, check with us before sending again.",
      );
    } finally {
      window.clearTimeout(timeout);
      setStatus((current) => (current === "sending" ? "idle" : current));
    }
  }
  return (
    <>
      <PageIntro
        eyebrow={isPersonalPrint ? "CUSTOM 3D PRINT QUOTE · EDMONTON, AB" : "REQUEST FOR QUOTE (RFQ) · EDMONTON, AB"}
        title={isPersonalPrint ? "Send your 3D model link for a print quote" : "Submit your project for technical review & quoting"}
        description={
          isPersonalPrint
            ? "Paste a link from Printables, MakerWorld, or Thingiverse (or a shared Drive/Dropbox folder). No printer, CAD software, or business account required."
            : "Attach CAD files (STEP, STL, IGES), technical drawings, or photos of an existing component. We review feasibility, polymer suitability, and batch pricing before production."
        }
      />
      <section className="section contact-section">
        <div className="container contact-grid">
          <div className="contact-mobile-quick-links">
            <span>Prefer direct contact?</span>
            <a href={`mailto:${business.email}`}>Email studio</a>
            <a href={`tel:${business.telephone}`}>{business.phone}</a>
          </div>
          <aside className="contact-aside">
            <p className="eyebrow">{isPersonalPrint ? "EDMONTON 3D PRINTING STUDIO" : "COMMERCIAL ENGINEERING REVIEW"}</p>
            <h2>{isPersonalPrint ? "Friendly print review before you pay a cent" : "Direct technical support before production begins"}</h2>
            <p>
              {isPersonalPrint
                ? "Not sure about material, scale, or strength? Send the model link and tell us how you plan to use it—we’ll recommend the right filament and confirm pricing first."
                : "Whether you have production-ready STEP assemblies or a worn OEM part that requires 3D scanning and CAD reconstruction, you work directly with our Edmonton studio."}
            </p>
            <ul className="b2b-rfq-assurance" aria-label="Quoting assurances">
              <li>
                <strong>{isPersonalPrint ? "No Printer or CAD Experience Needed" : "DFM & Polymer Consultation"}</strong>
                <span>{isPersonalPrint ? "We check printability, wall strength, and colour options before quoting." : "Load, thermal, UV, and clearance review included before printing."}</span>
              </li>
              <li>
                <strong>{isPersonalPrint ? "Colour, Size & Finish Help" : "Confidentiality & NDA Support"}</strong>
                <span>
                  {isPersonalPrint ? (
                    "Not sure about colour or strength? We’ll recommend the best fit for how you’ll use it."
                  ) : (
                    <>
                      Need an NDA before sending CAD assemblies?{" "}
                      <Link to="/nda" style={{ textDecoration: "underline", fontWeight: 600 }}>
                        Fill &amp; sign our Mutual NDA online ↗
                      </Link>
                    </>
                  )}
                </span>
              </li>
              <li>
                <strong>{isPersonalPrint ? "Clear CAD Pricing Upfront" : "Commercial Quotes & Volume Pricing"}</strong>
                <span>{isPersonalPrint ? "No payment is taken until you approve your exact price and timing." : "Itemized CAD quotes with GST invoicing for single prototypes and batch runs."}</span>
              </li>
              <li>
                <strong>Local Pickup &amp; Canada-Wide Shipping</strong>
                <span>Serving Edmonton pickup and tracked shipping across Canada.</span>
              </li>
            </ul>
            <div className="contact-links">
              <a href={`mailto:${business.email}`}>
                <span>Email</span>
                {business.email} ↗
              </a>
              <a href={`tel:${business.telephone}`}>
                <span>Call</span>
                {business.phone} ↗
              </a>
              <div>
                <span>Facility</span>Edmonton, Alberta, Canada
              </div>
            </div>
            <div className="what-next">
              <h3>Quoting workflow</h3>
              <ol>
                <li>We review your model link, CAD files, or part photos for feasibility.</li>
                <li>We confirm material, size, lead time, and quantity pricing.</li>
                <li>You receive a clear CAD quote before any work begins.</li>
              </ol>
            </div>
          </aside>
          <form
            suppressHydrationWarning
            ref={formRef}
            className="quote-form"
            name="contact"
            method="POST"
            action="/thank-you"
            encType="multipart/form-data"
            data-netlify="true"
            data-netlify-honeypot="bot-field"
            noValidate
            onSubmit={submit}
            onChange={() => {
              if (!started.current) {
                started.current = true;
                trackQuoteStart();
              }
            }}
          >
            <input type="hidden" name="form-name" value="contact" />
            <input
              type="hidden"
              name="subject"
              value="[Custom Build Studio] Quote request"
            />
            <input type="hidden" name="notes" value="" />
            <div className="honeypot" aria-hidden="true">
              <label>
                Leave this field blank
                <input name="bot-field" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div className="form-heading" id="quote-start">
              <h2>{isPersonalPrint ? "Request a custom 3D print quote" : "Request a B2B quote"}</h2>
              <p>Fields marked * are required. No payment is taken with this request.</p>
              {fromNda && (
                <p className="field-help" role="status" style={{ padding: "10px 12px", borderRadius: "6px", background: "#f5f7f8", border: "1px solid #d5dce0", color: "#171c20" }}>
                  <strong>Mutual NDA details carried over.</strong> Attach your downloaded NDA PDF alongside your STEP/STL files in the upload section below.
                </p>
              )}
              {restoredDraft && !fromNda && (
                <p className="field-help" role="status">
                  Your previous draft was restored.{" "}
                  <button
                    type="button"
                    className="inline-link draft-clear-btn"
                    onClick={() => {
                      setDraft({ ...EMPTY_DRAFT, service: initialService });
                      setRestoredDraft(false);
                      setFieldErrors({});
                      try { sessionStorage.removeItem(QUOTE_DRAFT_KEY); } catch {}
                    }}
                  >
                    Clear draft
                  </button>
                </p>
              )}
            </div>
            <fieldset className="quote-start" disabled={status === "sending"}>
              <legend>Project input type</legend>
              <div className="quote-start-options">
                {([
                  ["idea", "Functional CAD or reverse eng.", "Sketch, specs, call or broken part to rebuild"],
                  ["file", "CAD / technical files", "Upload STEP, STL, IGES, DXF or PDF (≤7 MB)"],
                  ["link", isPersonalPrint ? "Model page or shared link" : "Shared CAD folder (>7 MB)", isPersonalPrint ? "Printables, MakerWorld, Drive or Dropbox" : "Google Drive, Dropbox or OneDrive link"],
                ] as const).map(([value, title, description]) => <label className="quote-start-choice" key={value}>
                  <input type="radio" name="starting-point" value={value} checked={startingPoint === value} onChange={() => {
                    setStartingPoint(value);
                    if (value === "link" && isInitialPersonal && (!draft.service || draft.service === "3d-printing")) updateField("service", "model-link-print");
                    if (!started.current) { started.current = true; trackQuoteStart(); }
                    trackModelDiscovery("model_quote_start", { starting_point: value });
                  }}/><strong>{title}</strong><span>{description}</span>
                </label>)}
              </div>
            </fieldset>
            <div className="quote-model-panel" hidden={startingPoint !== "link"}>
              <label htmlFor="file-link">Model page or shared folder link {startingPoint === "link" && "*"}
                <input
                  id="file-link"
                  name="file-link"
                  type="url"
                  maxLength={2000}
                  required={startingPoint === "link"}
                  disabled={status === "sending"}
                  value={draft.fileLink}
                  onChange={(e) => updateField("fileLink", e.target.value)}
                  onBlur={() => {
                    const normalized = normalizeExternalUrl(draft.fileLink);
                    if (normalized !== draft.fileLink) updateField("fileLink", normalized);
                  }}
                  placeholder="makerworld.com/… or https://drive.google.com/…"
                  aria-invalid={Boolean(fieldErrors.fileLink)}
                  aria-describedby={fieldErrors.fileLink ? "file-link-error link-help" : "link-help"}
                />
              </label>
              {fieldErrors.fileLink && <span className="field-error" id="file-link-error" role="alert">{fieldErrors.fileLink}</span>}
              <span className="field-help" id="link-help">Paste a Printables, MakerWorld, Thingiverse, Google Drive, Dropbox, or OneDrive link — we’ll add https:// automatically if needed.</span>
              {modelDiscovery.enabled && modelDiscovery.placements.quote && <details><summary>Looking for an existing open-source 3D model?</summary><ModelLibraries compact /><p className="small">{modelDiscovery.helperText}</p><Link className="text-link" to="/find-a-3d-model" target="_blank" rel="noopener noreferrer">Browse model libraries ↗</Link></details>}
            </div>
            <fieldset disabled={status === "sending"}>
              <legend className="sr-only">
                Your contact and project details
              </legend>
              <div className="form-grid">
                <label htmlFor="name">
                  {isPersonalPrint ? "Your Name *" : "Contact Name *"}
                  <input
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={draft.name}
                    onChange={(e) => updateField("name", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    aria-describedby={fieldErrors.name ? "name-error" : undefined}
                  />
                  {fieldErrors.name && <span className="field-error" id="name-error" role="alert">{fieldErrors.name}</span>}
                </label>
                <label htmlFor="email">
                  {isPersonalPrint ? "Email *" : "Work Email *"}
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={200}
                    value={draft.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? "email-error" : undefined}
                  />
                  {fieldErrors.email && <span className="field-error" id="email-error" role="alert">{fieldErrors.email}</span>}
                </label>
                <div className="form-field">
                  <label htmlFor="service">Primary Service *</label>
                  <select
                    id="service"
                    name="service"
                    required
                    value={draft.service}
                    onChange={(event) => updateField("service", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.service)}
                    aria-describedby={fieldErrors.service ? "service-error" : undefined}
                  >
                    <option value="" disabled>
                      Select a service
                    </option>
                    {quoteServices.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.name}
                      </option>
                    ))}
                    <option value="not-sure">
                      Not sure / multiple services (CAD + printing)
                    </option>
                    <option value="model-link-print">
                      Custom 3D Print from a Model Link
                    </option>
                  </select>
                  {fieldErrors.service && <span className="field-error" id="service-error" role="alert">{fieldErrors.service}</span>}
                </div>
                <label htmlFor="phone">
                  Phone <span>(optional)</span>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={40}
                    value={draft.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                  />
                </label>
                {!isPersonalPrint && (
                  <div className="form-field">
                    <label htmlFor="contact-method">Preferred Consultation Method <span>(optional)</span></label>
                    <select
                      id="contact-method"
                      name="contact-method"
                      value={draft.contactMethod}
                      onChange={(e) => updateField("contactMethod", e.target.value)}
                    >
                      <option value="">Select preference (optional)</option>
                      <option value="edmonton-in-person">Meet In-Person in South Edmonton (by appointment)</option>
                      <option value="edmonton-onsite">On-Site Shop / Job-Site Visit (Edmonton · Nisku · Leduc · Acheson)</option>
                      <option value="canada-call">Phone / Video Engineering Call (Canada-Wide)</option>
                      <option value="email-quote">Email / Direct Written Quote</option>
                    </select>
                  </div>
                )}
              </div>
              <label htmlFor="message">
                {isPersonalPrint ? "Notes about how you’ll use it (optional)" : "Technical requirements & project overview *"}
                <textarea
                  id="message"
                  name="message"
                  required={startingPoint !== "link"}
                  rows={isPersonalPrint ? 3 : 5}
                  maxLength={6000}
                  value={draft.message}
                  onChange={(e) => updateField("message", e.target.value)}
                  placeholder={
                    isPersonalPrint
                      ? "Any preferred size, strength, indoor/outdoor use, or colour notes — 'not sure' is completely fine."
                      : "Describe part function, operating loads, temperature or outdoor/chemical exposure, critical tolerances, and any mating hardware."
                  }
                  aria-invalid={Boolean(fieldErrors.message)}
                  aria-describedby={fieldErrors.message ? "message-error" : undefined}
                />
                {fieldErrors.message && <span className="field-error" id="message-error" role="alert">{fieldErrors.message}</span>}
              </label>
              <div className="form-grid quote-model-details" hidden={startingPoint !== "link"}>
                <label htmlFor="size-preference">Target dimensions / scale <span>(optional)</span><input id="size-preference" name="size-preference" maxLength={160} value={draft.sizePreference} onChange={(e) => updateField("sizePreference", e.target.value)} placeholder="e.g. As modeled (1:1), or target mm" /></label>
                <label htmlFor="colour-preference">Finish / colour <span>(optional)</span><input id="colour-preference" name="colour-preference" maxLength={100} value={draft.colourPreference} onChange={(e) => updateField("colourPreference", e.target.value)} placeholder="e.g. Matte black, white, or not sure" /></label>
              </div>
              <details className="optional-commercial-fields" open={fromNda || draft.ndaRequested || (!isPersonalPrint && !hasStartParam) ? true : undefined}>
                <summary>
                  <span>
                    {isPersonalPrint
                      ? "Optional details (quantity, delivery date, or business / NDA project)"
                      : "Optional commercial specs (company, scope, quantity, polymer, deadline, NDA)"}
                  </span>
                  <span className="summary-toggle-icon" aria-hidden="true">+</span>
                </summary>
                <div className="optional-commercial-body">
                  <div className="form-grid">
                    <label htmlFor="company">
                      Company / Organization <span>(optional)</span>
                      <input
                        id="company"
                        name="company"
                        autoComplete="organization"
                        maxLength={120}
                        value={draft.company}
                        onChange={(e) => updateField("company", e.target.value)}
                        placeholder="Company or team name"
                      />
                    </label>
                    <div className="form-field">
                      <label htmlFor="project-type">Project Scope <span>(optional)</span></label>
                      <select
                        id="project-type"
                        name="project-type"
                        value={draft.projectType}
                        onChange={(e) => updateField("projectType", e.target.value)}
                      >
                        <option value="">Select scope (optional)</option>
                        <option value="prototype">Functional Prototype / Fit-Check</option>
                        <option value="mro-replacement">MRO / Discontinued Part Replacement</option>
                        <option value="small-batch">Low-Volume Batch Production (10–250+)</option>
                        <option value="cad-reverse-eng">CAD Design / 3D Scan to STEP</option>
                        <option value="other">Other Project</option>
                      </select>
                    </div>
                    <label htmlFor="quantity">
                      Quantity / Batch Size <span>(optional)</span>
                      <input
                        id="quantity"
                        name="quantity"
                        type="number"
                        min="1"
                        max="1000000"
                        step="1"
                        value={draft.quantity}
                        onChange={(e) => updateField("quantity", e.target.value)}
                        placeholder="e.g. 1, 25, 100"
                      />
                    </label>
                    <label htmlFor="material">
                      Preferred Polymer / Material <span>(optional)</span>
                      <input
                        id="material"
                        name="material"
                        maxLength={100}
                        value={draft.material}
                        onChange={(e) => updateField("material", e.target.value)}
                        placeholder="e.g. PA6-CF, PC-FR, ASA, PETG, or recommend"
                      />
                    </label>
                    <label htmlFor="deadline">
                      Target Delivery Date <span>(optional)</span>
                      <input id="deadline" name="deadline" type="date" value={draft.deadline} onChange={(e) => updateField("deadline", e.target.value)} />
                    </label>
                    <label htmlFor="location">
                      Edmonton Meet-Up or Canadian City <span>(optional)</span>
                      <input
                        id="location"
                        name="location"
                        autoComplete="address-level2"
                        maxLength={150}
                        value={draft.location}
                        onChange={(e) => updateField("location", e.target.value)}
                        placeholder="South Edmonton appointment, or city & province"
                      />
                    </label>
                  </div>
                  <label className="rfq-nda-row" htmlFor="nda-requested">
                    <input
                      id="nda-requested"
                      name="nda-requested"
                      type="checkbox"
                      value="yes"
                      checked={draft.ndaRequested}
                      onChange={(e) => updateField("ndaRequested", e.target.checked)}
                    />
                    <span>
                      <strong>Confidential project — NDA requested prior to full file transfer</strong>
                      <small>
                        Check this box if your organization requires a signed NDA before uploading proprietary CAD assemblies.{" "}
                        <Link to="/nda" style={{ textDecoration: "underline", fontWeight: 600 }}>
                          Fill &amp; sign our 3-page Mutual NDA online ↗
                        </Link>
                      </small>
                    </span>
                  </label>
                </div>
              </details>
              <fieldset className="upload-box" hidden={startingPoint === "link"} disabled={startingPoint === "link"}>
                <legend>
                  CAD files, drawings &amp; photos <span>(optional)</span>
                </legend>
                <p id="file-help">
                  Attach up to 5 files (7 MB total: STEP, STL, IGES, 3MF, DXF,
                  PDF, ZIP, or photos). For larger assemblies (&gt;7 MB), choose
                  “Model page or shared link” above to submit a Drive, Dropbox, or
                  OneDrive URL.
                </p>
                {/* Netlify supports one file per named field. Keep all five
                    fields in static HTML for detection. Do not use multiple or
                    accept: mobile pickers can hide STEP/STL with extension filters. */}
                {UPLOAD_SLOTS.map((id) => (
                  <div
                    className="file-row"
                    key={id}
                    hidden={!files.includes(id)}
                  >
                    <label htmlFor={`file_${id}`}>
                      Attachment {id}
                      <input
                        type="file"
                        id={`file_${id}`}
                        name={`file_${id}`}
                        disabled={!files.includes(id) || status === "sending"}
                        aria-describedby="file-help file-total"
                        onChange={countBytes}
                      />
                    </label>
                    {(files.length > 1 || slotHasFile[id]) && (
                      <button
                        type="button"
                        className="file-remove"
                        aria-label={`Remove attachment ${id}`}
                        onClick={() => {
                          const input =
                            formRef.current?.querySelector<HTMLInputElement>(
                              `#file_${id}`,
                            );
                          if (input) input.value = "";
                          if (files.length > 1)
                            setFiles((current) =>
                              current.filter((slot) => slot !== id),
                            );
                          countBytes();
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
                <div className="upload-bottom">
                  {files.length < UPLOAD_SLOTS.length && (
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => {
                        const next = UPLOAD_SLOTS.find(
                          (id) => !files.includes(id),
                        )!;
                        setFiles((current) => [...current, next]);
                      }}
                    >
                      + Add another file
                    </button>
                  )}
                  <span
                    id="file-total"
                    className={
                      bytes > MAX_FILE_BYTES ? "file-size invalid" : "file-size"
                    }
                    aria-live="polite"
                  >
                    {(bytes / 1_000_000).toFixed(1)} / 7 MB
                  </span>
                </div>
              </fieldset>
            </fieldset>
            {error && (
              <div
                ref={errorRef}
                tabIndex={-1}
                className="form-error"
                role="alert"
              >
                {error}
              </div>
            )}
            <p className="form-privacy">
              <strong>Functional &amp; mechanical projects only:</strong> We
              design and manufacture functional prototypes, enclosures, jigs,
              and replacement parts (FDM from $35 CAD · CF/Resin from $45 CAD ·
              CAD $75/hr). We do not quote organic figurines, tabletop
              miniatures, or cosplay props. Your details and files are strictly
              confidential. <Link to="/privacy">Privacy information</Link>.
            </p>
            {startingPoint === "link" && <p className="small">{modelDiscovery.permissionText}{modelDiscovery.responseTime && ` ${modelDiscovery.responseTime}`}</p>}
            <button
              type="submit"
              className="button submit-button"
              disabled={status === "sending"}
            >
              {status === "sending"
                ? "Sending your request…"
                : startingPoint === "link" ? modelDiscovery.quoteButtonLabel : "Send Quote Request"}
              <span aria-hidden="true">↗</span>
            </button>
            <p className="small form-status" role="status">
              {status === "sending"
                ? "Please keep this page open while your files upload."
                : "No payment is taken with this request."}
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
