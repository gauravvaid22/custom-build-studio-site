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
export default function Contact() {
  const [params] = useSearchParams();
  const modelDiscovery = useModelDiscovery();
  const [startingPoint, setStartingPoint] = useState<"link" | "file" | "idea">(
    params.get("start") === "link"
      ? "link"
      : params.get("start") === "idea"
        ? "idea"
        : "file",
  );
  const requested = params.get("service") || "";
  const initialService = quoteServices.some((s) => s.id === requested)
    ? requested
    : params.get("start") === "link" ? "3d-printing" : "";
  const [selectedService, setSelectedService] = useState("");
  const [files, setFiles] = useState([1]);
  useEffect(() => setSelectedService(initialService), [initialService]);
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
    inputs?.forEach((input) => {
      Array.from(input.files || []).forEach((file) => {
        total += file.size;
      });
    });
    setBytes(total);
    return total;
  };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    // Omit unselected file inputs; each selected file keeps its own Netlify field.
    for (const [name, value] of Array.from(data.entries())) {
      if (value instanceof File && !value.name) data.delete(name);
    }
    if (!String(data.get("name")).trim() || (startingPoint !== "link" && !String(data.get("message")).trim())) {
      reportError(
        "Please include your name and a short description of your project.",
      );
      return;
    }
    if (startingPoint === "link") {
      try {
        const url = new URL(String(data.get("file-link") || "").trim());
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error();
        data.set("file-link", url.href);
      } catch {
        reportError("Paste the full model page link, starting with https:// or http://, without sign-in details.");
        return;
      }
      if (!String(data.get("message") || "").trim()) data.set("message", "Please quote printing the model at the supplied link. See the size, colour and quantity fields for my preferences.");
    }
    data.set("starting-point", startingPoint);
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
    if (data.get("bot-field")) {
      reportError(
        "Your request could not be sent. Please contact us by email.",
      );
      return;
    }
    const company = String(data.get("company") || "").trim();
    data.set(
      "subject",
      `[Custom Build Studio] Quote request from ${String(data.get("name")).trim()}${company ? ` (${company})` : ""}`,
    );
    setError("");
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
      trackQuote();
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
        eyebrow="REQUEST FOR QUOTE (RFQ) · EDMONTON, AB"
        title="Submit your project for technical review & quoting"
        description="Attach CAD files (STEP, STL, IGES), technical drawings, or photos of an existing component. We review feasibility, polymer suitability, and batch pricing before production."
      />
      <section className="section contact-section">
        <div className="container contact-grid">
          <aside className="contact-aside">
            <p className="eyebrow">COMMERCIAL ENGINEERING REVIEW</p>
            <h2>Direct technical support before production begins</h2>
            <p>
              Whether you have production-ready STEP assemblies or a worn OEM
              part that requires 3D scanning and CAD reconstruction, you work
              directly with our Edmonton studio.
            </p>
            <ul className="b2b-rfq-assurance" aria-label="Commercial quoting assurances">
              <li>
                <strong>DFM &amp; Polymer Consultation</strong>
                <span>Load, thermal, UV, and clearance review included before printing.</span>
              </li>
              <li>
                <strong>Confidentiality &amp; NDA Support</strong>
                <span>Request an NDA in the form prior to sending proprietary CAD assemblies.</span>
              </li>
              <li>
                <strong>Commercial Quotes &amp; Volume Pricing</strong>
                <span>Itemized CAD quotes with GST invoicing for single prototypes and batch runs.</span>
              </li>
              <li>
                <strong>Local Pickup &amp; Canada-Wide Shipping</strong>
                <span>Serving Edmonton industrial teams and commercial accounts across Canada.</span>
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
                <li>We review your CAD files, specs, or part photos for DFM feasibility.</li>
                <li>We confirm polymer grade, tolerances, lead time, and quantity breaks.</li>
                <li>You receive an itemized CAD quote before work begins.</li>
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
            <div className="honeypot" aria-hidden="true">
              <label>
                Leave this field blank
                <input name="bot-field" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <div className="form-heading">
              <h2>Request a B2B quote</h2>
              <p>Fields marked * are required. No payment is taken with this request.</p>
            </div>
            <fieldset className="quote-start" id="quote-start" disabled={status === "sending"}>
              <legend>Project input type</legend>
              <div className="quote-start-options">
                {([
                  ["file", "CAD / technical files", "Upload STEP, STL, IGES, DXF or PDF"],
                  ["idea", "Design or reverse eng.", "Specs, sketch or physical part to scan"],
                  ["link", "Shared file or link", "Drive, Dropbox, OneDrive or model URL"],
                ] as const).map(([value, title, description]) => <label className="quote-start-choice" key={value}>
                  <input type="radio" name="starting-point" value={value} checked={startingPoint === value} onChange={() => {
                    setStartingPoint(value);
                    if (value === "link" && !selectedService) setSelectedService("3d-printing");
                    if (!started.current) { started.current = true; trackQuoteStart(); }
                    trackModelDiscovery("model_quote_start", { starting_point: value });
                  }}/><strong>{title}</strong><span>{description}</span>
                </label>)}
              </div>
            </fieldset>
            <div className="quote-model-panel" hidden={startingPoint !== "link"}>
              <label htmlFor="file-link">Shared file folder or model link {startingPoint === "link" && "*"}
                <input id="file-link" name="file-link" type="url" maxLength={2000} required={startingPoint === "link"} disabled={status === "sending"} placeholder="https://drive.google.com/… or Dropbox / OneDrive link" aria-describedby="link-help" />
              </label>
              <span className="field-help" id="link-help">Ideal for large CAD assemblies (&gt;7 MB): paste a Google Drive, Dropbox, OneDrive, or model page URL.</span>
              {modelDiscovery.enabled && modelDiscovery.placements.quote && <details><summary>Looking for an existing open-source 3D model?</summary><ModelLibraries compact /><p className="small">{modelDiscovery.helperText}</p><Link className="text-link" to="/find-a-3d-model" target="_blank" rel="noopener noreferrer">Browse model libraries ↗</Link></details>}
            </div>
            <fieldset disabled={status === "sending"}>
              <legend className="sr-only">
                Your contact and project details
              </legend>
              <div className="form-grid">
                <label htmlFor="name">
                  Contact Name *
                  <input
                    id="name"
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={100}
                  />
                </label>
                <label htmlFor="company">
                  Company / Organization <span>(optional)</span>
                  <input
                    id="company"
                    name="company"
                    autoComplete="organization"
                    maxLength={120}
                    placeholder="Company or team name"
                  />
                </label>
                <label htmlFor="email">
                  Work Email *
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={200}
                  />
                </label>
                <label htmlFor="phone">
                  Phone <span>(optional)</span>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={40}
                  />
                </label>
                <div className="form-field">
                  <label htmlFor="service">Primary Service *</label>
                  <select
                    id="service"
                    name="service"
                    required
                    value={selectedService}
                    onChange={(event) => setSelectedService(event.target.value)}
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
                      Not sure / multiple services
                    </option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="project-type">Project Scope <span>(optional)</span></label>
                  <select id="project-type" name="project-type" defaultValue="">
                    <option value="">Select scope (optional)</option>
                    <option value="prototype">Functional Prototype / Fit-Check</option>
                    <option value="mro-replacement">MRO / Discontinued Part Replacement</option>
                    <option value="small-batch">Low-Volume Batch Production (10–250+)</option>
                    <option value="cad-reverse-eng">CAD Design / 3D Scan to STEP</option>
                    <option value="other">Other Commercial Project</option>
                  </select>
                </div>
              </div>
              <label htmlFor="message">
                Technical requirements &amp; project overview {startingPoint === "link" ? "(optional)" : "*"}
                <textarea
                  id="message"
                  name="message"
                  required={startingPoint !== "link"}
                  rows={5}
                  maxLength={6000}
                  placeholder="Describe part function, operating loads, temperature or outdoor/chemical exposure, critical tolerances, and any mating hardware."
                />
              </label>
              <div className="form-grid quote-model-details" hidden={startingPoint !== "link"}>
                <label htmlFor="size-preference">Target dimensions / scale <span>(optional)</span><input id="size-preference" name="size-preference" maxLength={160} placeholder="e.g. As modeled (1:1), or target mm" /></label>
                <label htmlFor="colour-preference">Finish / colour <span>(optional)</span><input id="colour-preference" name="colour-preference" maxLength={100} placeholder="e.g. Matte black, high-vis, or standard" /></label>
              </div>
              <div className="form-grid">
                <label htmlFor="quantity">
                  Quantity / Batch Size <span>(optional)</span>
                  <input
                    id="quantity"
                    name="quantity"
                    type="number"
                    min="1"
                    max="1000000"
                    step="1"
                    placeholder="e.g. 1, 25, 100"
                  />
                </label>
                <label htmlFor="material">
                  Preferred Polymer / Material <span>(optional)</span>
                  <input
                    id="material"
                    name="material"
                    maxLength={100}
                    placeholder="e.g. PA6-CF, PC-FR, ASA, PETG, or recommend"
                  />
                </label>
                <label htmlFor="deadline">
                  Target Delivery Date <span>(optional)</span>
                  <input id="deadline" name="deadline" type="date" />
                </label>
                <label htmlFor="location">
                  City / Shipping Destination <span>(optional)</span>
                  <input
                    id="location"
                    name="location"
                    autoComplete="address-level2"
                    maxLength={150}
                    placeholder="Edmonton pickup or city/province"
                  />
                </label>
              </div>
              <label className="rfq-nda-row" htmlFor="nda-requested">
                <input id="nda-requested" name="nda-requested" type="checkbox" value="yes" />
                <span>
                  <strong>Confidential project — NDA requested prior to full file transfer</strong>
                  <small>Check this box if your organization requires a signed NDA before uploading proprietary CAD assemblies.</small>
                </span>
              </label>
              <fieldset className="upload-box" hidden={startingPoint === "link"}>
                <legend>
                  CAD files, drawings &amp; photos <span>(optional)</span>
                </legend>
                <p id="file-help">
                  Attach up to 5 files (7 MB total: STEP, STL, IGES, 3MF, DXF,
                  PDF, ZIP, or photos). For larger assemblies (&gt;7 MB), choose
                  “Shared file or link” above to submit a Drive, Dropbox, or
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
              <details className="additional-notes">
                <summary>Add additional notes</summary>
                <label htmlFor="notes">
                  Anything else we should know?
                  <textarea id="notes" name="notes" rows={3} maxLength={3000} />
                </label>
              </details>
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
              Your details and files are used to review and respond to your
              enquiry. Avoid including sensitive personal documents.{" "}
              <Link to="/privacy">Privacy information</Link>.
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
