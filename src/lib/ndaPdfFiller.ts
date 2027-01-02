export type NdaFormData = {
  partyBName: string;
  partyBEntityType: string;
  partyBAddress: string;
  partyBContact: string;
  partyBEmailPhone: string;
  partyBWebsite: string;
  projectRef: string;
  effectiveDateMode: "last_sig" | "specific";
  effectiveDateSpecific: string;
  sharingWindow: "2yr" | "1yr" | "3yr";
  survivalPeriod: "3yr" | "5yr" | "perp";
  optNoPortfolio: boolean;
  optNoAi: boolean;
  optNoReverseEng: boolean;
  optScrapDestruction: boolean;
  specialTerms: string;
  initA: string;
  initB: string;
  partyAPrintedName: string;
  partyATitle: string;
  partyALegalEntity: string;
  partyADate: string;
  partyAEmail: string;
  partyAPhone: string;
  partyBPrintedName: string;
  partyBTitle: string;
  partyBLegalEntity: string;
  partyBDate: string;
  partyBEmail: string;
  partyBPhone: string;
};

export type NdaSigningStatus = "PartyB_Signed" | "Fully_Executed" | "Draft";

export type NdaInspectionResult = {
  pageCount: number;
  isUsLetter: boolean;
  isRecognizedCbsNda: boolean;
  isFlattened: boolean;
  warning?: string;
  partyBName: string;
  partyBContact: string;
  partyBEmail: string;
  projectRef: string;
  sharingWindow: string;
  survivalPeriod: string;
  optNoPortfolio: boolean;
  optNoAi: boolean;
  optNoReverseEng: boolean;
  optScrapDestruction: boolean;
  specialTerms: string;
  hasEmbeddedMetadata: boolean;
};

export const NDA_BLANK_PDF_URL = "/docs/Custom_Build_Studio_Mutual_NDA_2027.pdf";
const CBS_META_PREFIX = "CBS-META:";

// Exact measured PDF point coordinates on US Letter (612 x 792 pt) from CBS-MNDA-2027.2
const PAGE3_SIG_BOXES = {
  a: { x: 47.25, y: 442.5, maxW: 237.74, maxH: 28.5 },
  b: { x: 326.99, y: 442.5, maxW: 237.74, maxH: 28.5 },
} as const;

const PAGE1_INIT_RECTS = {
  a: [425.23, 87.78, 469.48, 99.78] as const,
  b: [533.23, 87.78, 577.38, 99.78] as const,
};

const PAGE3_TEXT_RECTS = {
  party_a_printed_name: [121.5, 403.52, 284.99, 419.26] as const,
  party_a_title: [121.5, 382.52, 284.99, 398.27] as const,
  party_a_legal_entity: [121.5, 361.52, 284.99, 377.27] as const,
  party_a_date: [121.5, 340.52, 284.99, 356.27] as const,
  party_a_email: [121.5, 319.52, 284.99, 335.27] as const,
  party_a_phone: [121.5, 298.52, 284.99, 314.27] as const,
  party_b_printed_name: [400.48, 403.52, 564.73, 419.26] as const,
  party_b_title: [400.48, 382.52, 564.73, 398.27] as const,
  party_b_legal_entity: [400.48, 361.52, 564.73, 377.27] as const,
  party_b_date: [400.48, 340.52, 564.73, 356.27] as const,
  party_b_email: [400.48, 319.52, 564.73, 335.27] as const,
  party_b_phone: [400.48, 298.52, 564.73, 314.27] as const,
};

