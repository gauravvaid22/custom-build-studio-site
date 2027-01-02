import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PageIntro } from "../components/Shared";
import SignaturePad, {
  type SignaturePadHandle,
  type SignatureValue,
} from "../components/SignaturePad";
import { business } from "../data/business";
import {
  base64ToUint8,
  buildNdaFilename,
  createPdfBlobUrl,
  generateSignedNdaPdf,
  NDA_BLANK_PDF_URL,
  triggerPdfDownload,
  uint8ToBase64,
  type NdaFormData,
  type NdaSigningStatus,
} from "../lib/ndaPdfFiller";
import "../nda-signer.css";

const NDA_DRAFT_KEY = "cbs-nda-draft-v1";
const QUOTE_DRAFT_KEY = "cbs-quote-draft-v1";

type TabId = "new" | "blank";

type PersistedDraft = {
  form: NdaFormData;
  sigB?: SignatureValue;
  sigA?: SignatureValue;
  showPartyASig?: boolean;
};

type StudioEnvelope = {
  id: string;
  status: "pending_client" | "executed" | "voided";
  createdAt: string;
  executedAt: string | null;
  filename: string | null;
  partyASigBase64: string;
  form: NdaFormData;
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

function loadSavedDraft(): PersistedDraft | null {
  try {
    const raw = sessionStorage.getItem(NDA_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.form) {
      return {
        form: { ...makeInitialForm(), ...parsed.form },
        sigB: parsed.sigB,
        sigA: parsed.sigA,
        showPartyASig: Boolean(parsed.showPartyASig),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function isFormDirty(form: NdaFormData, sigBHasContent: boolean): boolean {
  return Boolean(
    sigBHasContent ||
      form.partyBName.trim() ||
      form.partyBContact.trim() ||
      form.partyBEmail.trim() ||
      form.partyBPhone.trim() ||
      form.partyBAddress.trim() ||
      form.projectRef.trim() ||
      form.specialTerms.trim() ||
      form.optNoPortfolio ||
      form.optNoAi ||
      form.optNoReverseEng ||
      form.optScrapDestruction,
  );
}

function VerbatimTermsContent() {
  return (
    <div className="nda-terms-body">
      <h3>1. What Is Confidential</h3>
      <p>
        <strong>“Confidential Information”</strong> means any non-public
        information shared by either party (<strong>“Disclosing Party”</strong>)
        with the other (<strong>“Receiving Party”</strong>) for the Purpose,
        whether spoken, written, digital, visual, or physical, that is marked
        confidential or reasonably understood to be confidential. It includes:
      </p>
      <ul>
        <li>
          <strong>(a) CAD &amp; Engineering Files:</strong> native/exported CAD
          &amp; CAM files (.STEP, .STP, .IGES, .STL, .3MF, .DXF, .OBJ, .SVG,
          SolidWorks/Fusion), drawings, tolerances, BOMs, specs, test results,
          and 3D scan meshes;
        </li>
        <li>
          <strong>(b) Physical Items:</strong> prototypes, samples, OEM
          reference parts, test coupons, molds, jigs, tooling, finished parts,
          and failed or scrap prints;
        </li>
        <li>
          <strong>(c) Studio &amp; Manufacturing Know-How:</strong> slicer
          profiles, G-code, print settings, polymer/resin details,
          post-processing workflows, and DFM methods; and
        </li>
        <li>
          <strong>(d) Business Info &amp; Discussions:</strong> pricing, quoting
          formulas, cost breakdowns, unit volumes, product plans, customer info,
          and the fact that the parties are discussing the Project.
        </li>
      </ul>

      <h3>2. Use, Protection &amp; Subcontractors</h3>
      <p>
        <strong>2.1 Purpose &amp; Care.</strong> The Receiving Party will use
        Confidential Information <strong>only for the Purpose</strong> and
        protect it with at least reasonable care (and at least the care it uses
        for its own similar information), including secure digital storage and
        restricted workshop access for physical parts. Confidentiality markings
        must not be removed.
      </p>
      <p>
        <strong>2.2 Breach Notice.</strong> If Confidential Information or a
        physical prototype is lost, stolen, or improperly accessed/disclosed,
        the Receiving Party will notify the other party in writing{" "}
        <strong>within 72 hours of discovery</strong> and help contain it.
      </p>
      <p>
        <strong>2.3 Team &amp; Subcontractors.</strong> Confidential Information
        may be shared only with employees, advisors, or contractors who strictly
        need it for the Purpose and are bound by confidentiality duties at least
        as protective as this Agreement. Outside machine shops or finishers
        require <strong>prior written approval</strong> (unless listed in
        Special Terms). Each party stays responsible for its team and
        subcontractors.
      </p>

      <h3>3. What Is Not Confidential</h3>
      <p>
        Confidential Information does not include information the Receiving
        Party can show with written records: (a) is or becomes public without
        breaching this Agreement; (b) was already lawfully owned without
        restriction; (c) was lawfully received from a third party without
        restriction; or (d) was independently developed without using or
        referencing the Disclosing Party’s Confidential Information. A specific
        combination of features or tolerances is not excluded just because
        individual pieces are public.
      </p>

      <h3>4. Reverse Engineering, AI &amp; Export Control</h3>
      <p>
        <strong>
          4.1 No Reverse Engineering or Unauthorized Production (if checked on
          Page 1).
        </strong>{" "}
        Unless expressly part of the Purpose (such as a paid
        3D-scanning/reconstruction job for Client’s own part), the Receiving
        Party will <strong>not</strong>: (a) reverse engineer, disassemble,
        decompile, 3D/CT-scan, or chemically analyze any prototype, sample, or
        file; or (b) copy, tool up for, or manufacture any part for itself or a
        third party outside an approved quote or purchase order.
      </p>
      <p>
        <strong>4.2 No Public AI / ML Training (if checked on Page 1).</strong>{" "}
        Neither party will upload the other’s CAD files, drawings, scan meshes,
        prototype photos, or specs into public or third-party AI/ML tools that
        retain inputs for training or human review. Encrypted local or
        enterprise tools with{" "}
        <strong>zero data retention and zero training</strong> used strictly for
        the Purpose are allowed.
      </p>
      <p>
        <strong>4.3 Export Control.</strong> Both parties will follow applicable
        Canadian and U.S. export-control laws when transferring files or parts
        across borders; notify the other party in writing before sending any
        defense, aerospace, or controlled-goods data.
      </p>

      <h3>5. Legally Required Disclosures</h3>
      <p>
        If legally required (e.g., subpoena or court order) to disclose
        Confidential Information, the Receiving Party will give prompt advance
        notice (where legally allowed), cooperate at the Disclosing Party’s
        expense, and share only the <strong>minimum required</strong>. Nothing
        in this Agreement stops either party from reporting suspected unlawful
        conduct to a regulator or law enforcement, seeking legal advice, or
        making any disclosure protected by applicable law.
      </p>

      <h3>6. Return or Destruction (Including Scrap Parts)</h3>
      <p>
        (Applies if checked on Page 1; otherwise standard return/deletion of
        digital Confidential Information still applies on written request.) When
        the Purpose ends or upon written request, the Receiving Party will stop
        using Confidential Information and,{" "}
        <strong>within 10 business days</strong>, return (at Disclosing Party’s
        reasonable shipping cost) or permanently destroy: (a) all digital files,
        slicer projects, and scan meshes; and (b) all physical prototypes,
        samples, test coupons, jigs, molds, and{" "}
        <strong>failed or scrap prints</strong> (plastic/resin scrap must be
        rendered physically unidentifiable before disposal). Written
        confirmation by email is provided on request. Routine, encrypted digital
        backups kept automatically (or records required by law) are exempt until
        overwritten, but{" "}
        <strong>physical samples and scrap may never be kept</strong> under this
        exception.
      </p>

      <h3>7. IP Ownership &amp; Moral Rights</h3>
      <p>
        Each party keeps ownership of its own pre-existing IP and know-how (for
        Client: product concepts, brands, patents, and Client-supplied CAD; for
        Custom Build Studio: general printing processes, slicer profiles,
        templates, and DFM methods). This Agreement grants{" "}
        <strong>no license</strong> except to use Confidential Information for
        the Purpose. It does <strong>not</strong> transfer ownership of newly
        created CAD models or designs. Under Canada’s <em>Copyright Act</em>,
        R.S.C. 1985, c. C-42, copyright assignment and written moral rights
        waivers (s. 13(4), s. 14.1) are handled in a separate signed quote
        acceptance or Statement of Work.
      </p>

      <h3>8. No Portfolio, Photos, or Publicity (if checked on Page 1)</h3>
      <p>
        Without prior written permission (email suffices),{" "}
        <strong>neither party may</strong> photograph, film, post, or reference
        the other party’s prototypes, parts, CAD files, name, or logo on any
        website (including custombuildstudio.ca), social media, portfolio, ad, or
        trade show. Private quality-control and inspection photos sent solely
        between the parties are permitted and stay confidential.
      </p>

      <h3>9. No Residuals, “AS IS” &amp; No Obligation</h3>
      <p>
        This Agreement grants <strong>no “residuals” right</strong> (no reusing
        remembered ideas, dimensions, or designs outside the Purpose). All
        information is shared <strong>“AS IS”</strong> without warranties under
        this Agreement. Neither party is obligated to place an order or enter
        into another agreement.
      </p>

      <h3>10. Term, Remedies &amp; General Provisions</h3>
      <p>
        <strong>10.1 Term &amp; Survival.</strong> Disclosures are covered
        during the <strong>Sharing Window</strong> on Page 1 (default:{" "}
        <strong>2 years</strong>; either party may end it early on 30 days’
        written notice). Confidentiality obligations last for the{" "}
        <strong>Survival Period</strong> on Page 1 (default:{" "}
        <strong>3 years</strong> from last disclosure), except{" "}
        <strong>
          trade secrets stay protected for as long as they legally remain trade
          secrets
        </strong>
        .
      </p>
      <p>
        <strong>10.2 Remedies.</strong> Unauthorized disclosure, reverse
        engineering, or public release may cause serious irreparable harm.
        Either party may <strong>seek</strong> urgent injunctive or equitable
        relief, in addition to other legal remedies, in{" "}
        <strong>any court of competent jurisdiction</strong> (including outside
        Alberta, subject to applicable court proof standards).
      </p>
      <p>
        <strong>10.3 Governing Law &amp; Venue.</strong> This Agreement is
        governed by the laws of the <strong>Province of Alberta</strong> and
        applicable federal laws of Canada, with exclusive jurisdiction in the{" "}
        <strong>Court of King’s Bench of Alberta (Edmonton)</strong> (except
        urgent relief under Section 10.2). The <strong>UN CISG</strong> and
        Alberta’s <em>International Conventions Implementation Act</em>, R.S.A.
        2000, c. I-6, are <strong>expressly excluded</strong>. Nothing here
        reduces limitation periods contrary to Alberta’s{" "}
        <em>Limitations Act</em>, R.S.A. 2000, c. L-12.
      </p>
      <p>
        <strong>10.4 Electronic Signatures &amp; General.</strong> Parties are
        independent contractors. Assignment requires written consent, except in
        a merger or sale of substantially all assets. Legal notices go in
        writing by email or courier to the Cover Sheet contacts. Under Alberta’s{" "}
        <em>Electronic Transactions Act</em>, S.A. 2001, c. E-5.5, both parties
        consent to <strong>electronic signatures and counterparts</strong> (PDF
        or e-sign platform). This is the entire confidentiality agreement for
        the Purpose; changes must be signed in writing; unenforceable parts are
        severed while the rest remains valid.
      </p>
    </div>
  );
}

const TAB_ORDER: TabId[] = ["new", "blank"];

export default function NdaSigner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Deterministic initial state matching SSR output; browser storage & URL params hydrate in useEffect
  const hydratedRef = useRef(false);
  const [inviteParams, setInviteParams] = useState<{ id: string; t: string } | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [envelope, setEnvelope] = useState<StudioEnvelope | null>(null);
  const [inviteCompletion, setInviteCompletion] = useState<{
    filename: string;
    studioEmailSent: boolean;
    clientEmailSent: boolean;
    paperlessSynced: boolean;
  } | null>(null);

  const [tab, setTab] = useState<TabId>("new");
  const [form, setForm] = useState<NdaFormData>(() => makeInitialForm());
  const [restoredDraft, setRestoredDraft] = useState<boolean>(false);
  const [hasDownloadedCurrent, setHasDownloadedCurrent] = useState(false);

  const [flattenNew, setFlattenNew] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successFile, setSuccessFile] = useState("");
  const [lastStatus, setLastStatus] = useState<NdaSigningStatus>("PartyB_Signed");
  const [copiedNotice, setCopiedNotice] = useState("");
  const [editRepOverrides, setEditRepOverrides] = useState(false);
  const [showPartyASig, setShowPartyASig] = useState<boolean>(false);

  // Preview modal state
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [previewTitle, setPreviewTitle] = useState<string>("");
  const [lastPdfBytes, setLastPdfBytes] = useState<Uint8Array | null>(null);

  // Signature values mirrored in state for sessionStorage autosave
  const [sigBVal, setSigBVal] = useState<SignatureValue>({
    mode: "draw",
    strokes: [],
    typed: "",
  });
  const [sigAVal, setSigAVal] = useState<SignatureValue>({
    mode: "draw",
    strokes: [],
    typed: "",
  });

  // Track manual overrides for mirrored Page 3 Party B fields
  const manualBEntity = useRef(false);
  const manualBPrinted = useRef(false);
  const manualBEmail = useRef(false);
  const manualBPhone = useRef(false);

  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    new: null,
    blank: null,
  });
  const sigARef = useRef<SignaturePadHandle | null>(null);
  const sigBRef = useRef<SignaturePadHandle | null>(null);

  const sigBHasContent =
    sigBVal.mode === "draw" ? sigBVal.strokes.length > 0 : Boolean(sigBVal.typed.trim());
  const dirty = isFormDirty(form, sigBHasContent);

  // Hydrate Studio Invite (?id=&t=) OR public URL ?mode= & sessionStorage draft after mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id") || "";
    const t = params.get("t") || "";

    if (id && t) {
      setInviteParams({ id, t });
      setInviteLoading(true);
      setInviteError("");
      fetch(
        `/.netlify/functions/nda?action=envelope&id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}`,
        { cache: "no-store" },
      )
        .then(async (res) => {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error || "This NDA signing link is invalid or unavailable.");
          }
          const env = data as StudioEnvelope;
          setEnvelope(env);
          setForm({
            ...makeInitialForm(),
            ...env.form,
            partyBDate: env.form.partyBDate || todayIsoEdmonton(),
            partyBPrintedName: env.form.partyBPrintedName || env.form.partyBContact || "",
            partyBLegalEntity: env.form.partyBLegalEntity || env.form.partyBName || "",
          });
        })
        .catch((err) => {
          setInviteError(
            err instanceof Error
              ? err.message
              : "Could not open this NDA signing link.",
          );
        })
        .finally(() => {
          setInviteLoading(false);
          hydratedRef.current = true;
        });
      return;
    }

    const modeParam = params.get("mode");
    if (modeParam === "blank") {
      setTab("blank");
    } else if (modeParam === "countersign") {
      navigate("/shop/admin?tab=nda", { replace: true });
      return;
    }

    const saved = loadSavedDraft();
    if (saved) {
      setForm(saved.form);
      if (saved.showPartyASig) setShowPartyASig(true);
      if (saved.sigB) {
        setSigBVal(saved.sigB);
        sigBRef.current?.setValue(saved.sigB);
      }
      if (saved.sigA) {
        setSigAVal(saved.sigA);
        sigARef.current?.setValue(saved.sigA);
      }
      const hadSigB = Boolean(
        saved.sigB?.strokes?.length || saved.sigB?.typed?.trim(),
      );
      if (isFormDirty(saved.form, hadSigB)) {
        setRestoredDraft(true);
      }
    }

    hydratedRef.current = true;
  }, [navigate]);

  // Persist public Tab 1 draft to sessionStorage (skip when inside Studio Invite mode)
  useEffect(() => {
    if (!hydratedRef.current || inviteParams) return;
    try {
      if (dirty || sigAVal.strokes.length > 0 || sigAVal.typed.trim()) {
        const payload: PersistedDraft = {
          form,
          sigB: sigBVal,
          sigA: sigAVal,
          showPartyASig,
        };
        sessionStorage.setItem(NDA_DRAFT_KEY, JSON.stringify(payload));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [form, sigBVal, sigAVal, showPartyASig, dirty, inviteParams]);

  // Warn before accidental navigation/reload when dirty and not yet downloaded
  useEffect(() => {
    if (!dirty || hasDownloadedCurrent || envelope?.status === "executed") return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, hasDownloadedCurrent, envelope?.status]);

  // Redraw signature canvases when switching tabs or opening disclosures
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      sigBRef.current?.redraw();
      sigARef.current?.redraw();
    });
    return () => cancelAnimationFrame(raf);
  }, [tab, showPartyASig, envelope?.status]);

  const closePreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev.startsWith("blob:")) URL.revokeObjectURL(prev);
      return "";
    });
    setPreviewTitle("");
  }, []);

  useEffect(() => {
    if (!previewUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreview();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewUrl, closePreview]);

  useEffect(() => {
    return () => {
      if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openPreviewFromBytes = (bytes: Uint8Array, title: string) => {
    if (previewUrl.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(createPdfBlobUrl(bytes));
    setPreviewTitle(title);
  };

  const switchTab = (next: TabId) => {
    setTab(next);
    const nextParams = new URLSearchParams(searchParams);
    if (next === "new") nextParams.delete("mode");
    else nextParams.set("mode", next);
    setSearchParams(nextParams, { replace: true });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, current: TabId) => {
    const idx = TAB_ORDER.indexOf(current);
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TAB_ORDER.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const targetTab = TAB_ORDER[nextIdx];
      switchTab(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  const update = <K extends keyof NdaFormData>(key: K, value: NdaFormData[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "partyBName" && !manualBEntity.current) {
        next.partyBLegalEntity = String(value);
      }
      if (key === "partyBContact" && !manualBPrinted.current) {
        next.partyBPrintedName = String(value);
      }
      if (key === "partyBEmail") {
        if (!manualBEmail.current) next.partyBEmail = String(value);
        next.partyBEmailPhone = [String(value).trim(), prev.partyBPhone.trim()]
          .filter(Boolean)
          .join(" · ");
      }
      if (key === "partyBPhone") {
        if (!manualBPhone.current) next.partyBPhone = String(value);
        next.partyBEmailPhone = [prev.partyBEmail.trim(), String(value).trim()]
          .filter(Boolean)
          .join(" · ");
      }
      return next;
    });
    setHasDownloadedCurrent(false);
    setError("");
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const clearDraft = () => {
    const fresh = makeInitialForm();
    setForm(fresh);
    manualBEntity.current = false;
    manualBPrinted.current = false;
    manualBEmail.current = false;
    manualBPhone.current = false;
    sigBRef.current?.clear();
    sigARef.current?.clear();
    setSigBVal({ mode: "draw", strokes: [], typed: "" });
    setSigAVal({ mode: "draw", strokes: [], typed: "" });
    setShowPartyASig(false);
    setRestoredDraft(false);
    setHasDownloadedCurrent(false);
    setFieldErrors({});
    setError("");
    setSuccessFile("");
    setLastPdfBytes(null);
    try {
      sessionStorage.removeItem(NDA_DRAFT_KEY);
    } catch {
      // Ignore
    }
  };

  function validatePartyB(hasPartyBSig: boolean, allowUnsignedDraft: boolean): boolean {
    const nextErrors: Record<string, string> = {};
    if (!form.partyBName.trim()) {
      nextErrors.partyBName = "Enter your legal or business name (Party B).";
    }
    if (!form.partyBContact.trim()) {
      nextErrors.partyBContact = "Enter the primary contact or signer's full name.";
    }
    const trimmedEmail = form.partyBEmail.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.partyBEmail = "Enter a valid notice email address (for example, name@company.com).";
    }
    if (!allowUnsignedDraft && !hasPartyBSig) {
      nextErrors.partyBSig = "Draw or type Party B's signature before finalizing the NDA.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError("Complete the highlighted fields above before generating your NDA PDF.");
      const firstKey = Object.keys(nextErrors)[0];
      const fieldIdMap: Record<string, string> = {
        partyBName: "nda-party-b-name",
        partyBContact: "nda-party-b-contact",
        partyBEmail: "nda-party-b-email",
        partyBSig: sigBVal.mode === "type" ? "sig-type-party-b" : "sig-canvas-party-b",
      };
      const el = document.getElementById(fieldIdMap[firstKey] || "");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return false;
    }
    setFieldErrors({});
    return true;
  }

  // STUDIO-FIRST CLIENT COMPLETION: merges Studio's pre-signed Party A PNG + Client's Party B PNG,
  // uploads & locks Executed PDF on server, and downloads immediately on client's device!
  async function handleCompleteStudioInvite(previewOnly = false) {
    if (!envelope || !inviteParams) return;
    setError("");

    const sigBPng = (await sigBRef.current?.exportPngBytes()) ?? null;
    if (!previewOnly && !validatePartyB(Boolean(sigBPng), false)) {
      return;
    }

    setBusy(true);
    try {
      const today = todayIsoEdmonton();
      const partyASigPng = envelope.partyASigBase64
        ? base64ToUint8(envelope.partyASigBase64)
        : null;

      const finalForm: NdaFormData = {
        ...envelope.form,
        partyBName: form.partyBName.trim(),
        partyBEntityType: form.partyBEntityType.trim(),
        partyBAddress: form.partyBAddress.trim(),
        partyBContact: form.partyBContact.trim(),
        partyBEmail: form.partyBEmail.trim(),
        partyBPhone: form.partyBPhone.trim(),
        partyBEmailPhone: [form.partyBEmail.trim(), form.partyBPhone.trim()]
          .filter(Boolean)
          .join(" · "),
        partyBWebsite: form.partyBWebsite.trim(),
        partyBPrintedName: form.partyBPrintedName.trim() || form.partyBContact.trim(),
        partyBTitle: form.partyBTitle.trim(),
        partyBLegalEntity: form.partyBLegalEntity.trim() || form.partyBName.trim(),
        partyBDate: form.partyBDate || today,
        initB: form.initB.trim(),
      };

      const bytes = await generateSignedNdaPdf(finalForm, partyASigPng, sigBPng, {
        flatten: true,
        statusLabel: "Fully Executed",
      });
      const filename = buildNdaFilename({
        dateIso: finalForm.partyBDate || today,
        clientLabel: finalForm.partyBName || finalForm.projectRef || "Client",
        status: "Fully_Executed",
      });

      setLastPdfBytes(bytes);

      if (previewOnly) {
        openPreviewFromBytes(bytes, `Preview: ${filename}`);
        return;
      }

      const res = await fetch(
        `/.netlify/functions/nda?action=complete&id=${encodeURIComponent(inviteParams.id)}&t=${encodeURIComponent(inviteParams.t)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pdfBase64: uint8ToBase64(bytes),
            filename,
            partyB: {
              partyBName: finalForm.partyBName,
              partyBEntityType: finalForm.partyBEntityType,
              partyBAddress: finalForm.partyBAddress,
              partyBContact: finalForm.partyBContact,
              partyBEmail: finalForm.partyBEmail,
              partyBPhone: finalForm.partyBPhone,
              partyBWebsite: finalForm.partyBWebsite,
              partyBPrintedName: finalForm.partyBPrintedName,
              partyBTitle: finalForm.partyBTitle,
              partyBLegalEntity: finalForm.partyBLegalEntity,
              partyBDate: finalForm.partyBDate,
              initB: finalForm.initB,
            },
          }),
        },
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || "Could not save the executed NDA to the server. Please try again.",
        );
      }

      triggerPdfDownload(bytes, filename);
      setHasDownloadedCurrent(true);
      setSuccessFile(filename);
      setInviteCompletion({
        filename,
        studioEmailSent: Boolean(data.studioEmailSent),
        clientEmailSent: Boolean(data.clientEmailSent),
        paperlessSynced: Boolean(data.paperlessSynced),
      });
      setEnvelope((prev) =>
        prev
          ? {
              ...prev,
              status: "executed",
              executedAt: data.executedAt || new Date().toISOString(),
              filename,
              form: finalForm,
            }
          : prev,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not complete the NDA. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  // PUBLIC SELF-SERVICE PDF BUILD (no server storage)
  async function buildPublicPdf(
    options: { allowUnsignedDraft?: boolean; previewOnly?: boolean } = {},
  ) {
    setError("");
    if (!options.previewOnly) setSuccessFile("");

    const [sigAPng, sigBPng] = await Promise.all([
      showPartyASig
        ? (sigARef.current?.exportPngBytes() ?? Promise.resolve(null))
        : Promise.resolve(null),
      sigBRef.current?.exportPngBytes() ?? Promise.resolve(null),
    ]);

    if (!options.previewOnly && !validatePartyB(Boolean(sigBPng), Boolean(options.allowUnsignedDraft))) {
      return;
    }

    setBusy(true);
    try {
      const today = todayIsoEdmonton();
      const nextData: NdaFormData = {
        ...form,
        partyBEmailPhone: [form.partyBEmail.trim(), form.partyBPhone.trim()]
          .filter(Boolean)
          .join(" · "),
        partyBPrintedName: form.partyBPrintedName.trim() || form.partyBContact.trim(),
        partyBLegalEntity: form.partyBLegalEntity.trim() || form.partyBName.trim(),
        partyADate: form.partyADate || (sigAPng ? today : form.partyADate),
        partyBDate: form.partyBDate || (sigBPng ? today : form.partyBDate),
      };

      const status: NdaSigningStatus =
        sigAPng && sigBPng
          ? "Fully_Executed"
          : sigBPng
            ? "PartyB_Signed"
            : "Draft";
      const statusLabel =
        status === "Fully_Executed"
          ? "Fully Executed"
          : status === "PartyB_Signed"
            ? "Party B Signed"
            : "Draft";

      const bytes = await generateSignedNdaPdf(nextData, sigAPng, sigBPng, {
        flatten: flattenNew,
        statusLabel,
      });
      const filename = buildNdaFilename({
        dateIso: nextData.partyBDate || today,
        clientLabel: form.partyBName || form.projectRef || "Client",
        status,
      });

      setLastPdfBytes(bytes);
      setLastStatus(status);

      if (options.previewOnly) {
        openPreviewFromBytes(bytes, `Preview: ${filename}`);
      } else {
        triggerPdfDownload(bytes, filename);
        setSuccessFile(filename);
        setHasDownloadedCurrent(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not build the NDA PDF. Please try again or download the blank PDF.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleContinueToQuote() {
    try {
      const existingRaw = sessionStorage.getItem(QUOTE_DRAFT_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      const activeFile = inviteCompletion?.filename || envelope?.filename || successFile || "CBS-MNDA-2027.2";
      const ndaSummaryLine = form.projectRef.trim()
        ? `Project reference: ${form.projectRef.trim()}. Mutual NDA (${activeFile}) signed.`
        : `Mutual NDA (${activeFile}) signed.`;
      const nextQuoteDraft = {
        ...existing,
        name: form.partyBContact.trim() || form.partyBPrintedName.trim() || existing.name || "",
        company: form.partyBName.trim() || existing.company || "",
        email: form.partyBEmail.trim() || existing.email || "",
        phone: form.partyBPhone.trim() || existing.phone || "",
        ndaRequested: true,
        message: existing.message ? existing.message : ndaSummaryLine,
      };
      sessionStorage.setItem(QUOTE_DRAFT_KEY, JSON.stringify(nextQuoteDraft));
    } catch {
      // Proceed even if storage unavailable
    }
    navigate("/contact?from=nda");
  }

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(business.email);
      setCopiedNotice("Copied studio email");
      window.setTimeout(() => setCopiedNotice(""), 2500);
    } catch {
      setCopiedNotice(business.email);
    }
  }

  const mailtoSubject = encodeURIComponent(
    `Signed Mutual NDA: ${form.projectRef || form.partyBName || "Confidential Project"}`,
  );
  const mailtoBody = encodeURIComponent(
    `Hi Custom Build Studio,\n\nAttached is our signed Mutual NDA (CBS-MNDA-2027.2).\n\nClient / Project: ${form.partyBName || ""}${form.projectRef ? ` (${form.projectRef})` : ""}\n`,
  );

  const sharingSummary =
    form.sharingWindow === "1yr"
      ? "1-year sharing window"
      : form.sharingWindow === "3yr"
        ? "3-year sharing window"
        : "2-year sharing window";
  const survivalSummary =
    form.survivalPeriod === "5yr"
      ? "5-year survival"
      : form.survivalPeriod === "perp"
        ? "perpetual survival"
        : "3-year survival";
  const effectiveSummary =
    form.effectiveDateMode === "specific"
      ? `effective ${form.effectiveDateSpecific}`
      : "effective on last signature";

  // =========================================================================
  // VIEW A: STUDIO-FIRST PRE-SIGNED CLIENT INVITE (?id=<uuid>&t=<token>)
  // =========================================================================
  if (inviteParams) {
    const activeProtections = [
      form.optNoPortfolio ? "No Portfolio or Social Media (Sec. 8)" : "",
      form.optNoAi ? "No Public AI / ML Training (Sec. 4.2)" : "",
      form.optNoReverseEng ? "No Reverse Engineering (Sec. 4.1)" : "",
      form.optScrapDestruction ? "Prototype & Scrap Destruction (Sec. 6)" : "",
    ].filter(Boolean);

    const downloadEndpoint = `/.netlify/functions/nda?action=download&id=${encodeURIComponent(inviteParams.id)}&t=${encodeURIComponent(inviteParams.t)}`;

    return (
      <>
        <PageIntro
          eyebrow="MUTUAL NDA · CBS-MNDA-2027.2 · PRE-SIGNED BY CUSTOM BUILD STUDIO"
          title={
            envelope?.status === "executed"
              ? "Mutual NDA Executed"
              : "Review & sign your Mutual NDA"
          }
          description={
            envelope?.status === "executed"
              ? "Both Custom Build Studio and Party B have signed this agreement. Download your executed 3-page PDF anytime below."
              : "Custom Build Studio has already signed Party A below. Confirm your details and add your signature to finalize, download, and save your copy."
          }
        />

        <section className="section nda-section">
          <div className="container nda-wrap">
            {inviteLoading && (
              <div className="nda-card" role="status">
                <p style={{ margin: 0 }}>Loading your pre-signed Mutual NDA…</p>
              </div>
            )}

            {!inviteLoading && inviteError && (
              <div className="nda-card">
                <div className="nda-alert error" role="alert">
                  <strong>Unable to open NDA link:</strong> {inviteError}
                </div>
                <div className="nda-handoff-actions">
                  <a href="/nda" className="nda-primary-btn">
                    Open Self-Service Mutual NDA
                  </a>
                  <a href={`mailto:${business.email}`} className="nda-secondary-btn">
                    Email {business.email}
                  </a>
                </div>
              </div>
            )}

            {!inviteLoading && envelope && envelope.status === "executed" && (
              <div className="nda-card">
                <div className="nda-presigned-head">
                  <div>
                    <h2 style={{ margin: 0 }}>Both Parties Have Signed</h2>
                    <span className="nda-card-hint">
                      Executed{" "}
                      {envelope.executedAt
                        ? new Date(envelope.executedAt).toLocaleString("en-CA")
                        : "today"}{" "}
                      · Locked 3-page PDF (CBS-MNDA-2027.2)
                    </span>
                  </div>
                  <span className="nda-presigned-badge">Fully Executed</span>
                </div>

                <div className="nda-party-a-strip" style={{ marginTop: "16px" }}>
                  <div>
                    <small>Party A (Studio)</small>
                    <span>
                      {envelope.form.partyAPrintedName || "Custom Build Studio"}
                    </span>
                  </div>
                  <div>
                    <small>Party B (Client)</small>
                    <span>
                      {envelope.form.partyBName || envelope.form.partyBContact}
                    </span>
                  </div>
                  <div>
                    <small>Document File</small>
                    <span>{envelope.filename || "Executed Mutual NDA PDF"}</span>
                  </div>
                </div>

                {inviteCompletion && (
                  <div className="nda-alert success" role="status" style={{ marginBottom: "16px" }}>
                    <strong>Saved &amp; downloaded {inviteCompletion.filename}.</strong>{" "}
                    A locked copy has been saved to Custom Build Studio’s NDA
                    Vault
                    {inviteCompletion.clientEmailSent
                      ? " and emailed to both parties."
                      : "."}
                  </div>
                )}

                <div className="nda-export-buttons">
                  <a
                    className="nda-primary-btn"
                    href={downloadEndpoint}
                    download={envelope.filename || "Custom_Build_Studio_NDA_Fully_Executed.pdf"}
                  >
                    Download Executed 3-Page PDF
                  </a>
                  <button
                    type="button"
                    className="nda-secondary-btn"
                    onClick={handleContinueToQuote}
                  >
                    Continue to Quote Form &amp; Upload CAD Files →
                  </button>
                  {lastPdfBytes && (
                    <button
                      type="button"
                      className="nda-inline-btn"
                      onClick={() =>
                        openPreviewFromBytes(
                          lastPdfBytes,
                          `Executed PDF: ${envelope.filename || "Mutual NDA"}`,
                        )
                      }
                    >
                      Preview 3-Page PDF
                    </button>
                  )}
                </div>
              </div>
            )}

            {!inviteLoading && envelope && envelope.status === "pending_client" && (
              <>
                <div className="nda-presigned-banner">
                  <div className="nda-presigned-head">
                    <div>
                      <strong style={{ fontSize: "1.02rem" }}>
                        Prepared &amp; Signed by Custom Build Studio (Party A)
                      </strong>
                      <div className="nda-card-hint">
                        {envelope.form.projectRef
                          ? `Project: ${envelope.form.projectRef} · `
                          : ""}
                        {effectiveSummary} · {sharingSummary} · {survivalSummary} · Alberta Law
                      </div>
                    </div>
                    <span className="nda-presigned-badge">Party A Signed</span>
                  </div>

                  <div className="nda-presigned-body">
                    <div>
                      <div className="nda-pill-list" style={{ marginBottom: "8px" }}>
                        {activeProtections.length > 0 ? (
                          activeProtections.map((lbl) => (
                            <span className="nda-tag-pill is-enabled" key={lbl}>
                              Active: {lbl}
                            </span>
                          ))
                        ) : (
                          <span className="nda-tag-pill">
                            Standard Mutual NDA Terms Active
                          </span>
                        )}
                      </div>
                      {envelope.form.specialTerms && (
                        <div className="nda-alert warning" style={{ marginTop: "8px" }}>
                          <strong>Special Terms:</strong> {envelope.form.specialTerms}
                        </div>
                      )}
                    </div>

                    <div className="nda-sig-preview-box">
                      {envelope.partyASigBase64 && (
                        <img
                          src={`data:image/png;base64,${envelope.partyASigBase64}`}
                          alt="Custom Build Studio Party A signature"
                        />
                      )}
                      <small>
                        <strong>{envelope.form.partyAPrintedName}</strong> ·{" "}
                        {envelope.form.partyATitle} · Signed{" "}
                        {envelope.form.partyADate || todayIsoEdmonton()}
                      </small>
                    </div>
                  </div>
                </div>

                {/* Step 01: Confirm Party B details */}
                <div className="nda-card">
                  <div className="nda-card-head">
                    <h2>
                      <span className="nda-step-num">01</span> Your Details (Party B)
                    </h2>
                    <span className="nda-card-hint">
                      Confirm or complete your information below. Fields marked * are required.
                    </span>
                  </div>

                  <div className="nda-grid-2">
                    <div className="nda-field">
                      <label htmlFor="nda-party-b-name">
                        Legal or Business Name
                        <span className="nda-req-mark" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="nda-party-b-name"
                        name="partyBName"
                        type="text"
                        required
                        autoComplete="organization"
                        value={form.partyBName}
                        aria-invalid={Boolean(fieldErrors.partyBName)}
                        aria-describedby={
                          fieldErrors.partyBName ? "nda-party-b-name-err" : undefined
                        }
                        placeholder="e.g., Northstar Robotics Inc. or Your Full Name"
                        onChange={(e) => update("partyBName", e.target.value)}
                      />
                      {fieldErrors.partyBName && (
                        <span id="nda-party-b-name-err" className="nda-field-error" role="alert">
                          {fieldErrors.partyBName}
                        </span>
                      )}
                    </div>

                    <div className="nda-field">
                      <label htmlFor="nda-party-b-contact">
                        Primary Contact / Signer Name
                        <span className="nda-req-mark" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="nda-party-b-contact"
                        name="partyBContact"
                        type="text"
                        required
                        autoComplete="name"
                        value={form.partyBContact}
                        aria-invalid={Boolean(fieldErrors.partyBContact)}
                        aria-describedby={
                          fieldErrors.partyBContact ? "nda-party-b-contact-err" : undefined
                        }
                        placeholder="Full name"
                        onChange={(e) => update("partyBContact", e.target.value)}
                      />
                      {fieldErrors.partyBContact && (
                        <span id="nda-party-b-contact-err" className="nda-field-error" role="alert">
                          {fieldErrors.partyBContact}
                        </span>
                      )}
                    </div>

                    <div className="nda-field">
                      <label htmlFor="nda-party-b-email">
                        Notice Email
                        <span className="nda-req-mark" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="nda-party-b-email"
                        name="partyBEmail"
                        type="email"
                        required
                        autoComplete="email"
                        value={form.partyBEmail}
                        aria-invalid={Boolean(fieldErrors.partyBEmail)}
                        aria-describedby={
                          fieldErrors.partyBEmail ? "nda-party-b-email-err" : undefined
                        }
                        placeholder="name@company.com"
                        onChange={(e) => update("partyBEmail", e.target.value)}
                      />
                      {fieldErrors.partyBEmail && (
                        <span id="nda-party-b-email-err" className="nda-field-error" role="alert">
                          {fieldErrors.partyBEmail}
                        </span>
                      )}
                    </div>

                    <div className="nda-field">
                      <label htmlFor="nda-party-b-phone">
                        Telephone <span className="nda-opt-tag">(optional)</span>
                      </label>
                      <input
                        id="nda-party-b-phone"
                        name="partyBPhone"
                        type="tel"
                        autoComplete="tel"
                        value={form.partyBPhone}
                        placeholder="780-555-0100"
                        onChange={(e) => update("partyBPhone", e.target.value)}
                      />
                    </div>

                    <div className="nda-field full">
                      <label htmlFor="nda-party-b-address">
                        Mailing Address <span className="nda-opt-tag">(optional)</span>
                      </label>
                      <input
                        id="nda-party-b-address"
                        name="partyBAddress"
                        type="text"
                        autoComplete="street-address"
                        value={form.partyBAddress}
                        placeholder="Street, City, Province/State, Postal/ZIP, Country"
                        onChange={(e) => update("partyBAddress", e.target.value)}
                      />
                    </div>

                    <div className="nda-field">
                      <label htmlFor="nda-party-b-type">
                        Entity Type / Jurisdiction{" "}
                        <span className="nda-opt-tag">(optional)</span>
                      </label>
                      <input
                        id="nda-party-b-type"
                        name="partyBEntityType"
                        type="text"
                        value={form.partyBEntityType}
                        placeholder="e.g., Alberta Corporation or Individual"
                        onChange={(e) => update("partyBEntityType", e.target.value)}
                      />
                    </div>

                    <div className="nda-field">
                      <label htmlFor="sig-b-title">
                        Signer Title <span className="nda-opt-tag">(optional)</span>
                      </label>
                      <input
                        id="sig-b-title"
                        name="partyBTitle"
                        type="text"
                        autoComplete="organization-title"
                        value={form.partyBTitle}
                        placeholder="e.g., Founder or Lead Engineer"
                        onChange={(e) => update("partyBTitle", e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Step 02: Verbatim Standard Terms */}
                <div className="nda-card">
                  <div className="nda-card-head">
                    <h2>
                      <span className="nda-step-num">02</span> Review Full Standard Terms (Sections 1 to 10)
                    </h2>
                    <span className="nda-card-hint">
                      Verbatim contract text included identically in CBS-MNDA-2027.2
                    </span>
                  </div>

                  <details className="nda-disclosure" style={{ borderTop: "none", paddingTop: 0 }}>
                    <summary>
                      <span>Read full verbatim Standard Terms (Sections 1 to 10 · CBS-MNDA-2027.2)</span>
                      <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
                    </summary>
                    <div className="nda-disclosure-body">
                      <VerbatimTermsContent />
                    </div>
                  </details>
                </div>

                {/* Step 03: Party B Signature */}
                <div className="nda-card">
                  <div className="nda-card-head">
                    <h2>
                      <span className="nda-step-num">03</span> Sign &amp; Finalize Agreement
                    </h2>
                    <span className="nda-card-hint">
                      Sign below with Apple Pencil, finger, mouse, or typed cursive
                    </span>
                  </div>

                  <div className="nda-sig-party-body">
                    <SignaturePad
                      ref={sigBRef}
                      id="party-b"
                      label="Party B Signature *"
                      hint="Sign here with Apple Pencil, finger, or mouse"
                      emptyStatus="Sign above as Party B (Client) to execute this Mutual NDA"
                      invalid={Boolean(fieldErrors.partyBSig)}
                      errorText={fieldErrors.partyBSig}
                      onValueChange={(val) => {
                        setSigBVal(val);
                        setFieldErrors((prev) => {
                          if (!prev.partyBSig) return prev;
                          const next = { ...prev };
                          delete next.partyBSig;
                          return next;
                        });
                      }}
                    />

                    <div className="nda-grid-2">
                      <div className="nda-field">
                        <label htmlFor="sig-b-printed">Printed Name</label>
                        <input
                          id="sig-b-printed"
                          name="partyBPrintedName"
                          type="text"
                          autoComplete="name"
                          value={form.partyBPrintedName}
                          placeholder="Auto-filled from Step 01"
                          onChange={(e) => {
                            manualBPrinted.current = true;
                            update("partyBPrintedName", e.target.value);
                          }}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="sig-b-date">Date Signed</label>
                        <input
                          id="sig-b-date"
                          name="partyBDate"
                          type="date"
                          value={form.partyBDate}
                          onChange={(e) => update("partyBDate", e.target.value)}
                        />
                      </div>
                      <div className="nda-field">
                        <label htmlFor="nda-init-b">
                          Page 1 Initials <span className="nda-opt-tag">(optional)</span>
                        </label>
                        <input
                          id="nda-init-b"
                          name="initB"
                          type="text"
                          maxLength={6}
                          value={form.initB}
                          placeholder="e.g., AR"
                          onChange={(e) => update("initB", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="nda-export-bar">
                  <div className="nda-export-buttons">
                    <button
                      type="button"
                      className="nda-primary-btn"
                      disabled={busy}
                      onClick={() => void handleCompleteStudioInvite(false)}
                    >
                      {busy
                        ? "Finalizing & saving Executed PDF…"
                        : "Sign, Download & Save Executed NDA"}
                    </button>
                    <button
                      type="button"
                      className="nda-secondary-btn"
                      disabled={busy}
                      onClick={() => void handleCompleteStudioInvite(true)}
                    >
                      Preview 3-Page PDF
                    </button>
                  </div>

                  <p className="nda-field-help" style={{ margin: 0 }}>
                    Clicking above stamps both signatures onto Page 3, downloads
                    the locked 3-page PDF to your device, saves a copy to Custom
                    Build Studio’s vault, and emails a copy for your records.
                  </p>

                  {error && (
                    <div className="nda-alert error" role="alert">
                      {error}
                    </div>
                  )}
                </div>
              </>
            )}

            <p className="nda-legal-foot">
              Document ID: <strong>CBS-MNDA-2027.2</strong> · Custom Build Studio
              · Edmonton, Alberta, Canada · Streamlined drafting template (not
              legal advice; consult an Alberta business or IP lawyer before
              high-value execution).
            </p>
          </div>
        </section>

        {previewUrl && (
          <div
            className="nda-preview-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={previewTitle || "3-Page Mutual NDA Preview"}
            onClick={(e) => {
              if (e.target === e.currentTarget) closePreview();
            }}
          >
            <div className="nda-preview-dialog">
              <div className="nda-preview-header">
                <strong>{previewTitle}</strong>
                <div className="nda-preview-actions">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="nda-secondary-btn"
                    style={{ minHeight: "38px", padding: "6px 14px" }}
                  >
                    Open in new tab ↗
                  </a>
                  <button
                    type="button"
                    className="nda-primary-btn"
                    style={{ minHeight: "38px", padding: "6px 16px" }}
                    onClick={closePreview}
                  >
                    Close
                  </button>
                </div>
              </div>
              <iframe
                className="nda-preview-frame"
                src={previewUrl}
                title={previewTitle || "3-Page Mutual NDA Preview"}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  // =========================================================================
  // VIEW B: PUBLIC SELF-SERVICE & BLANK PDF FALLBACK (/nda with no invite)
  // =========================================================================
  return (
    <>
      <PageIntro
        eyebrow="MUTUAL NDA · CBS-MNDA-2027.2 · ALBERTA, CANADA"
        title="Fill & sign our 3-page Mutual NDA"
        description="Sign directly with Apple Pencil, finger, mouse, or typed signature before sharing proprietary CAD files, or download the blank fillable PDF."
      />

      <section className="section nda-section">
        <div className="container nda-wrap">
          <div className="nda-top-strip" role="note">
            <span>
              <strong>100% private &amp; on-device:</strong> Your details and
              signature stay in your browser and are never uploaded to our server.
            </span>
            <span className="nda-top-meta">Edmonton, AB · Alberta Law</span>
          </div>

          {restoredDraft && tab === "new" && (
            <div className="nda-draft-bar" role="status">
              <span>
                <strong>Draft saved on this device.</strong> Your entries and
                signature stay safe if you switch apps or refresh this tab.
              </span>
              <button
                type="button"
                className="nda-inline-btn"
                onClick={clearDraft}
              >
                Clear draft
              </button>
            </div>
          )}

          <div
            className="nda-mode-tabs"
            style={{ gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr)" }}
            role="tablist"
            aria-label="Mutual NDA options"
          >
            <button
              ref={(el) => {
                tabRefs.current.new = el;
              }}
              id="nda-tab-new"
              type="button"
              role="tab"
              aria-selected={tab === "new"}
              aria-controls="nda-panel-new"
              tabIndex={tab === "new" ? 0 : -1}
              className={tab === "new" ? "nda-mode-tab active" : "nda-mode-tab"}
              onClick={() => switchTab("new")}
              onKeyDown={(e) => handleTabKeyDown(e, "new")}
            >
              <span className="nda-mode-tab-kicker">Self-Service</span>
              <strong>Fill &amp; Sign New NDA</strong>
              <span className="nda-mode-tab-sub">
                iPad Apple Pencil, finger, mouse, or typed
              </span>
            </button>

            <button
              ref={(el) => {
                tabRefs.current.blank = el;
              }}
              id="nda-tab-blank"
              type="button"
              role="tab"
              aria-selected={tab === "blank"}
              aria-controls="nda-panel-blank"
              tabIndex={tab === "blank" ? 0 : -1}
              className={tab === "blank" ? "nda-mode-tab active" : "nda-mode-tab"}
              onClick={() => switchTab("blank")}
              onKeyDown={(e) => handleTabKeyDown(e, "blank")}
            >
              <span className="nda-mode-tab-kicker">Offline / Print</span>
              <strong>Download Blank PDF</strong>
              <span className="nda-mode-tab-sub">
                Wet-ink print, Acrobat, Preview, or DocuSign
              </span>
            </button>
          </div>

          {/* PANEL 1: SELF-SERVICE SIGNING */}
          <div
            id="nda-panel-new"
            role="tabpanel"
            aria-labelledby="nda-tab-new"
            hidden={tab !== "new"}
          >
            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-num">01</span> Parties
                </h2>
                <span className="nda-card-hint">
                  Party A is pre-filled. Fields marked * are required for Party B.
                </span>
              </div>

              <div
                className="nda-party-a-strip"
                aria-label="Party A Custom Build Studio details"
              >
                <div>
                  <small>Party A (Studio)</small>
                  <span>Custom Build Studio</span>
                </div>
                <div>
                  <small>Entity &amp; Jurisdiction</small>
                  <span>Sole Proprietorship · Edmonton, AB</span>
                </div>
                <div>
                  <small>Studio Notice Contact</small>
                  <span>
                    {business.email} ·{" "}
                    <span className="nda-nowrap">{business.phone}</span>
                  </span>
                </div>
              </div>

              <div className="nda-grid-2">
                <div className="nda-field">
                  <label htmlFor="nda-party-b-name">
                    Party B Legal or Business Name
                    <span className="nda-req-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="nda-party-b-name"
                    name="partyBName"
                    type="text"
                    required
                    autoComplete="organization"
                    value={form.partyBName}
                    aria-invalid={Boolean(fieldErrors.partyBName)}
                    aria-describedby={
                      fieldErrors.partyBName ? "nda-party-b-name-err" : undefined
                    }
                    placeholder="e.g., Northstar Robotics Inc. or Your Full Name"
                    onChange={(e) => update("partyBName", e.target.value)}
                  />
                  {fieldErrors.partyBName && (
                    <span id="nda-party-b-name-err" className="nda-field-error" role="alert">
                      {fieldErrors.partyBName}
                    </span>
                  )}
                </div>

                <div className="nda-field">
                  <label htmlFor="nda-party-b-contact">
                    Primary Contact / Signer Name
                    <span className="nda-req-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="nda-party-b-contact"
                    name="partyBContact"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.partyBContact}
                    aria-invalid={Boolean(fieldErrors.partyBContact)}
                    aria-describedby={
                      fieldErrors.partyBContact ? "nda-party-b-contact-err" : undefined
                    }
                    placeholder="Full name"
                    onChange={(e) => update("partyBContact", e.target.value)}
                  />
                  {fieldErrors.partyBContact && (
                    <span id="nda-party-b-contact-err" className="nda-field-error" role="alert">
                      {fieldErrors.partyBContact}
                    </span>
                  )}
                </div>

                <div className="nda-field">
                  <label htmlFor="nda-party-b-email">
                    Notice Email
                    <span className="nda-req-mark" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="nda-party-b-email"
                    name="partyBEmail"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.partyBEmail}
                    aria-invalid={Boolean(fieldErrors.partyBEmail)}
                    aria-describedby={
                      fieldErrors.partyBEmail ? "nda-party-b-email-err" : undefined
                    }
                    placeholder="name@company.com"
                    onChange={(e) => update("partyBEmail", e.target.value)}
                  />
                  {fieldErrors.partyBEmail && (
                    <span id="nda-party-b-email-err" className="nda-field-error" role="alert">
                      {fieldErrors.partyBEmail}
                    </span>
                  )}
                </div>

                <div className="nda-field">
                  <label htmlFor="nda-party-b-phone">
                    Telephone <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <input
                    id="nda-party-b-phone"
                    name="partyBPhone"
                    type="tel"
                    autoComplete="tel"
                    value={form.partyBPhone}
                    placeholder="780-555-0100"
                    onChange={(e) => update("partyBPhone", e.target.value)}
                  />
                </div>

                <div className="nda-field full">
                  <label htmlFor="nda-party-b-address">
                    Mailing Address <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <input
                    id="nda-party-b-address"
                    name="partyBAddress"
                    type="text"
                    autoComplete="street-address"
                    value={form.partyBAddress}
                    placeholder="Street, City, Province/State, Postal/ZIP, Country"
                    onChange={(e) => update("partyBAddress", e.target.value)}
                  />
                </div>

                <div className="nda-field">
                  <label htmlFor="nda-party-b-type">
                    Entity Type / Jurisdiction{" "}
                    <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <input
                    id="nda-party-b-type"
                    name="partyBEntityType"
                    type="text"
                    value={form.partyBEntityType}
                    placeholder="e.g., Alberta Corporation or Individual"
                    onChange={(e) => update("partyBEntityType", e.target.value)}
                  />
                </div>

                <div className="nda-field">
                  <label htmlFor="nda-party-b-website">
                    Website <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <input
                    id="nda-party-b-website"
                    name="partyBWebsite"
                    type="url"
                    autoComplete="url"
                    value={form.partyBWebsite}
                    placeholder="https://example.com"
                    onChange={(e) => update("partyBWebsite", e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-num">02</span> Project Scope &amp;
                  Optional Protections
                </h2>
                <span className="nda-card-hint">
                  Standard Alberta defaults active; tap any extra protections below
                </span>
              </div>

              <div className="nda-grid-2" style={{ marginBottom: "18px" }}>
                <div className="nda-field full">
                  <label htmlFor="nda-project-ref">
                    Project Name or RFQ Reference{" "}
                    <span className="nda-opt-tag">(optional)</span>
                  </label>
                  <input
                    id="nda-project-ref"
                    name="projectRef"
                    type="text"
                    value={form.projectRef}
                    placeholder="e.g., Sensor Enclosure Gen-3 or CBS-RFQ-2027-01"
                    onChange={(e) => update("projectRef", e.target.value)}
                  />
                </div>
              </div>

              <fieldset className="nda-fieldset">
                <legend className="nda-field-legend">
                  Optional Protections (unchecked by default; select any that apply to this project)
                </legend>
                <div className="nda-safeguards-grid">
                  <label className="nda-safeguard-opt" htmlFor="nda-opt-no-portfolio">
                    <input
                      id="nda-opt-no-portfolio"
                      name="optNoPortfolio"
                      type="checkbox"
                      checked={form.optNoPortfolio}
                      onChange={(e) => update("optNoPortfolio", e.target.checked)}
                    />
                    <div>
                      <strong>No Portfolio or Social Media Posts</strong>
                      <span>
                        Neither party may post photos, CAD renders, or client
                        mentions online or in marketing without written
                        permission. Private QC photos stay confidential (Sec. 8).
                      </span>
                    </div>
                  </label>

                  <label className="nda-safeguard-opt" htmlFor="nda-opt-no-ai">
                    <input
                      id="nda-opt-no-ai"
                      name="optNoAi"
                      type="checkbox"
                      checked={form.optNoAi}
                      onChange={(e) => update("optNoAi", e.target.checked)}
                    />
                    <div>
                      <strong>No Public AI / ML Training</strong>
                      <span>
                        Blocks uploading CAD files, drawings, or scan meshes into
                        public AI tools that train on inputs. Zero-retention
                        local/enterprise tools remain permitted (Sec. 4.2).
                      </span>
                    </div>
                  </label>

                  <label className="nda-safeguard-opt" htmlFor="nda-opt-no-reverse-eng">
                    <input
                      id="nda-opt-no-reverse-eng"
                      name="optNoReverseEng"
                      type="checkbox"
                      checked={form.optNoReverseEng}
                      onChange={(e) => update("optNoReverseEng", e.target.checked)}
                    />
                    <div>
                      <strong>No Reverse Engineering or Copying</strong>
                      <span>
                        Blocks unauthorized 3D/CT scanning, disassembly, or
                        third-party manufacturing outside an approved quote or
                        paid scan job (Sec. 4.1).
                      </span>
                    </div>
                  </label>

                  <label className="nda-safeguard-opt" htmlFor="nda-opt-scrap-destruction">
                    <input
                      id="nda-opt-scrap-destruction"
                      name="optScrapDestruction"
                      type="checkbox"
                      checked={form.optScrapDestruction}
                      onChange={(e) => update("optScrapDestruction", e.target.checked)}
                    />
                    <div>
                      <strong>Prototype &amp; Scrap Destruction</strong>
                      <span>
                        Requires return or permanent destruction within 10
                        business days of test prints, failed/scrap prints, jigs,
                        molds, and scan meshes (Sec. 6).
                      </span>
                    </div>
                  </label>
                </div>
              </fieldset>

              <div className="nda-defaults-summary">
                <p className="nda-defaults-line">
                  <strong>Standard Alberta terms active:</strong>{" "}
                  {effectiveSummary} · {sharingSummary} · {survivalSummary}{" "}
                  (trade secrets protected while secret) · Alberta law, Edmonton
                  courts, UN CISG excluded.
                </p>

                <details className="nda-disclosure">
                  <summary>
                    <span>
                      Customize standard terms, special amendments &amp; Page 1 initials
                    </span>
                    <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
                  </summary>
                  <div className="nda-disclosure-body">
                    <div className="nda-grid-2">
                      <fieldset className="nda-fieldset nda-field full">
                        <legend className="nda-field-legend">Effective Date</legend>
                        <div className="nda-radio-group">
                          <label className="nda-radio-pill">
                            <input
                              id="eff-mode-last"
                              type="radio"
                              name="eff-mode"
                              checked={form.effectiveDateMode === "last_sig"}
                              onChange={() => update("effectiveDateMode", "last_sig")}
                            />
                            Date of last signature (Default)
                          </label>
                          <label className="nda-radio-pill">
                            <input
                              id="eff-mode-specific"
                              type="radio"
                              name="eff-mode"
                              checked={form.effectiveDateMode === "specific"}
                              onChange={() => update("effectiveDateMode", "specific")}
                            />
                            Specific date
                          </label>
                          {form.effectiveDateMode === "specific" && (
                            <input
                              id="eff-date-specific"
                              name="effectiveDateSpecific"
                              type="date"
                              aria-label="Specific Effective Date"
                              value={form.effectiveDateSpecific}
                              style={{ width: "185px" }}
                              onChange={(e) => update("effectiveDateSpecific", e.target.value)}
                            />
                          )}
                        </div>
                      </fieldset>

                      <fieldset className="nda-fieldset nda-field">
                        <legend className="nda-field-legend">Sharing Window (Sec. 10.1)</legend>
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
                                id={`sharing-${val}`}
                                type="radio"
                                name="sharing-win"
                                checked={form.sharingWindow === val}
                                onChange={() => update("sharingWindow", val)}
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
                          ).map(([val, lbl]) => (
                            <label className="nda-radio-pill" key={val}>
                              <input
                                id={`survival-${val}`}
                                type="radio"
                                name="survival-win"
                                checked={form.survivalPeriod === val}
                                onChange={() => update("survivalPeriod", val)}
                              />
                              {lbl}
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      <div className="nda-field full">
                        <label htmlFor="nda-special-terms">
                          Special Terms or Amendments{" "}
                          <span className="nda-opt-tag">
                            (optional; overrides conflicting Standard Terms)
                          </span>
                        </label>
                        <textarea
                          id="nda-special-terms"
                          name="specialTerms"
                          value={form.specialTerms}
                          placeholder="Leave blank if none, or list PO/quote numbers or pre-approved subcontractors."
                          onChange={(e) => update("specialTerms", e.target.value)}
                        />
                      </div>

                      <div className="nda-field">
                        <label htmlFor="nda-init-a">
                          Party A Initials <span className="nda-opt-tag">(optional)</span>
                        </label>
                        <input
                          id="nda-init-a"
                          name="initA"
                          type="text"
                          maxLength={6}
                          value={form.initA}
                          placeholder="e.g., CBS"
                          onChange={(e) => update("initA", e.target.value)}
                        />
                      </div>

                      <div className="nda-field">
                        <label htmlFor="nda-init-b">
                          Party B Initials <span className="nda-opt-tag">(optional)</span>
                        </label>
                        <input
                          id="nda-init-b"
                          name="initB"
                          type="text"
                          maxLength={6}
                          value={form.initB}
                          placeholder="e.g., JP"
                          onChange={(e) => update("initB", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                </details>
              </div>
            </div>

            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-num">03</span> Review Full Standard
                  Terms (Sections 1 to 10)
                </h2>
                <span className="nda-card-hint">
                  Verbatim contract text included identically in CBS-MNDA-2027.2
                </span>
              </div>

              <div className="nda-terms-toolbar">
                <span className="nda-field-help">
                  Signing on Page 3 binds both parties to the Cover Sheet and
                  all ten sections below.
                </span>
                <a
                  href={NDA_BLANK_PDF_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="nda-inline-btn"
                >
                  Open blank 3-page PDF in new tab ↗
                </a>
              </div>

              <details className="nda-disclosure">
                <summary>
                  <span>
                    Read full verbatim Standard Terms (Sections 1 to 10 · CBS-MNDA-2027.2)
                  </span>
                  <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
                </summary>
                <div className="nda-disclosure-body">
                  <VerbatimTermsContent />
                </div>
              </details>
            </div>

            <div className="nda-card">
              <div className="nda-card-head">
                <h2>
                  <span className="nda-step-num">04</span> Signature (Party B)
                </h2>
                <span className="nda-card-hint">
                  Sign below as Client. Want Custom Build Studio to pre-sign first? Email us for a private signing link.
                </span>
              </div>

              <div className="nda-sig-section-head">
                <span>Party B · Client / Counterparty</span>
                <span>Required to execute</span>
              </div>

              <div className="nda-sig-party-body">
                <SignaturePad
                  ref={sigBRef}
                  id="party-b"
                  label="Party B Signature *"
                  hint="Sign here with Apple Pencil, finger, or mouse"
                  emptyStatus="Sign above as Party B (Client) before downloading"
                  invalid={Boolean(fieldErrors.partyBSig)}
                  errorText={fieldErrors.partyBSig}
                  onValueChange={(val) => {
                    setSigBVal(val);
                    setHasDownloadedCurrent(false);
                    setFieldErrors((prev) => {
                      if (!prev.partyBSig) return prev;
                      const next = { ...prev };
                      delete next.partyBSig;
                      return next;
                    });
                  }}
                />

                <div className="nda-grid-2">
                  <div className="nda-field">
                    <label htmlFor="sig-b-printed">Printed Name</label>
                    <input
                      id="sig-b-printed"
                      name="partyBPrintedName"
                      type="text"
                      autoComplete="name"
                      value={form.partyBPrintedName}
                      placeholder="Auto-filled from Step 01"
                      onChange={(e) => {
                        manualBPrinted.current = true;
                        update("partyBPrintedName", e.target.value);
                      }}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="sig-b-title">
                      Title <span className="nda-opt-tag">(optional)</span>
                    </label>
                    <input
                      id="sig-b-title"
                      name="partyBTitle"
                      type="text"
                      autoComplete="organization-title"
                      value={form.partyBTitle}
                      placeholder="e.g., Founder or Lead Engineer"
                      onChange={(e) => update("partyBTitle", e.target.value)}
                    />
                  </div>
                  <div className="nda-field">
                    <label htmlFor="sig-b-date">Date Signed</label>
                    <input
                      id="sig-b-date"
                      name="partyBDate"
                      type="date"
                      value={form.partyBDate}
                      onChange={(e) => update("partyBDate", e.target.value)}
                    />
                  </div>
                </div>

                <div className="nda-sig-sync-note">
                  <span>
                    <strong>Synced from Step 01:</strong>{" "}
                    {form.partyBLegalEntity || form.partyBName || "Legal Entity"} ·{" "}
                    {form.partyBEmail || "Notice Email"}
                    {form.partyBPhone ? ` · ${form.partyBPhone}` : ""}
                  </span>
                  <button
                    type="button"
                    className="nda-inline-btn"
                    onClick={() => setEditRepOverrides((prev) => !prev)}
                  >
                    {editRepOverrides
                      ? "Hide Page 3 contact overrides"
                      : "Edit if signing representative differs"}
                  </button>
                </div>

                {editRepOverrides && (
                  <div className="nda-grid-2">
                    <div className="nda-field">
                      <label htmlFor="sig-b-entity">Page 3 Legal Entity</label>
                      <input
                        id="sig-b-entity"
                        name="partyBLegalEntity"
                        type="text"
                        autoComplete="organization"
                        value={form.partyBLegalEntity}
                        onChange={(e) => {
                          manualBEntity.current = true;
                          update("partyBLegalEntity", e.target.value);
                        }}
                      />
                    </div>
                    <div className="nda-field">
                      <label htmlFor="sig-b-email">Page 3 Notice Email</label>
                      <input
                        id="sig-b-email"
                        name="partyBPage3Email"
                        type="email"
                        autoComplete="email"
                        value={form.partyBEmail}
                        onChange={(e) => {
                          manualBEmail.current = true;
                          setForm((prev) => ({
                            ...prev,
                            partyBEmail: e.target.value,
                          }));
                        }}
                      />
                    </div>
                    <div className="nda-field">
                      <label htmlFor="sig-b-phone">Page 3 Telephone</label>
                      <input
                        id="sig-b-phone"
                        name="partyBPage3Phone"
                        type="tel"
                        autoComplete="tel"
                        value={form.partyBPhone}
                        onChange={(e) => {
                          manualBPhone.current = true;
                          setForm((prev) => ({
                            ...prev,
                            partyBPhone: e.target.value,
                          }));
                        }}
                      />
                    </div>
                  </div>
                )}

                <details
                  className="nda-disclosure"
                  open={showPartyASig}
                  onToggle={(e) =>
                    setShowPartyASig((e.currentTarget as HTMLDetailsElement).open)
                  }
                >
                  <summary>
                    <span>
                      Signing together in person with Custom Build Studio? Add Party A signature now
                    </span>
                    <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
                  </summary>
                  <div className="nda-disclosure-body">
                    <div className="nda-sig-section-head studio">
                      <span>Party A · Custom Build Studio</span>
                      <span>In-person countersign</span>
                    </div>
                    <div className="nda-sig-party-body">
                      <SignaturePad
                        ref={sigARef}
                        id="party-a"
                        label="Party A Signature (Studio)"
                        hint="Sign here with Apple Pencil, finger, or mouse"
                        emptyStatus="Leave blank if Custom Build Studio countersigns later"
                        onValueChange={(val) => {
                          setSigAVal(val);
                          setHasDownloadedCurrent(false);
                        }}
                      />
                      <div className="nda-grid-2">
                        <div className="nda-field">
                          <label htmlFor="sig-a-printed">Printed Name (Studio)</label>
                          <input
                            id="sig-a-printed"
                            name="partyAPrintedName"
                            type="text"
                            autoComplete="name"
                            value={form.partyAPrintedName}
                            placeholder="Studio signatory name"
                            onChange={(e) => update("partyAPrintedName", e.target.value)}
                          />
                        </div>
                        <div className="nda-field">
                          <label htmlFor="sig-a-title">Title</label>
                          <input
                            id="sig-a-title"
                            name="partyATitle"
                            type="text"
                            value={form.partyATitle}
                            onChange={(e) => update("partyATitle", e.target.value)}
                          />
                        </div>
                        <div className="nda-field">
                          <label htmlFor="sig-a-entity">Legal Entity</label>
                          <input
                            id="sig-a-entity"
                            name="partyALegalEntity"
                            type="text"
                            value={form.partyALegalEntity}
                            onChange={(e) => update("partyALegalEntity", e.target.value)}
                          />
                        </div>
                        <div className="nda-field">
                          <label htmlFor="sig-a-date">Date Signed</label>
                          <input
                            id="sig-a-date"
                            name="partyADate"
                            type="date"
                            value={form.partyADate}
                            onChange={(e) => update("partyADate", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </details>
              </div>
            </div>

            <div className="nda-export-bar">
              <div className="nda-export-buttons">
                <button
                  type="button"
                  className="nda-primary-btn"
                  disabled={busy}
                  onClick={() => void buildPublicPdf()}
                >
                  {busy ? "Generating 3-page PDF…" : "Download Signed 3-Page PDF"}
                </button>
                <button
                  type="button"
                  className="nda-secondary-btn"
                  disabled={busy}
                  onClick={() => void buildPublicPdf({ previewOnly: true })}
                >
                  Preview 3-Page PDF
                </button>
                <button
                  type="button"
                  className="nda-inline-btn"
                  disabled={busy}
                  onClick={() => void buildPublicPdf({ allowUnsignedDraft: true })}
                >
                  Download unsigned draft
                </button>
              </div>

              <details className="nda-disclosure">
                <summary>
                  <span>Advanced PDF option</span>
                  <span className="nda-disclosure-chevron" aria-hidden="true">▾</span>
                </summary>
                <div className="nda-disclosure-body">
                  <label className="nda-flatten-toggle" htmlFor="nda-flatten-new">
                    <input
                      id="nda-flatten-new"
                      name="flattenNew"
                      type="checkbox"
                      checked={flattenNew}
                      onChange={(e) => setFlattenNew(e.target.checked)}
                    />
                    <span>
                      <strong>Lock filled fields in final PDF (Recommended)</strong>:
                      ensures your text and checkboxes display identically across
                      iPad, Mac, and Windows viewers.
                    </span>
                  </label>
                </div>
              </details>

              {error && (
                <div className="nda-alert error" role="alert">
                  {error}
                </div>
              )}

              {successFile && (
                <div className="nda-alert success" role="status">
                  <strong>Downloaded {successFile}.</strong>{" "}
                  {lastStatus === "Draft"
                    ? "This copy is marked Draft because Party B has not signed yet."
                    : lastStatus === "Fully_Executed"
                      ? "Both Party A and Party B signatures are stamped on Page 3."
                      : "Next step: attach this PDF alongside your STEP/STL files in our quote form, or email it to Custom Build Studio."}
                  <div className="nda-handoff-actions">
                    <button
                      type="button"
                      className="nda-primary-btn"
                      onClick={handleContinueToQuote}
                    >
                      Continue to Quote Form &amp; Attach NDA + CAD Files →
                    </button>
                    <a
                      className="nda-secondary-btn"
                      href={`mailto:${business.email}?subject=${mailtoSubject}&body=${mailtoBody}`}
                    >
                      Open Pre-Filled Email
                    </a>
                    <button
                      type="button"
                      className="nda-secondary-btn"
                      onClick={() => void handleCopyEmail()}
                    >
                      {copiedNotice || "Copy Studio Email"}
                    </button>
                    {lastPdfBytes && (
                      <button
                        type="button"
                        className="nda-inline-btn"
                        onClick={() =>
                          openPreviewFromBytes(
                            lastPdfBytes,
                            `Preview: ${successFile}`,
                          )
                        }
                      >
                        Preview downloaded PDF
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* PANEL 2: DOWNLOAD BLANK PDF */}
          <div
            id="nda-panel-blank"
            role="tabpanel"
            aria-labelledby="nda-tab-blank"
            hidden={tab !== "blank"}
          >
            <div className="nda-card">
              <div className="nda-card-head">
                <h2>Blank 3-Page Fillable Mutual NDA</h2>
                <span className="nda-card-hint">
                  270 KB · 35 fillable fields · Open signature lines · DocuSign-ready
                </span>
              </div>
              <p style={{ marginBottom: "18px" }}>
                Prefer to print and sign with wet ink, fill in Adobe Acrobat,
                Microsoft Edge, or Mac Preview, or upload to DocuSign? Download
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
                <a
                  className="nda-secondary-btn"
                  href={NDA_BLANK_PDF_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Blank PDF in Browser ↗
                </a>
              </div>

              <div className="nda-guide-grid">
                <div className="nda-guide-box">
                  <h3>iPad / iPhone (Apple Pencil or Finger)</h3>
                  <p>
                    Fastest option: sign right in Safari without leaving this
                    page. If signing a downloaded PDF in Apple Files or Mail,
                    tap the <strong>Markup pen icon</strong> (top right), then{" "}
                    <strong>+</strong> and <strong>Add Signature</strong>.
                  </p>
                  <button
                    type="button"
                    className="nda-inline-btn"
                    style={{ marginTop: "6px", paddingLeft: 0 }}
                    onClick={() => switchTab("new")}
                  >
                    Switch to Fill &amp; Sign Online →
                  </button>
                </div>
                <div className="nda-guide-box">
                  <h3>Windows (Microsoft Edge or Adobe Acrobat)</h3>
                  <p>
                    Type into all shaded boxes, then use{" "}
                    <strong>Edge Draw</strong> (pen icon in top bar) or{" "}
                    <strong>Adobe Fill &amp; Sign</strong> on the open Page 3
                    signature line.
                  </p>
                </div>
                <div className="nda-guide-box">
                  <h3>Mac (Preview)</h3>
                  <p>
                    Click fields to type, then open{" "}
                    <strong>Markup Toolbar → Sign</strong> to sign with your
                    Trackpad, Camera, or iPhone and place it on the line.
                  </p>
                </div>
                <div className="nda-guide-box">
                  <h3>Print &amp; Wet-Ink or DocuSign</h3>
                  <p>
                    Print on US Letter paper and sign by hand, or upload the PDF
                    directly to DocuSign or Adobe Sign. All 35 form fields
                    auto-detect automatically.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="nda-legal-foot">
            Document ID: <strong>CBS-MNDA-2027.2</strong> · Custom Build Studio
            · Edmonton, Alberta, Canada · Streamlined drafting template (not
            legal advice; consult an Alberta business or IP lawyer before
            high-value execution).{" "}
            <Link
              to="/shop/admin?tab=nda"
              style={{ textDecoration: "underline", color: "inherit" }}
            >
              Studio Admin: Send Pre-Signed NDA &amp; Vault →
            </Link>
          </p>
        </div>
      </section>

      {previewUrl && (
        <div
          className="nda-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={previewTitle || "3-Page Mutual NDA Preview"}
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreview();
          }}
        >
          <div className="nda-preview-dialog">
            <div className="nda-preview-header">
              <strong>{previewTitle}</strong>
              <div className="nda-preview-actions">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="nda-secondary-btn"
                  style={{ minHeight: "38px", padding: "6px 14px" }}
                >
                  Open in new tab ↗
                </a>
                <button
                  type="button"
                  className="nda-primary-btn"
                  style={{ minHeight: "38px", padding: "6px 16px" }}
                  onClick={closePreview}
                >
                  Close
                </button>
              </div>
            </div>
            <iframe
              className="nda-preview-frame"
              src={previewUrl}
              title={previewTitle || "3-Page Mutual NDA Preview"}
            />
          </div>
        </div>
      )}
    </>
  );
}
