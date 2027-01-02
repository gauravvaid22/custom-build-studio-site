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

export const NDA_BLANK_PDF_URL = "/docs/Custom_Build_Studio_Mutual_NDA_2027.pdf";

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

function fitSignatureBox(
  imgW: number,
  imgH: number,
  box: { x: number; y: number; maxW: number; maxH: number },
) {
  const scale = Math.min(box.maxW / imgW, box.maxH / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  // Slightly left-anchored with gentle centering so signatures sit naturally on the baseline
  const drawX = box.x + Math.min(10, (box.maxW - drawW) / 2);
  const drawY = box.y + 1.5;
  return { x: drawX, y: drawY, width: drawW, height: drawH };
}

export async function generateSignedNdaPdf(
  data: NdaFormData,
  partyASigPng: Uint8Array | null,
  partyBSigPng: Uint8Array | null,
  options: { flatten?: boolean; templateBytes?: Uint8Array } = {},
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

  const setText = (name: string, val: string) => {
    try {
      const f = form.getTextField(name);
      f.acroField.setDefaultAppearance("/Helv 9 Tf 0.118 0.133 0.149 rg");
      f.setFontSize(9);
      f.setText(toWinAnsiSafe(val.trim()));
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

  // Page 1 — Parties & Terms
  setText("party_b_name", data.partyBName);
  setText("party_b_entity_type", data.partyBEntityType);
  setText("party_b_address", data.partyBAddress);
  setText("party_b_contact", data.partyBContact);
  setText("party_b_email_phone", data.partyBEmailPhone);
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

  setText("special_terms", data.specialTerms);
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
};

export async function countersignExistingPdf(
  uploadedPdfBytes: Uint8Array,
  input: CountersignInput,
): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdfDoc = await PDFDocument.load(uploadedPdfBytes);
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

  // Stamp signature PNG onto Page 3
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
    if (existingFieldNames.has(fieldName)) {
      try {
        form.getTextField(fieldName).setText(clean);
        return;
      } catch {
        // Fall through to direct draw
      }
    }
    const [x1, y1, , y2] = PAGE3_TEXT_RECTS[fieldName];
    const h = y2 - y1;
    const size = 9;
    page3.drawText(clean, {
      x: x1 + 2.5,
      y: y1 + Math.max((h - size * 0.72) / 2, 1.8),
      size,
      font: helv,
      color: ink,
    });
  };

  if (input.party === "a") {
    writeOrStampText("party_a_printed_name", input.printedName);
    writeOrStampText("party_a_date", input.dateSigned);
    if (input.title) writeOrStampText("party_a_title", input.title);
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
        form.getTextField(initField).setText(cleanInit);
      } catch {
        // fallback below
      }
    } else {
      const [x1, y1, x2, y2] = PAGE1_INIT_RECTS[input.party];
      const size = 9;
      const tw = helv.widthOfTextAtSize(cleanInit, size);
      page1.drawText(cleanInit, {
        x: x1 + Math.max((x2 - x1 - tw) / 2, 2),
        y: y1 + Math.max((y2 - y1 - size * 0.72) / 2, 1.8),
        size,
        font: helv,
        color: ink,
      });
    }
  }

  if (existingFieldNames.size > 0) {
    form.updateFieldAppearances(helv);
    if (input.flatten !== false) {
      form.flatten();
    }
  }

  return pdfDoc.save();
}

export function triggerPdfDownload(bytes: Uint8Array, filename: string) {
  const safeCopy = new Uint8Array(bytes);
  const blob = new Blob([safeCopy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