/** Normalize strings to safe WinAnsi characters so Helvetica StandardFont never throws. */
function toWinAnsiSafe(value: string): string {
  return value
    .replace(/\u2014/g, " - ")
    .replace(/\u2013/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "-")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function cleanClientSlug(raw: string): string {
  let s = raw.replace(/\.pdf$/i, "").trim();
  // Strip existing dates, standard prefixes, and status suffixes so countersigning never duplicates them
  s = s.replace(/^\d{4}-\d{2}-\d{2}[_\s-]+/, "");
  s = s.replace(/^(?:Custom_Build_Studio_NDA|CBS[-_ ]?MNDA|Mutual_NDA)[_\s-]*/i, "");
  s = s.replace(
    /(?:[_\s-]+(?:PartyB_Signed|Fully_Executed|Countersigned|Signed|Draft))+$/i,
    "",
  );
  const cleaned = s
    .replace(/[^a-z0-9]+/gi, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 38);
  return cleaned || "Client";
}

export function buildNdaFilename(params: {
  dateIso: string;
  clientLabel: string;
  status: NdaSigningStatus;
}): string {
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(params.dateIso)
    ? params.dateIso
    : new Date().toISOString().slice(0, 10);
  const clientPart = cleanClientSlug(params.clientLabel);
  return `${datePart}_CBS-MNDA_${clientPart}_${params.status}.pdf`;
}

function formatFriendlyPdfError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || "");
  if (/encrypt/i.test(msg)) {
    return "This PDF is password-protected or encrypted. Remove the password or print a fresh PDF copy before countersigning.";
  }
  if (/No PDF header|Failed to parse|Invalid PDF|stream|xref/i.test(msg)) {
    return "That file is not a valid PDF document. Select the 3-page Mutual NDA PDF you received from the client.";
  }
  if (/3-page|CBS-MNDA/i.test(msg)) {
    return msg;
  }
  return "Could not read that PDF. Make sure it is a valid, unencrypted copy of Custom Build Studio's 3-page Mutual NDA.";
}

type EmbeddedNdaMeta = {
  v: 1;
  id: "CBS-MNDA-2027.2";
  b: string;
  c: string;
  e: string;
  r: string;
  sw: string;
  sp: string;
  np: boolean;
  na: boolean;
  nr: boolean;
  sd: boolean;
  st: string;
};

function encodeSubjectWithMeta(meta: EmbeddedNdaMeta): string {
  const summary = `Custom Build Studio Mutual NDA (CBS-MNDA-2027.2) | Client: ${meta.b || "Unspecified"} | Project: ${meta.r || "General"}`;
  const compact = JSON.stringify({
    ...meta,
    b: meta.b.slice(0, 90),
    c: meta.c.slice(0, 70),
    e: meta.e.slice(0, 90),
    r: meta.r.slice(0, 90),
    st: meta.st.slice(0, 260),
  });
  return `${summary} | ${CBS_META_PREFIX}${compact}`;
}

function decodeEmbeddedMeta(subject: string | undefined): EmbeddedNdaMeta | null {
  if (!subject) return null;
  const idx = subject.indexOf(CBS_META_PREFIX);
  if (idx < 0) return null;
  try {
    const parsed = JSON.parse(subject.slice(idx + CBS_META_PREFIX.length));
    if (parsed && parsed.id === "CBS-MNDA-2027.2") {
      return parsed as EmbeddedNdaMeta;
    }
  } catch {
    // Ignore malformed metadata
  }
  return null;
}

function protectionTags(flags: {
  optNoPortfolio: boolean;
  optNoAi: boolean;
  optNoReverseEng: boolean;
  optScrapDestruction: boolean;
}): string[] {
  const tags: string[] = [];
  if (flags.optNoPortfolio) tags.push("No Portfolio");
  if (flags.optNoAi) tags.push("No Public AI");
  if (flags.optNoReverseEng) tags.push("No Reverse Engineering");
  if (flags.optScrapDestruction) tags.push("Scrap Destruction");
  return tags;
}

