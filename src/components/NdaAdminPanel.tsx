import { useCallback, useEffect, useRef, useState } from "react";
import SignaturePad, { type SignaturePadHandle } from "./SignaturePad";
import { business } from "../data/business";
import {
  buildNdaFilename,
  countersignExistingPdf,
  inspectUploadedNdaPdf,
  triggerPdfDownload,
  uint8ToBase64,
  type NdaFormData,
  type NdaInspectionResult,
} from "../lib/ndaPdfFiller";
import "../nda-signer.css";

type StudioProfile = {
  printedName: string;
  title: string;
  legalEntity: string;
  email: string;
  phone: string;
  initials: string;
  sigPngBase64: string;
  updatedAt?: string;
};

type VaultEnvelope = {
  id: string;
  status: "pending_client" | "executed" | "voided";
  createdAt: string;
  executedAt: string | null;
  voidedAt: string | null;
  filename: string | null;
  partyBName: string;
  partyBContact: string;
  partyBEmail: string;
  projectRef: string;
  protections: string[];
  specialTerms: string;
  signingUrl: string;
  paperlessSynced: boolean;
  studioEmailSent: boolean;
  clientEmailSent: boolean;
  inviteEmailSent: boolean;
};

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

function makeDefaultAdminForm(): NdaFormData {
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
    initA: "CBS",
    initB: "",
    partyAPrintedName: "",
    partyATitle: "Owner / Principal",
    partyALegalEntity: "Custom Build Studio (AB Sole Prop.)",
    partyADate: today,
    partyAEmail: business.email,
    partyAPhone: business.phone,
    partyBPrintedName: "",
    partyBTitle: "",
    partyBLegalEntity: "",
    partyBDate: "",
    partyBEmail: "",
    partyBPhone: "",
  };
}