function fitSignatureBox(
  imgW: number,
  imgH: number,
  box: { x: number; y: number; maxW: number; maxH: number },
) {
  const scale = Math.min(box.maxW / imgW, box.maxH / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const drawX = box.x + Math.min(10, (box.maxW - drawW) / 2);
  const drawY = box.y + 1.5;
  return { x: drawX, y: drawY, width: drawW, height: drawH };
}

function fitFontSize(
  font: { widthOfTextAtSize: (text: string, size: number) => number },
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  step: number,
): number {
  let size = startSize;
  while (size > minSize && font.widthOfTextAtSize(text, size) > maxWidth) {
    size = Number((size - step).toFixed(2));
  }
  return Math.max(minSize, size);
}

function truncateToWidth(
  font: { widthOfTextAtSize: (text: string, size: number) => number },
  text: string,
  size: number,
  maxWidth: number,
): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 3 && font.widthOfTextAtSize(`${cut}...`, size) > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}...`;
}

export async function inspectUploadedNdaPdf(
  uploadedPdfBytes: Uint8Array,
): Promise<NdaInspectionResult> {
  const { PDFDocument } = await import("pdf-lib");
  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(uploadedPdfBytes, { ignoreEncryption: false });
  } catch (err) {
    throw new Error(formatFriendlyPdfError(err));
  }

  const pages = pdfDoc.getPages();
  const pageCount = pages.length;
  if (pageCount < 3) {
    throw new Error(
      `This PDF only has ${pageCount} ${pageCount === 1 ? "page" : "pages"}. Custom Build Studio's Mutual NDA (CBS-MNDA-2027.2) is a 3-page document.`,
    );
  }

  const p1Size = pages[0].getSize();
  const p3Size = pages[2].getSize();
  const isUsLetter =
    Math.abs(p1Size.width - 612) <= 14 &&
    Math.abs(p1Size.height - 792) <= 14 &&
    Math.abs(p3Size.width - 612) <= 14 &&
    Math.abs(p3Size.height - 792) <= 14;

  const form = pdfDoc.getForm();
  const fields = form.getFields();
  const fieldNames = new Set(fields.map((f) => f.getName()));
  const isFlattened = fields.length === 0;

  const safeFieldText = (name: string): string => {
    if (!fieldNames.has(name)) return "";
    try {
      return form.getTextField(name).getText()?.trim() || "";
    } catch {
      return "";
    }
  };

  const safeCheck = (name: string): boolean => {
    if (!fieldNames.has(name)) return false;
    try {
      return form.getCheckBox(name).isChecked();
    } catch {
      return false;
    }
  };

  const embedded = decodeEmbeddedMeta(pdfDoc.getSubject());
  const creator = pdfDoc.getCreator() || "";
  const keywords = pdfDoc.getKeywords() || "";
  const title = pdfDoc.getTitle() || "";

  const hasKnownAcroFields =
    fieldNames.has("party_b_name") ||
    fieldNames.has("opt_no_portfolio") ||
    fieldNames.has("party_a_printed_name");
  const hasKnownMarker =
    Boolean(embedded) ||
    /CBS-MNDA-2027\.2|Custom Build Studio/i.test(`${creator} ${keywords} ${title}`);

  const isRecognizedCbsNda =
    pageCount === 3 && isUsLetter && (hasKnownAcroFields || hasKnownMarker);

  let warning: string | undefined;
  if (!isRecognizedCbsNda) {
    if (pageCount !== 3 || !isUsLetter) {
      warning =
        "This PDF does not match the 3-page US Letter dimensions of CBS-MNDA-2027.2. Preview it carefully before stamping to avoid placing a signature on the wrong document.";
    } else if (isFlattened) {
      warning =
        "This flattened 3-page PDF does not include embedded CBS-MNDA-2027.2 metadata (it may have been exported from Acrobat, Preview, or an earlier build). Preview it to verify Page 1 terms before stamping.";
    } else {
      warning =
        "This PDF does not contain Custom Build Studio NDA markers. Double-check the preview before stamping your signature.";
    }
  }

  let sharingWindow = embedded?.sw || "2 years (Default)";
  if (!embedded && hasKnownAcroFields) {
    if (safeCheck("sharing_1yr")) sharingWindow = "1 year";
    else if (safeCheck("sharing_3yr")) sharingWindow = "3 years";
    else sharingWindow = "2 years (Default)";
  }

  let survivalPeriod = embedded?.sp || "3 years (Default)";
  if (!embedded && hasKnownAcroFields) {
    if (safeCheck("survival_5yr")) survivalPeriod = "5 years";
    else if (safeCheck("survival_perp")) survivalPeriod = "In perpetuity";
    else survivalPeriod = "3 years (Default)";
  }

  const partyBEmail =
    safeFieldText("party_b_email") ||
    embedded?.e ||
    (safeFieldText("party_b_email_phone").match(/[^\s,|;·]+@[^\s,|;·]+\.[^\s,|;·]+/)?.[0] ?? "");

  return {
    pageCount,
    isUsLetter,
    isRecognizedCbsNda,
    isFlattened,
    warning,
    partyBName: safeFieldText("party_b_name") || safeFieldText("party_b_legal_entity") || embedded?.b || "",
    partyBContact: safeFieldText("party_b_contact") || safeFieldText("party_b_printed_name") || embedded?.c || "",
    partyBEmail,
    projectRef: safeFieldText("project_ref") || embedded?.r || "",
    sharingWindow,
    survivalPeriod,
    optNoPortfolio: hasKnownAcroFields ? safeCheck("opt_no_portfolio") : Boolean(embedded?.np),
    optNoAi: hasKnownAcroFields ? safeCheck("opt_no_ai") : Boolean(embedded?.na),
    optNoReverseEng: hasKnownAcroFields ? safeCheck("opt_no_reverse_eng") : Boolean(embedded?.nr),
    optScrapDestruction: hasKnownAcroFields ? safeCheck("opt_scrap_destruction") : Boolean(embedded?.sd),
    specialTerms: safeFieldText("special_terms") || embedded?.st || "",
    hasEmbeddedMetadata: Boolean(embedded) || hasKnownAcroFields,
  };
}

export async function generateSignedNdaPdf(
  data: NdaFormData,
  partyASigPng: Uint8Array | null,
  partyBSigPng: Uint8Array | null,
  options: { flatten?: boolean; templateBytes?: Uint8Array; statusLabel?: string } = {},
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");

  let templateBytes = options.templateBytes;
  if (!templateBytes) {
    const res = await fetch(NDA_BLANK_PDF_URL);
    if (!res.ok) {
      throw new Error("Could not load the blank NDA PDF template.");
    }
    templateBytes = new Uint8Array(await res.arrayBuffer());
  }

  const pdfDoc = await PDFDocument.load(templateBytes);
  const helv = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const form = pdfDoc.getForm();

  const setText = (name: string, val: string, opts?: { padMultiline?: boolean }) => {
    try {
      const f = form.getTextField(name);
      let clean = toWinAnsiSafe(val.trim());
      const widget = f.acroField.getWidgets()[0];
      const rect = widget?.getRectangle();
      const fieldWidth = rect ? Math.max(40, rect.width - 8) : 200;

      let fontSize = 9;
      if (f.isMultiline()) {
        fontSize = clean.length > 220 ? 7 : clean.length > 120 ? 8 : 9;
        if (opts?.padMultiline && clean) {
          clean = clean
            .split(/\r?\n/)
            .map((line) => (line.trim() ? ` ${line}` : ""))
            .join("\n");
        }
      } else if (clean) {
        // pdf-lib requires integer font sizes in /DA
        fontSize = Math.round(fitFontSize(helv, clean, fieldWidth, 9, 6, 1));
      }

      f.acroField.setDefaultAppearance(`/Helv ${fontSize} Tf 0.118 0.133 0.149 rg`);
      f.setFontSize(fontSize);
      f.setText(clean);
    } catch {
      // Field absent in modified template; ignore safely
    }
  };

  const setCheck = (name: string, checked: boolean) => {
    try {
      const cb = form.getCheckBox(name);
      if (checked) cb.check();
      else cb.uncheck();
    } catch {
      // Ignore safely
    }
  };

  // Compose Page 1 notice contact cleanly from split email & phone fields
  const combinedEmailPhone =
    data.partyBEmailPhone.trim() ||
    [data.partyBEmail.trim(), data.partyBPhone.trim()].filter(Boolean).join(" · ");

  // Page 1 — Parties & Terms
  setText("party_b_name", data.partyBName);
  setText("party_b_entity_type", data.partyBEntityType);
  setText("party_b_address", data.partyBAddress);
  setText("party_b_contact", data.partyBContact);
  setText("party_b_email_phone", combinedEmailPhone);
  setText("party_b_website", data.partyBWebsite);
  setText("project_ref", data.projectRef);

  setCheck("eff_date_last_sig", data.effectiveDateMode === "last_sig");
  setCheck("eff_date_specific_chk", data.effectiveDateMode === "specific");
  setText(
    "eff_date_specific_val",
    data.effectiveDateMode === "specific" ? data.effectiveDateSpecific : "",
  );

  setCheck("sharing_2yr", data.sharingWindow === "2yr");
  setCheck("sharing_1yr", data.sharingWindow === "1yr");
  setCheck("sharing_3yr", data.sharingWindow === "3yr");

  setCheck("survival_3yr", data.survivalPeriod === "3yr");
  setCheck("survival_5yr", data.survivalPeriod === "5yr");
  setCheck("survival_perp", data.survivalPeriod === "perp");

  setCheck("opt_no_portfolio", data.optNoPortfolio);
  setCheck("opt_no_ai", data.optNoAi);
  setCheck("opt_no_reverse_eng", data.optNoReverseEng);
  setCheck("opt_scrap_destruction", data.optScrapDestruction);

  setText("special_terms", data.specialTerms, { padMultiline: true });
  setText("init_a", data.initA);
  setText("init_b", data.initB);

  // Page 3 — Party A & Party B text fields
  setText("party_a_printed_name", data.partyAPrintedName);
  setText("party_a_title", data.partyATitle);
  setText("party_a_legal_entity", data.partyALegalEntity);
  setText("party_a_date", data.partyADate);
  setText("party_a_email", data.partyAEmail);
  setText("party_a_phone", data.partyAPhone);

  setText("party_b_printed_name", data.partyBPrintedName);
  setText("party_b_title", data.partyBTitle);
  setText("party_b_legal_entity", data.partyBLegalEntity);
  setText("party_b_date", data.partyBDate);
  setText("party_b_email", data.partyBEmail);
  setText("party_b_phone", data.partyBPhone);

  form.updateFieldAppearances(helv);

  // Stamp drawn/typed PNG signatures directly onto Page 3's open 30pt signature lines
  const page3 = pdfDoc.getPages()[2];
  if (page3 && partyASigPng) {
    const img = await pdfDoc.embedPng(partyASigPng);
    const dims = fitSignatureBox(img.width, img.height, PAGE3_SIG_BOXES.a);
    page3.drawImage(img, dims);
  }
  if (page3 && partyBSigPng) {
    const img = await pdfDoc.embedPng(partyBSigPng);
    const dims = fitSignatureBox(img.width, img.height, PAGE3_SIG_BOXES.b);
    page3.drawImage(img, dims);
  }

  // Embed Paperless-ngx & Studio Countersign metadata
  const clientDisplay = (data.partyBName || data.partyBPrintedName || "Client").trim();
  const statusLabel =
    options.statusLabel ||
    (partyASigPng && partyBSigPng
      ? "Fully Executed"
      : partyBSigPng
        ? "Party B Signed"
        : "Draft");
  const docDate = data.partyBDate || data.partyADate || new Date().toISOString().slice(0, 10);
  const sharingLabel =
    data.sharingWindow === "1yr"
      ? "1 year"
      : data.sharingWindow === "3yr"
        ? "3 years"
        : "2 years (Default)";
  const survivalLabel =
    data.survivalPeriod === "5yr"
      ? "5 years"
      : data.survivalPeriod === "perp"
        ? "In perpetuity"
        : "3 years (Default)";

  pdfDoc.setTitle(`${docDate} Mutual NDA - ${clientDisplay} (${statusLabel})`);
  pdfDoc.setAuthor("Custom Build Studio");
  pdfDoc.setCreator("Custom Build Studio Mutual NDA Signer (CBS-MNDA-2027.2)");
  pdfDoc.setProducer("Custom Build Studio (https://custombuildstudio.ca/nda)");
  pdfDoc.setKeywords([
    "NDA",
    "Mutual NDA",
    "CBS-MNDA-2027.2",
    clientDisplay,
    statusLabel,
    ...protectionTags(data),
  ]);
  pdfDoc.setSubject(
    encodeSubjectWithMeta({
      v: 1,
      id: "CBS-MNDA-2027.2",
      b: data.partyBName.trim(),
      c: (data.partyBContact || data.partyBPrintedName).trim(),
      e: data.partyBEmail.trim(),
      r: data.projectRef.trim(),
      sw: sharingLabel,
      sp: survivalLabel,
      np: data.optNoPortfolio,
      na: data.optNoAi,
      nr: data.optNoReverseEng,
      sd: data.optScrapDestruction,
      st: data.specialTerms.trim(),
    }),
  );

  if (options.flatten !== false) {
    form.flatten();
  }

  return pdfDoc.save();
}