export default function NdaAdminPanel() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profile, setProfile] = useState<StudioProfile | null>(null);
  const [envelopes, setEnvelopes] = useState<VaultEnvelope[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [paperlessConfigured, setPaperlessConfigured] = useState(false);

  // Create & Send form state
  const [form, setForm] = useState<NdaFormData>(() => makeDefaultAdminForm());
  const [useSavedSig, setUseSavedSig] = useState(false);
  const [saveProfile, setSaveProfile] = useState(true);
  const [sendInviteEmail, setSendInviteEmail] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createdResult, setCreatedResult] = useState<{
    id: string;
    signingUrl: string;
    inviteEmailSent: boolean;
    inviteEmailError?: string;
    clientName: string;
    projectRef: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState("");

  // Vault filter
  const [filterStatus, setFilterStatus] = useState<"all" | "pending_client" | "executed" | "voided">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const sigARef = useRef<SignaturePadHandle | null>(null);

  // Legacy manual PDF countersign fallback (for wet-ink/Acrobat PDFs emailed back)
  const [csFile, setCsFile] = useState<File | null>(null);
  const [csBytes, setCsBytes] = useState<Uint8Array | null>(null);
  const [csInspection, setCsInspection] = useState<NdaInspectionResult | null>(null);
  const [csBusy, setCsBusy] = useState(false);
  const [csError, setCsError] = useState("");
  const [csSuccess, setCsSuccess] = useState("");
  const csSigRef = useRef<SignaturePadHandle | null>(null);
  const csFileInputRef = useRef<HTMLInputElement | null>(null);

  const loadVault = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/.netlify/functions/nda?action=admin_list", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load NDA Vault.");
      setEnvelopes(Array.isArray(data.envelopes) ? data.envelopes : []);
      setEmailConfigured(Boolean(data.emailConfigured));
      setPaperlessConfigured(Boolean(data.paperlessConfigured));
      if (data.profile) {
        const p = data.profile as StudioProfile;
        setProfile(p);
        setForm((prev) => ({
          ...prev,
          partyAPrintedName: prev.partyAPrintedName || p.printedName || "",
          partyATitle: p.title || prev.partyATitle,
          initA: p.initials || prev.initA,
        }));
        if (p.sigPngBase64) setUseSavedSig(true);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load NDA Vault.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  const update = <K extends keyof NdaFormData>(key: K, value: NdaFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setCreateError("");
  };

  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreatedResult(null);

    if (!form.partyAPrintedName.trim()) {
      setCreateError("Enter your Studio Printed Name (Party A) before creating the signing link.");
      return;
    }

    let sigBase64 = "";
    if (useSavedSig && profile?.sigPngBase64) {
      sigBase64 = profile.sigPngBase64;
    } else {
      const bytes = (await sigARef.current?.exportPngBytes()) ?? null;
      if (!bytes) {
        setCreateError("Draw or type Custom Build Studio's Party A signature first.");
        return;
      }
      sigBase64 = uint8ToBase64(bytes);
    }

    setCreating(true);
    try {
      const res = await fetch("/.netlify/functions/nda?action=admin_create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partyASigBase64: sigBase64,
          saveStudioProfile: saveProfile,
          sendInviteEmail: Boolean(sendInviteEmail && form.partyBEmail.trim()),
          form: {
            ...form,
            partyADate: form.partyADate || todayIsoEdmonton(),
            partyBEmailPhone: [form.partyBEmail.trim(), form.partyBPhone.trim()]
              .filter(Boolean)
              .join(" · "),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create signing link.");

      setCreatedResult({
        id: data.id,
        signingUrl: data.signingUrl,
        inviteEmailSent: Boolean(data.inviteEmailSent),
        inviteEmailError: data.inviteEmailError,
        clientName: form.partyBContact || form.partyBName || "Client",
        projectRef: form.projectRef,
      });

      // Reset customer fields for the next NDA while preserving Studio Party A info
      setForm((prev) => ({
        ...makeDefaultAdminForm(),
        partyAPrintedName: prev.partyAPrintedName,
        partyATitle: prev.partyATitle,
        initA: prev.initA,
      }));
      void loadVault();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not create signing link.");
    } finally {
      setCreating(false);
    }
  }

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(""), 2500);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleVoidOrDelete(id: string, hardDelete = false) {
    try {
      const res = await fetch("/.netlify/functions/nda?action=admin_void", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, hardDelete }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Action failed.");
      }
      void loadVault();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not update NDA.");
    }
  }

  async function handleLegacyFile(file: File | null) {
    setCsError("");
    setCsSuccess("");
    if (!file) {
      setCsFile(null);
      setCsBytes(null);
      setCsInspection(null);
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectUploadedNdaPdf(bytes);
      setCsFile(file);
      setCsBytes(bytes);
      setCsInspection(info);
    } catch (err) {
      setCsError(err instanceof Error ? err.message : "Could not read PDF.");
    }
  }

  async function handleLegacyCountersign() {
    setCsError("");
    setCsSuccess("");
    if (!csFile || !csBytes) {
      setCsError("Select a PDF to countersign first.");
      return;
    }
    let sigPng: Uint8Array | null = null;
    if (useSavedSig && profile?.sigPngBase64) {
      const bin = atob(profile.sigPngBase64);
      sigPng = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) sigPng[i] = bin.charCodeAt(i);
    } else {
      sigPng = (await csSigRef.current?.exportPngBytes()) ?? null;
    }
    if (!sigPng) {
      setCsError("Draw or use your saved Studio signature before stamping.");
      return;
    }
    setCsBusy(true);
    try {
      const today = todayIsoEdmonton();
      const outBytes = await countersignExistingPdf(csBytes, {
        party: "a",
        sigPng,
        printedName: form.partyAPrintedName || profile?.printedName || "Custom Build Studio",
        title: form.partyATitle || profile?.title || "Owner / Principal",
        dateSigned: today,
        initials: form.initA || profile?.initials || "CBS",
        flatten: true,
        clientDisplay: csInspection?.partyBName || undefined,
      });
      const filename = buildNdaFilename({
        dateIso: today,
        clientLabel: csInspection?.partyBName || csFile.name,
        status: "Fully_Executed",
      });
      triggerPdfDownload(outBytes, filename);
      setCsSuccess(`Downloaded ${filename}.`);
    } catch (err) {
      setCsError(err instanceof Error ? err.message : "Countersign failed.");
    } finally {
      setCsBusy(false);
    }
  }

  const filteredEnvelopes = envelopes.filter((env) => {
    if (filterStatus !== "all" && env.status !== filterStatus) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return [env.partyBName, env.partyBContact, env.partyBEmail, env.projectRef, env.filename]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const buildEmailCopy = (url: string, clientName: string, projectRef: string) =>
    [
      `Hi ${clientName || "there"},`,
      ``,
      `I have prepared and signed our 3-page Mutual NDA (CBS-MNDA-2027.2)${projectRef ? ` for ${projectRef}` : ""}.`,
      ``,
      `Open your private link to review and add your signature on iPad, phone, or computer:`,
      url,
      ``,
      `As soon as you sign, the fully executed PDF downloads to your device and saves automatically for both of us.`,
      ``,
      `Best,`,
      `${form.partyAPrintedName || profile?.printedName || "Custom Build Studio"} · Custom Build Studio · ${business.phone}`,
    ].join("\n");

  return (
    <div className="nda-admin-panel">
      <div className="nda-card">
        <div className="nda-card-head">
          <h2>Send Pre-Signed Mutual NDA</h2>
          <span className="nda-card-hint">
            Sign as Party A, generate one private link for your customer, and auto-save the executed PDF on completion
          </span>
        </div>

        <form onSubmit={(e) => void handleCreateLink(e)}>
          <div className="nda-grid-2" style={{ marginBottom: "18px" }}>
            <div className="nda-field">
              <label htmlFor="admin-nda-client-name">
                Customer / Business Name{" "}
                <span className="nda-opt-tag">(optional; client can edit)</span>
              </label>
              <input
                id="admin-nda-client-name"
                type="text"
                value={form.partyBName}
                placeholder="e.g., Northstar Robotics Inc."
                onChange={(e) => update("partyBName", e.target.value)}
              />
            </div>

            <div className="nda-field">
              <label htmlFor="admin-nda-client-contact">
                Customer Contact Name{" "}
                <span className="nda-opt-tag">(optional)</span>
              </label>
              <input
                id="admin-nda-client-contact"
                type="text"
                value={form.partyBContact}
                placeholder="e.g., Alex Rivera"
                onChange={(e) => update("partyBContact", e.target.value)}
              />
            </div>

            <div className="nda-field">
              <label htmlFor="admin-nda-client-email">
                Customer Email{" "}
                <span className="nda-opt-tag">(optional; needed for auto-email)</span>
              </label>
              <input
                id="admin-nda-client-email"
                type="email"
                value={form.partyBEmail}
                placeholder="client@company.com"
                onChange={(e) => update("partyBEmail", e.target.value)}
              />
            </div>

            <div className="nda-field">
              <label htmlFor="admin-nda-project-ref">
                Project Name / RFQ Ref{" "}
                <span className="nda-opt-tag">(optional)</span>
              </label>
              <input
                id="admin-nda-project-ref"
                type="text"
                value={form.projectRef}
                placeholder="e.g., Enclosure Gen-3 / RFQ-2027-04"
                onChange={(e) => update("projectRef", e.target.value)}
              />
            </div>
          </div>

          <fieldset className="nda-fieldset" style={{ marginBottom: "18px" }}>
            <legend className="nda-field-legend">
              Optional Protections for this NDA (unchecked by default)
            </legend>
            <div className="nda-safeguards-grid">
              <label className="nda-safeguard-opt" htmlFor="admin-opt-portfolio">
                <input
                  id="admin-opt-portfolio"
                  name="adminOptNoPortfolio"
                  type="checkbox"
                  checked={form.optNoPortfolio}
                  onChange={(e) => update("optNoPortfolio", e.target.checked)}
                />
                <div>
                  <strong>No Portfolio or Social Media Posts</strong>
                  <span>No photos, renders, or client mentions online (Sec. 8).</span>
                </div>
              </label>

              <label className="nda-safeguard-opt" htmlFor="admin-opt-ai">
                <input
                  id="admin-opt-ai"
                  name="adminOptNoAi"
                  type="checkbox"
                  checked={form.optNoAi}
                  onChange={(e) => update("optNoAi", e.target.checked)}
                />
                <div>
                  <strong>No Public AI / ML Training</strong>
                  <span>No uploading CAD or scan meshes to public AI tools (Sec. 4.2).</span>
                </div>
              </label>

              <label className="nda-safeguard-opt" htmlFor="admin-opt-rev">
                <input
                  id="admin-opt-rev"
                  name="adminOptNoRev"
                  type="checkbox"
                  checked={form.optNoReverseEng}
                  onChange={(e) => update("optNoReverseEng", e.target.checked)}
                />
                <div>
                  <strong>No Reverse Engineering or Copying</strong>
                  <span>No unauthorized scanning or third-party production (Sec. 4.1).</span>
                </div>
              </label>

              <label className="nda-safeguard-opt" htmlFor="admin-opt-scrap">
                <input
                  id="admin-opt-scrap"
                  name="adminOptScrap"
                  type="checkbox"
                  checked={form.optScrapDestruction}
                  onChange={(e) => update("optScrapDestruction", e.target.checked)}
                />
                <div>
                  <strong>Prototype &amp; Scrap Destruction</strong>
                  <span>Destroy failed/scrap prints, test prints, jigs, and meshes (Sec. 6).</span>
                </div>
              </label>
            </div>
          </fieldset>

          <details className="nda-disclosure" style={{ marginBottom: "18px" }}>
            <summary>
              <span>Customize standard Alberta terms or add Special Terms</span>
              <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
            </summary>
            <div className="nda-disclosure-body">
              <div className="nda-grid-2">
                <fieldset className="nda-fieldset nda-field">
                  <legend className="nda-field-legend">Sharing Window</legend>
                  <div className="nda-radio-group">
                    {(
                      [
                        ["2yr", "2 years (Default)"],
                        ["1yr", "1 year"],
                        ["3yr", "3 years"],
                      ] as const
                    ).map(([v, lbl]) => (
                      <label className="nda-radio-pill" key={v}>
                        <input
                          type="radio"
                          name="admin-sharing"
                          checked={form.sharingWindow === v}
                          onChange={() => update("sharingWindow", v)}
                        />
                        {lbl}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="nda-fieldset nda-field">
                  <legend className="nda-field-legend">Confidentiality Survival</legend>
                  <div className="nda-radio-group">
                    {(
                      [
                        ["3yr", "3 years (Default)"],
                        ["5yr", "5 years"],
                        ["perp", "In perpetuity"],
                      ] as const
                    ).map(([v, lbl]) => (
                      <label className="nda-radio-pill" key={v}>
                        <input
                          type="radio"
                          name="admin-survival"
                          checked={form.survivalPeriod === v}
                          onChange={() => update("survivalPeriod", v)}
                        />
                        {lbl}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="nda-field full">
                  <label htmlFor="admin-special-terms">
                    Special Terms / Amendments <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <textarea
                    id="admin-special-terms"
                    value={form.specialTerms}
                    placeholder="Leave blank if none, or note approved subcontractors or quote numbers."
                    onChange={(e) => update("specialTerms", e.target.value)}
                  />
                </div>
              </div>
            </div>
          </details>

          <div className="nda-sig-section-head">
            <span>Party A · Custom Build Studio Signature</span>
            <span>Pre-signed before sending</span>
          </div>

          <div className="nda-sig-party-body" style={{ marginBottom: "18px" }}>
            {profile?.sigPngBase64 && (
              <div className="nda-sig-sync-note">
                <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                  <img
                    src={`data:image/png;base64,${profile.sigPngBase64}`}
                    alt="Saved Studio signature"
                    style={{ maxHeight: "42px", background: "#fff", padding: "4px 8px", borderRadius: "4px" }}
                  />
                  <span>
                    <strong>Saved Studio signature ready</strong> ({profile.printedName})
                  </span>
                </div>
                <button
                  type="button"
                  className="nda-inline-btn"
                  onClick={() => setUseSavedSig((prev) => !prev)}
                >
                  {useSavedSig ? "Draw a fresh signature instead" : "Use saved Studio signature"}
                </button>
              </div>
            )}

            {(!useSavedSig || !profile?.sigPngBase64) && (
              <SignaturePad
                ref={sigARef}
                id="admin-party-a"
                label="Party A Signature (Custom Build Studio) *"
                hint="Sign with Apple Pencil, finger, or mouse"
                emptyStatus="Draw or type Custom Build Studio's signature above"
              />
            )}

            <div className="nda-grid-2">
              <div className="nda-field">
                <label htmlFor="admin-a-printed">
                  Studio Printed Name <span className="nda-req-mark">*</span>
                </label>
                <input
                  id="admin-a-printed"
                  type="text"
                  required
                  value={form.partyAPrintedName}
                  placeholder="e.g., Gary - Custom Build Studio"
                  onChange={(e) => update("partyAPrintedName", e.target.value)}
                />
              </div>

              <div className="nda-field">
                <label htmlFor="admin-a-title">Title</label>
                <input
                  id="admin-a-title"
                  type="text"
                  value={form.partyATitle}
                  onChange={(e) => update("partyATitle", e.target.value)}
                />
              </div>

              <div className="nda-field">
                <label htmlFor="admin-a-date">Date Signed</label>
                <input
                  id="admin-a-date"
                  type="date"
                  value={form.partyADate}
                  onChange={(e) => update("partyADate", e.target.value)}
                />
              </div>

              <div className="nda-field">
                <label htmlFor="admin-a-init">Page 1 Initials</label>
                <input
                  id="admin-a-init"
                  type="text"
                  maxLength={6}
                  value={form.initA}
                  placeholder="CBS"
                  onChange={(e) => update("initA", e.target.value)}
                />
              </div>
            </div>

            <label className="nda-flatten-toggle" htmlFor="admin-save-profile">
              <input
                id="admin-save-profile"
                type="checkbox"
                checked={saveProfile}
                onChange={(e) => setSaveProfile(e.target.checked)}
              />
              <span>
                <strong>Save my Studio signature &amp; details in the Vault</strong> for 1-click signing next time
              </span>
            </label>

            {form.partyBEmail.trim() && (
              <label className="nda-flatten-toggle" htmlFor="admin-send-email">
                <input
                  id="admin-send-email"
                  type="checkbox"
                  checked={sendInviteEmail}
                  onChange={(e) => setSendInviteEmail(e.target.checked)}
                />
                <span>
                  <strong>Email the signing link directly to {form.partyBEmail.trim()}</strong>
                  {!emailConfigured && " (active on live production Netlify site)"}
                </span>
              </label>
            )}
          </div>

          <div className="nda-export-buttons">
            <button type="submit" className="nda-primary-btn" disabled={creating}>
              {creating ? "Creating signed NDA link…" : "Create Pre-Signed NDA Link"}
            </button>
          </div>

          {createError && (
            <div className="nda-alert error" role="alert" style={{ marginTop: "14px" }}>
              {createError}
            </div>
          )}

          {createdResult && (
            <div className="nda-link-result-box" role="status" style={{ marginTop: "16px" }}>
              <strong>
                Pre-signed NDA link created!
                {createdResult.inviteEmailSent ? " Invitation email sent to the customer." : ""}
              </strong>
              <code className="nda-link-code">{createdResult.signingUrl}</code>
              <div className="nda-handoff-actions" style={{ marginTop: 0 }}>
                <button
                  type="button"
                  className="nda-primary-btn"
                  onClick={() => void copyText(createdResult.signingUrl, "created-link")}
                >
                  {copiedId === "created-link" ? "Copied Link!" : "Copy Signing Link"}
                </button>
                <button
                  type="button"
                  className="nda-secondary-btn"
                  onClick={() =>
                    void copyText(
                      buildEmailCopy(
                        createdResult.signingUrl,
                        createdResult.clientName,
                        createdResult.projectRef,
                      ),
                      "created-email",
                    )
                  }
                >
                  {copiedId === "created-email" ? "Copied Email Text!" : "Copy Ready-to-Send Email"}
                </button>
                <a
                  className="nda-secondary-btn"
                  href={createdResult.signingUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Client View ↗
                </a>
              </div>
              {createdResult.inviteEmailError && (
                <small>Email note: {createdResult.inviteEmailError}. Copy the link above to send manually.</small>
              )}
            </div>
          )}
        </form>
      </div>

      {/* SAVED NDA VAULT */}
      <div className="nda-card">
        <div className="nda-card-head">
          <h2>Saved NDA Vault ({envelopes.length})</h2>
          <span className="nda-card-hint">
            Stored in Netlify Blobs · Auto-emailed on completion
            {paperlessConfigured ? " · Paperless-ngx live sync ON" : " · Paperless-ngx ready metadata"}
          </span>
        </div>

        <div className="nda-vault-toolbar">
          <div className="nda-vault-filters" role="group" aria-label="Filter NDAs by status">
            {(
              [
                ["all", "All"],
                ["pending_client", "Waiting for Client"],
                ["executed", "Signed & Executed"],
                ["voided", "Voided"],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={filterStatus === val ? "nda-sig-tab active" : "nda-sig-tab"}
                onClick={() => setFilterStatus(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="search"
              aria-label="Search NDA Vault"
              placeholder="Search client or project…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ minHeight: "42px", padding: "6px 12px", borderRadius: "6px", border: "1px solid #c3ccd3" }}
            />
            <button type="button" className="nda-sig-action-btn" onClick={() => void loadVault()}>
              Refresh
            </button>
          </div>
        </div>

        {loadError && (
          <div className="nda-alert error" role="alert" style={{ marginBottom: "12px" }}>
            {loadError}
          </div>
        )}

        {loading ? (
          <p className="nda-card-hint">Loading NDA Vault…</p>
        ) : filteredEnvelopes.length === 0 ? (
          <p className="nda-card-hint">No NDAs match this filter yet. Create your first pre-signed link above.</p>
        ) : (
          <div className="nda-vault-list">
            {filteredEnvelopes.map((env) => (
              <article className="nda-vault-row" key={env.id}>
                <div className="nda-vault-row-top">
                  <strong>
                    {env.partyBName || env.partyBContact || "Unnamed Client"}
                    {env.projectRef ? ` · ${env.projectRef}` : ""}
                  </strong>
                  <span
                    className={
                      env.status === "executed"
                        ? "nda-presigned-badge"
                        : env.status === "pending_client"
                          ? "nda-presigned-badge is-pending"
                          : "nda-presigned-badge is-voided"
                    }
                  >
                    {env.status === "executed"
                      ? "Signed & Executed"
                      : env.status === "pending_client"
                        ? "Waiting for Client"
                        : "Voided"}
                  </span>
                </div>

                <div className="nda-vault-row-meta">
                  {env.partyBContact && <span>Contact: {env.partyBContact}</span>}
                  {env.partyBEmail && <span>{env.partyBEmail}</span>}
                  <span>Sent: {new Date(env.createdAt).toLocaleDateString("en-CA")}</span>
                  {env.executedAt && (
                    <span>Executed: {new Date(env.executedAt).toLocaleString("en-CA")}</span>
                  )}
                  {env.paperlessSynced && <span>Paperless-ngx synced</span>}
                </div>

                {env.protections.length > 0 && (
                  <div className="nda-pill-list">
                    {env.protections.map((p) => (
                      <span className="nda-tag-pill is-enabled" key={p}>
                        {p}
                      </span>
                    ))}
                  </div>
                )}

                <div className="nda-vault-row-actions">
                  {env.status === "executed" && (
                    <>
                      <a
                        className="nda-primary-btn"
                        style={{ minHeight: "40px", padding: "8px 16px", fontSize: "0.86rem" }}
                        href={`/.netlify/functions/nda?action=admin_download&id=${env.id}`}
                        download={env.filename || "Custom_Build_Studio_NDA_Executed.pdf"}
                      >
                        Download Executed PDF
                      </a>
                      <button
                        type="button"
                        className="nda-sig-action-btn"
                        onClick={() =>
                          void copyText(
                            [
                              `Document: ${env.filename || "Executed Mutual NDA"}`,
                              `Correspondent: ${env.partyBName || env.partyBContact}`,
                              `Document Type: NDA`,
                              `Date: ${(env.executedAt || env.createdAt).slice(0, 10)}`,
                              `Tags: NDA, Mutual NDA, CBS-MNDA-2027.2, Fully Executed${env.protections.length ? `, ${env.protections.join(", ")}` : ""}`,
                            ].join("\n"),
                            `paperless-${env.id}`,
                          )
                        }
                      >
                        {copiedId === `paperless-${env.id}`
                          ? "Copied Paperless Summary"
                          : "Copy Paperless-ngx Summary"}
                      </button>
                    </>
                  )}

                  {env.status === "pending_client" && env.signingUrl && (
                    <>
                      <button
                        type="button"
                        className="nda-sig-action-btn"
                        onClick={() => void copyText(env.signingUrl, `link-${env.id}`)}
                      >
                        {copiedId === `link-${env.id}` ? "Copied Link!" : "Copy Signing Link"}
                      </button>
                      <button
                        type="button"
                        className="nda-sig-action-btn"
                        onClick={() => void handleVoidOrDelete(env.id, false)}
                      >
                        Void Link
                      </button>
                    </>
                  )}

                  {env.status === "voided" && (
                    <button
                      type="button"
                      className="nda-sig-action-btn"
                      onClick={() => void handleVoidOrDelete(env.id, true)}
                    >
                      Delete Record
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* LEGACY MANUAL PDF COUNTERSIGN UTILITY */}
      <div className="nda-card">
        <details className="nda-disclosure" style={{ borderTop: "none", paddingTop: 0 }}>
          <summary>
            <span>Manual PDF Countersign (if a client emails back a signed PDF)</span>
            <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
          </summary>
          <div className="nda-disclosure-body">
            <div className="nda-upload-drop" style={{ marginBottom: "14px" }}>
              <input
                ref={csFileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="nda-file-hidden"
                onChange={(e) => void handleLegacyFile(e.target.files?.[0] || null)}
              />
              <div className="nda-upload-row">
                <button
                  type="button"
                  className="nda-secondary-btn"
                  onClick={() => csFileInputRef.current?.click()}
                >
                  {csFile ? "Choose another PDF" : "Select client's signed PDF"}
                </button>
                {csFile && (
                  <span>
                    <strong>{csFile.name}</strong> ({Math.round(csFile.size / 1024)} KB)
                  </span>
                )}
              </div>
            </div>

            {csInspection && (
              <div className="nda-inspect-panel" style={{ marginBottom: "14px" }}>
                <strong>
                  {csInspection.partyBName || "Uploaded PDF"} ·{" "}
                  {csInspection.isRecognizedCbsNda ? "Verified CBS-MNDA-2027.2" : `${csInspection.pageCount} pages`}
                </strong>
                {csInspection.specialTerms && (
                  <p style={{ margin: 0 }}>Special Terms: {csInspection.specialTerms}</p>
                )}
              </div>
            )}

            {(!useSavedSig || !profile?.sigPngBase64) && (
              <div style={{ marginBottom: "14px" }}>
                <SignaturePad
                  ref={csSigRef}
                  id="admin-legacy-cs"
                  label="Party A Signature (Studio)"
                />
              </div>
            )}

            <button
              type="button"
              className="nda-primary-btn"
              disabled={csBusy || !csFile}
              onClick={() => void handleLegacyCountersign()}
            >
              {csBusy ? "Stamping…" : "Stamp Party A Signature & Download PDF"}
            </button>

            {csError && (
              <div className="nda-alert error" role="alert" style={{ marginTop: "12px" }}>
                {csError}
              </div>
            )}
            {csSuccess && (
              <div className="nda-alert success" role="status" style={{ marginTop: "12px" }}>
                {csSuccess}
              </div>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}