export type CountersignInput = {
  party: "a" | "b";
  sigPng: Uint8Array | null;
  printedName: string;
  dateSigned: string;
  initials: string;
  title?: string;
  legalEntity?: string;
  email?: string;
  phone?: string;
  flatten?: boolean;
  clientDisplay?: string;
};

export async function countersignExistingPdf(
  uploadedPdfBytes: Uint8Array,
  input: CountersignInput,
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  let pdfDoc;
  try {
    pdfDoc = await PDFDocument.load(uploadedPdfBytes, { ignoreEncryption: false });
  } catch (err) {
    throw new Error(formatFriendlyPdfError(err));
  }

  const pages = pdfDoc.getPages();
  if (pages.length < 3) {
    throw new Error(
      "Expected the 3-page Custom Build Studio Mutual NDA PDF (CBS-MNDA-2027.2).",
    );
  }

  const helv = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.118, 0.133, 0.149);
  const page1 = pages[0];
  const page3 = pages[2];

  if (input.sigPng) {
    const img = await pdfDoc.embedPng(input.sigPng);
    const box = input.party === "a" ? PAGE3_SIG_BOXES.a : PAGE3_SIG_BOXES.b;
    page3.drawImage(img, fitSignatureBox(img.width, img.height, box));
  }

  const form = pdfDoc.getForm();
  const existingFieldNames = new Set(form.getFields().map((f) => f.getName()));

  const writeOrStampText = (
    fieldName: keyof typeof PAGE3_TEXT_RECTS,
    rawVal: string | undefined,
  ) => {
    const clean = toWinAnsiSafe((rawVal || "").trim());
    if (!clean) return;
    const [x1, y1, x2, y2] = PAGE3_TEXT_RECTS[fieldName];
    const maxW = Math.max(40, x2 - x1 - 6);

    if (existingFieldNames.has(fieldName)) {
      try {
        const f = form.getTextField(fieldName);
        const intSize = Math.round(fitFontSize(helv, clean, maxW, 9, 6, 1));
        f.acroField.setDefaultAppearance(`/Helv ${intSize} Tf 0.118 0.133 0.149 rg`);
        f.setFontSize(intSize);
        f.setText(clean);
        return;
      } catch {
        // Fall through to direct draw
      }
    }

    const h = y2 - y1;
    const size = fitFontSize(helv, clean, maxW, 9, 6.5, 0.5);
    const fittedText = truncateToWidth(helv, clean, size, maxW);
    // Cover any pre-existing flattened value cleanly before stamping updated text
    page3.drawRectangle({
      x: x1 + 0.5,
      y: y1 + 0.5,
      width: Math.max(0, x2 - x1 - 1),
      height: Math.max(0, h - 1),
      color: rgb(0.957, 0.969, 0.98),
    });
    page3.drawText(fittedText, {
      x: x1 + 3,
      y: y1 + Math.max((h - size * 0.72) / 2, 1.8),
      size,
      font: helv,
      color: ink,
    });
  };

  if (input.party === "a") {
    writeOrStampText("party_a_printed_name", input.printedName);
    writeOrStampText("party_a_date", input.dateSigned);
    // Party A's default Title is already printed/filled in CBS-MNDA-2027.2; only overwrite if customized
    const customTitle = (input.title || "").trim();
    if (customTitle && customTitle !== "Owner / Principal") {
      writeOrStampText("party_a_title", customTitle);
    }
    if (input.legalEntity) {
      writeOrStampText("party_a_legal_entity", input.legalEntity);
    }
    if (input.email) writeOrStampText("party_a_email", input.email);
    if (input.phone) writeOrStampText("party_a_phone", input.phone);
  } else {
    writeOrStampText("party_b_printed_name", input.printedName);
    writeOrStampText("party_b_date", input.dateSigned);
    writeOrStampText("party_b_title", input.title);
    writeOrStampText("party_b_legal_entity", input.legalEntity);
    writeOrStampText("party_b_email", input.email);
    writeOrStampText("party_b_phone", input.phone);
  }

  // Optional Initials on Page 1
  const cleanInit = toWinAnsiSafe(input.initials.trim());
  const initField = input.party === "a" ? "init_a" : "init_b";
  if (cleanInit) {
    if (existingFieldNames.has(initField)) {
      try {
        const f = form.getTextField(initField);
        f.acroField.setDefaultAppearance("/Helv 9 Tf 0.118 0.133 0.149 rg");
        f.setFontSize(9);
        f.setText(cleanInit);
      } catch {
        // fallback below
      }
    } else {
      const [x1, y1, x2, y2] = PAGE1_INIT_RECTS[input.party];
      const maxW = Math.max(20, x2 - x1 - 4);
      const size = fitFontSize(helv, cleanInit, maxW, 9, 6.5, 0.5);
      const fitted = truncateToWidth(helv, cleanInit, size, maxW);
      const tw = helv.widthOfTextAtSize(fitted, size);
      page1.drawText(fitted, {
        x: x1 + Math.max((x2 - x1 - tw) / 2, 2),
        y: y1 + Math.max((y2 - y1 - size * 0.72) / 2, 1.8),
        size,
        font: helv,
        color: ink,
      });
    }
  }

  // Update Paperless-ngx metadata for the fully executed copy while preserving existing subject metadata
  const existingEmbedded = decodeEmbeddedMeta(pdfDoc.getSubject());
  const clientName =
    input.clientDisplay?.trim() || existingEmbedded?.b || "Client";
  const datePart = input.dateSigned || new Date().toISOString().slice(0, 10);
  pdfDoc.setTitle(`${datePart} Mutual NDA - ${clientName} (Fully Executed)`);
  pdfDoc.setAuthor("Custom Build Studio");
  pdfDoc.setCreator("Custom Build Studio Mutual NDA Signer (CBS-MNDA-2027.2)");
  pdfDoc.setProducer("Custom Build Studio (https://custombuildstudio.ca/nda)");
  const extraTags = existingEmbedded
    ? protectionTags({
        optNoPortfolio: existingEmbedded.np,
        optNoAi: existingEmbedded.na,
        optNoReverseEng: existingEmbedded.nr,
        optScrapDestruction: existingEmbedded.sd,
      })
    : [];
  pdfDoc.setKeywords([
    "NDA",
    "Mutual NDA",
    "CBS-MNDA-2027.2",
    clientName,
    "Fully Executed",
    ...extraTags,
  ]);

  if (existingFieldNames.size > 0) {
    form.updateFieldAppearances(helv);
    if (input.flatten !== false) {
      form.flatten();
    }
  }

  return pdfDoc.save();
}

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8(base64: string): Uint8Array {
  const clean = base64.includes("base64,")
    ? base64.slice(base64.indexOf("base64,") + 7)
    : base64;
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function createPdfBlobUrl(bytes: Uint8Array): string {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: "application/pdf" });
  return URL.createObjectURL(blob);
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const url = createPdfBlobUrl(bytes);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
