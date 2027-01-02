import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { requestAdminKey } from "./admin-session.mjs";

const MAX_SIG_PNG_BYTES = 512 * 1024;
const MAX_PDF_BYTES = 4 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sha256(value) {
  return createHash("sha256").update(String(value || "")).digest("hex");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function sanitizeFilename(raw, fallback = "Custom_Build_Studio_Mutual_NDA.pdf") {
  const clean = String(raw || "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120);
  if (!clean) return fallback;
  return clean.toLowerCase().endsWith(".pdf") ? clean : `${clean}.pdf`;
}

function stripDataUrlPrefix(b64) {
  const s = String(b64 || "").trim();
  const idx = s.indexOf("base64,");
  return idx >= 0 ? s.slice(idx + 7) : s;
}

function decodeBase64Checked(b64, maxBytes, label) {
  const clean = stripDataUrlPrefix(b64);
  if (!clean) return null;
  const buf = Buffer.from(clean, "base64");
  if (!buf.byteLength) {
    throw Object.assign(new Error(`${label} is empty.`), { status: 400 });
  }
  if (buf.byteLength > maxBytes) {
    throw Object.assign(
      new Error(`${label} exceeds the ${Math.round(maxBytes / 1024)} KB size limit.`),
      { status: 413 },
    );
  }
  return buf;
}

function isPngBuffer(buf) {
  return (
    buf &&
    buf.byteLength >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  );
}

function isPdfBuffer(buf) {
  return (
    buf &&
    buf.byteLength >= 5 &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  );
}

function sanitizeText(val, max = 300) {
  return String(val ?? "").trim().slice(0, max);
}

function sanitizeForm(raw = {}) {
  const effectiveDateMode = raw.effectiveDateMode === "specific" ? "specific" : "last_sig";
  const sharingWindow = ["1yr", "2yr", "3yr"].includes(raw.sharingWindow) ? raw.sharingWindow : "2yr";
  const survivalPeriod = ["3yr", "5yr", "perp"].includes(raw.survivalPeriod) ? raw.survivalPeriod : "3yr";
  return {
    partyBName: sanitizeText(raw.partyBName, 180),
    partyBEntityType: sanitizeText(raw.partyBEntityType, 120),
    partyBAddress: sanitizeText(raw.partyBAddress, 260),
    partyBContact: sanitizeText(raw.partyBContact, 120),
    partyBEmailPhone: sanitizeText(raw.partyBEmailPhone, 220),
    partyBWebsite: sanitizeText(raw.partyBWebsite, 200),
    projectRef: sanitizeText(raw.projectRef, 180),
    effectiveDateMode,
    effectiveDateSpecific: sanitizeText(raw.effectiveDateSpecific, 20),
    sharingWindow,
    survivalPeriod,
    optNoPortfolio: Boolean(raw.optNoPortfolio),
    optNoAi: Boolean(raw.optNoAi),
    optNoReverseEng: Boolean(raw.optNoReverseEng),
    optScrapDestruction: Boolean(raw.optScrapDestruction),
    specialTerms: sanitizeText(raw.specialTerms, 1500),
    initA: sanitizeText(raw.initA, 8),
    initB: sanitizeText(raw.initB, 8),
    partyAPrintedName: sanitizeText(raw.partyAPrintedName, 120),
    partyATitle: sanitizeText(raw.partyATitle || "Owner / Principal", 120),
    partyALegalEntity: sanitizeText(
      raw.partyALegalEntity || "Custom Build Studio (AB Sole Prop.)",
      160,
    ),
    partyADate: sanitizeText(raw.partyADate, 20),
    partyAEmail: sanitizeText(raw.partyAEmail || "custombuildstudio@gmail.com", 160),
    partyAPhone: sanitizeText(raw.partyAPhone || "780-203-0081", 40),
    partyBPrintedName: sanitizeText(raw.partyBPrintedName, 120),
    partyBTitle: sanitizeText(raw.partyBTitle, 120),
    partyBLegalEntity: sanitizeText(raw.partyBLegalEntity, 180),
    partyBDate: sanitizeText(raw.partyBDate, 20),
    partyBEmail: sanitizeText(raw.partyBEmail, 160),
    partyBPhone: sanitizeText(raw.partyBPhone, 40),
  };
}

function protectionLabels(form) {
  const list = [];
  if (form.optNoPortfolio) list.push("No Portfolio");
  if (form.optNoAi) list.push("No Public AI");
  if (form.optNoReverseEng) list.push("No Reverse Engineering");
  if (form.optScrapDestruction) list.push("Scrap Destruction");
  return list;
}

export function createBlobNdaAdapter(store) {
  return {
    async getJSON(key) {
      const found = await store.getWithMetadata(key, {
        type: "json",
        consistency: "strong",
      });
      return found ? { data: found.data, etag: found.etag } : null;
    },
    async setJSON(key, data, conditions) {
      return store.setJSON(key, data, conditions);
    },
    async getBinary(key) {
      const ab = await store.get(key, {
        type: "arrayBuffer",
        consistency: "strong",
      });
      return ab ? new Uint8Array(ab) : null;
    },
    async setBinary(key, bytes, metadata) {
      const ab = bytes instanceof Uint8Array
        ? bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
        : bytes;
      return store.set(key, ab, metadata ? { metadata } : undefined);
    },
    async listKeys(prefix) {
      const res = await store.list({ prefix });
      return (res?.blobs || []).map((b) => b.key);
    },
    async deleteKey(key) {
      return store.delete(key);
    },
  };
}

export function createMemoryNdaAdapter() {
  const jsonMap = new Map();
  const binMap = new Map();
  let seq = 0;
  return {
    async getJSON(key) {
      const item = jsonMap.get(key);
      if (!item) return null;
      return { data: structuredClone(item.data), etag: item.etag };
    },
    async setJSON(key, data, conditions) {
      const cur = jsonMap.get(key);
      if (conditions?.onlyIfNew && cur) return { modified: false };
      if (conditions?.onlyIfMatch && (!cur || cur.etag !== conditions.onlyIfMatch)) {
        return { modified: false };
      }
      seq += 1;
      jsonMap.set(key, { data: structuredClone(data), etag: `etag-${seq}` });
      return { modified: true };
    },
    async getBinary(key) {
      const b = binMap.get(key);
      return b ? new Uint8Array(b) : null;
    },
    async setBinary(key, bytes) {
      binMap.set(key, new Uint8Array(bytes));
      return { modified: true };
    },
    async listKeys(prefix) {
      const keys = new Set();
      for (const k of jsonMap.keys()) if (k.startsWith(prefix)) keys.add(k);
      for (const k of binMap.keys()) if (k.startsWith(prefix)) keys.add(k);
      return [...keys];
    },
    async deleteKey(key) {
      jsonMap.delete(key);
      binMap.delete(key);
    },
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export function createNdaVaultHandler({
  adapter,
  adminKey = "",
  siteOrigin = "https://custombuildstudio.ca",
  ownerEmail = "custombuildstudio@gmail.com",
  sendEmail = null,
  pushToPaperless = null,
}) {
  const isAdminRequest = (request) =>
    adminKey.length >= 24 && safeEqual(requestAdminKey(request, adminKey), adminKey);

  const checkSameOrigin = (request) => {
    const reqOrigin = request.headers.get("origin");
    if (!reqOrigin) return true; // non-browser / direct test call
    return reqOrigin === new URL(request.url).origin;
  };

  return async function handleNdaRequest(request) {
    const url = new URL(request.url);
    const action = url.searchParams.get("action") || "";
    const origin = url.origin || siteOrigin;

    try {
      // ================================================================
      // ADMIN ENDPOINTS (authenticated via existing cbs_admin session)
      // ================================================================
      if (action === "admin_list" && request.method === "GET") {
        if (!isAdminRequest(request)) {
          return jsonResponse({ error: "Studio administrator sign-in required." }, 401);
        }

        const profileRec = await adapter.getJSON("profile/studio");
        const keys = await adapter.listKeys("envelope/");
        const metaKeys = keys.filter((k) => k.endsWith("/meta"));
        const envelopes = [];

        for (const key of metaKeys) {
          const rec = await adapter.getJSON(key);
          if (!rec?.data) continue;
          const m = rec.data;
          envelopes.push({
            id: m.id,
            status: m.status,
            createdAt: m.createdAt,
            executedAt: m.executedAt || null,
            voidedAt: m.voidedAt || null,
            filename: m.filename || null,
            partyBName: m.form?.partyBName || "",
            partyBContact: m.form?.partyBContact || m.form?.partyBPrintedName || "",
            partyBEmail: m.form?.partyBEmail || "",
            projectRef: m.form?.projectRef || "",
            protections: protectionLabels(m.form || {}),
            specialTerms: m.form?.specialTerms || "",
            signingUrl: m.signingUrl || "",
            paperlessSynced: Boolean(m.paperlessSynced),
            studioEmailSent: Boolean(m.studioEmailSent),
            clientEmailSent: Boolean(m.clientEmailSent),
            inviteEmailSent: Boolean(m.inviteEmailSent),
          });
        }

        envelopes.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return jsonResponse({
          profile: profileRec?.data || null,
          envelopes,
          emailConfigured: Boolean(sendEmail),
          paperlessConfigured: Boolean(pushToPaperless),
        });
      }

      if (action === "admin_save_profile" && request.method === "POST") {
        if (!checkSameOrigin(request)) {
          return jsonResponse({ error: "Request origin not allowed." }, 403);
        }
        if (!isAdminRequest(request)) {
          return jsonResponse({ error: "Studio administrator sign-in required." }, 401);
        }
        const body = await request.json();
        const sigBuf = body.sigPngBase64
          ? decodeBase64Checked(body.sigPngBase64, MAX_SIG_PNG_BYTES, "Studio signature image")
          : null;
        if (sigBuf && !isPngBuffer(sigBuf)) {
          return jsonResponse({ error: "Studio signature must be a PNG image." }, 400);
        }
        const existing = (await adapter.getJSON("profile/studio"))?.data || {};
        const profile = {
          printedName: sanitizeText(body.printedName ?? existing.printedName ?? "", 120),
          title: sanitizeText(body.title ?? existing.title ?? "Owner / Principal", 120),
          legalEntity: sanitizeText(
            body.legalEntity ?? existing.legalEntity ?? "Custom Build Studio (AB Sole Prop.)",
            160,
          ),
          email: sanitizeText(body.email ?? existing.email ?? ownerEmail, 160),
          phone: sanitizeText(body.phone ?? existing.phone ?? "780-203-0081", 40),
          initials: sanitizeText(body.initials ?? existing.initials ?? "", 8),
          sigPngBase64: sigBuf ? sigBuf.toString("base64") : existing.sigPngBase64 || "",
          updatedAt: new Date().toISOString(),
        };
        await adapter.setJSON("profile/studio", profile);
        return jsonResponse({ saved: true, profile });
      }

      if (action === "admin_create" && request.method === "POST") {
        if (!checkSameOrigin(request)) {
          return jsonResponse({ error: "Request origin not allowed." }, 403);
        }
        if (!isAdminRequest(request)) {
          return jsonResponse({ error: "Studio administrator sign-in required." }, 401);
        }

        const body = await request.json();
        const sigBuf = decodeBase64Checked(
          body.partyASigBase64,
          MAX_SIG_PNG_BYTES,
          "Party A signature",
        );
        if (!sigBuf || !isPngBuffer(sigBuf)) {
          return jsonResponse(
            { error: "Draw or select Custom Build Studio's Party A signature first." },
            400,
          );
        }

        const form = sanitizeForm(body.form || {});
        if (!form.partyAPrintedName) {
          return jsonResponse({ error: "Enter Party A Printed Name before creating the link." }, 400);
        }

        const id = randomUUID();
        const token = randomBytes(24).toString("base64url");
        const tokenHash = sha256(token);
        const signingUrl = `${origin}/nda/?id=${id}&t=${token}`;
        const nowIso = new Date().toISOString();

        // Optionally email the signing link directly to the customer
        let inviteEmailSent = false;
        let inviteEmailError = "";
        if (body.sendInviteEmail && form.partyBEmail && sendEmail) {
          try {
            const clientLabel = form.partyBContact || form.partyBName || "there";
            const projText = form.projectRef ? ` (${form.projectRef})` : "";
            await sendEmail({
              to: [form.partyBEmail],
              replyTo: ownerEmail,
              subject: `Mutual NDA ready to sign — Custom Build Studio${projText}`,
              text: [
                `Hi ${clientLabel},`,
                ``,
                `Custom Build Studio has prepared and signed our 3-page Mutual Non-Disclosure Agreement (CBS-MNDA-2027.2)${projText}.`,
                ``,
                `Review and add your signature on iPad, phone, or desktop here:`,
                signingUrl,
                ``,
                `Once you sign, the fully executed 3-page PDF downloads to your device immediately and a copy is saved for both parties.`,
                ``,
                `Best,`,
                `${form.partyAPrintedName}`,
                `Custom Build Studio · Edmonton, AB · ${form.partyAPhone}`,
                `https://custombuildstudio.ca`,
              ].join("\n"),
            });
            inviteEmailSent = true;
          } catch (err) {
            inviteEmailError = err instanceof Error ? err.message : "Email send failed";
          }
        }

        const envelope = {
          id,
          tokenHash,
          signingUrl,
          status: "pending_client",
          createdAt: nowIso,
          executedAt: null,
          voidedAt: null,
          filename: null,
          partyASigBase64: sigBuf.toString("base64"),
          form,
          paperlessSynced: false,
          paperlessError: "",
          studioEmailSent: false,
          clientEmailSent: false,
          inviteEmailSent,
        };

        await adapter.setJSON(`envelope/${id}/meta`, envelope, { onlyIfNew: true });

        // Optionally persist Party A profile for faster next send
        if (body.saveStudioProfile) {
          await adapter.setJSON("profile/studio", {
            printedName: form.partyAPrintedName,
            title: form.partyATitle,
            legalEntity: form.partyALegalEntity,
            email: form.partyAEmail,
            phone: form.partyAPhone,
            initials: form.initA,
            sigPngBase64: sigBuf.toString("base64"),
            updatedAt: nowIso,
          });
        }

        return jsonResponse(
          {
            id,
            signingUrl,
            status: envelope.status,
            inviteEmailSent,
            inviteEmailError,
          },
          201,
        );
      }

      if (action === "admin_void" && request.method === "POST") {
        if (!checkSameOrigin(request)) {
          return jsonResponse({ error: "Request origin not allowed." }, 403);
        }
        if (!isAdminRequest(request)) {
          return jsonResponse({ error: "Studio administrator sign-in required." }, 401);
        }
        const body = await request.json();
        const id = String(body.id || "");
        if (!UUID_RE.test(id)) return jsonResponse({ error: "Invalid envelope ID." }, 400);
        const rec = await adapter.getJSON(`envelope/${id}/meta`);
        if (!rec?.data) return jsonResponse({ error: "NDA envelope not found." }, 404);

        if (body.hardDelete) {
          await adapter.deleteKey(`envelope/${id}/meta`);
          await adapter.deleteKey(`envelope/${id}/executed.pdf`);
          return jsonResponse({ deleted: true, id });
        }

        if (rec.data.status === "executed") {
          return jsonResponse({ error: "Executed NDAs cannot be voided." }, 409);
        }

        const updated = {
          ...rec.data,
          status: "voided",
          voidedAt: new Date().toISOString(),
        };
        await adapter.setJSON(`envelope/${id}/meta`, updated, { onlyIfMatch: rec.etag });
        return jsonResponse({ voided: true, id });
      }

      if (action === "admin_download" && request.method === "GET") {
        if (!isAdminRequest(request)) {
          return jsonResponse({ error: "Studio administrator sign-in required." }, 401);
        }
        const id = url.searchParams.get("id") || "";
        if (!UUID_RE.test(id)) return jsonResponse({ error: "Invalid envelope ID." }, 400);
        const rec = await adapter.getJSON(`envelope/${id}/meta`);
        if (!rec?.data || rec.data.status !== "executed") {
          return jsonResponse({ error: "Executed PDF not found." }, 404);
        }
        const pdfBytes = await adapter.getBinary(`envelope/${id}/executed.pdf`);
        if (!pdfBytes) return jsonResponse({ error: "Executed PDF file missing." }, 404);
        const fname = sanitizeFilename(rec.data.filename);
        return new Response(pdfBytes, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${fname}"`,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      // ================================================================
      // PUBLIC CLIENT SIGNING ENDPOINTS (authorized via secret ?id=&t=)
      // ================================================================
      const id = url.searchParams.get("id") || "";
      const token = url.searchParams.get("t") || "";
      if (!UUID_RE.test(id) || token.length < 16) {
        return jsonResponse({ error: "This NDA link is invalid or incomplete." }, 404);
      }

      const rec = await adapter.getJSON(`envelope/${id}/meta`);
      if (!rec?.data || !safeEqual(rec.data.tokenHash, sha256(token))) {
        return jsonResponse({ error: "This NDA link is invalid or has expired." }, 404);
      }

      const meta = rec.data;

      if (action === "envelope" && request.method === "GET") {
        if (meta.status === "voided") {
          return jsonResponse(
            {
              error:
                "This NDA link was cancelled by Custom Build Studio. Reach out to custombuildstudio@gmail.com if you need a fresh link.",
              status: "voided",
            },
            410,
          );
        }
        return jsonResponse({
          id: meta.id,
          status: meta.status,
          createdAt: meta.createdAt,
          executedAt: meta.executedAt || null,
          filename: meta.filename || null,
          partyASigBase64: meta.partyASigBase64,
          form: meta.form,
        });
      }

      if (action === "download" && request.method === "GET") {
        if (meta.status !== "executed") {
          return jsonResponse({ error: "This NDA has not been completed yet." }, 404);
        }
        const pdfBytes = await adapter.getBinary(`envelope/${id}/executed.pdf`);
        if (!pdfBytes) return jsonResponse({ error: "Executed PDF not found." }, 404);
        const fname = sanitizeFilename(meta.filename);
        return new Response(pdfBytes, {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${fname}"`,
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      if (action === "complete" && request.method === "POST") {
        if (!checkSameOrigin(request)) {
          return jsonResponse({ error: "Request origin not allowed." }, 403);
        }
        if (meta.status === "voided") {
          return jsonResponse({ error: "This NDA link has been cancelled." }, 410);
        }
        if (meta.status === "executed") {
          return jsonResponse(
            {
              error: "This NDA has already been signed and locked.",
              status: "executed",
              filename: meta.filename,
            },
            409,
          );
        }

        const body = await request.json();
        const pdfBuf = decodeBase64Checked(body.pdfBase64, MAX_PDF_BYTES, "Executed NDA PDF");
        if (!pdfBuf || !isPdfBuffer(pdfBuf)) {
          return jsonResponse({ error: "Submitted file is not a valid PDF." }, 400);
        }

        const clientFields = sanitizeForm({
          ...meta.form,
          // Preserve Studio's locked Party A details, terms, protections, and Special Terms;
          // allow the client to update/confirm only Party B fields & Party B initials.
          partyBName: body.partyB?.partyBName ?? meta.form.partyBName,
          partyBEntityType: body.partyB?.partyBEntityType ?? meta.form.partyBEntityType,
          partyBAddress: body.partyB?.partyBAddress ?? meta.form.partyBAddress,
          partyBContact: body.partyB?.partyBContact ?? meta.form.partyBContact,
          partyBEmail: body.partyB?.partyBEmail ?? meta.form.partyBEmail,
          partyBPhone: body.partyB?.partyBPhone ?? meta.form.partyBPhone,
          partyBEmailPhone: [
            body.partyB?.partyBEmail ?? meta.form.partyBEmail,
            body.partyB?.partyBPhone ?? meta.form.partyBPhone,
          ]
            .filter(Boolean)
            .join(" · "),
          partyBWebsite: body.partyB?.partyBWebsite ?? meta.form.partyBWebsite,
          partyBPrintedName:
            body.partyB?.partyBPrintedName ||
            body.partyB?.partyBContact ||
            meta.form.partyBContact,
          partyBTitle: body.partyB?.partyBTitle ?? meta.form.partyBTitle,
          partyBLegalEntity:
            body.partyB?.partyBLegalEntity ||
            body.partyB?.partyBName ||
            meta.form.partyBName,
          partyBDate: body.partyB?.partyBDate || new Date().toISOString().slice(0, 10),
          initB: body.partyB?.initB ?? meta.form.initB,
        });

        if (!clientFields.partyBName || !clientFields.partyBContact || !clientFields.partyBEmail) {
          return jsonResponse(
            { error: "Party B Legal Name, Primary Contact, and Notice Email are required." },
            400,
          );
        }

        const filename = sanitizeFilename(
          body.filename,
          `${clientFields.partyBDate}_CBS-MNDA_Fully_Executed.pdf`,
        );
        const executedAt = new Date().toISOString();

        // Store the binary PDF first, then atomically lock the metadata with optimistic concurrency
        await adapter.setBinary(`envelope/${id}/executed.pdf`, pdfBuf, {
          filename,
          executedAt,
        });

        const nextMeta = {
          ...meta,
          status: "executed",
          executedAt,
          filename,
          form: clientFields,
        };

        const lockResult = await adapter.setJSON(`envelope/${id}/meta`, nextMeta, {
          onlyIfMatch: rec.etag,
        });
        if (lockResult && lockResult.modified === false) {
          return jsonResponse(
            { error: "This NDA was just completed in another window. Refresh to download." },
            409,
          );
        }

        // Fire-and-await email notifications & optional Paperless-ngx push (errors never roll back the saved PDF)
        const pdfBase64 = pdfBuf.toString("base64");
        const protections = protectionLabels(clientFields);
        const protectionsLine = protections.length ? protections.join(", ") : "Standard terms only";
        const clientDisplay = clientFields.partyBName;

        let studioEmailSent = false;
        let clientEmailSent = false;
        let paperlessSynced = false;
        let paperlessError = "";

        if (sendEmail) {
          // 1. Email Studio owner with executed PDF attached
          try {
            await sendEmail({
              to: [ownerEmail],
              replyTo: clientFields.partyBEmail,
              subject: `Signed Mutual NDA Executed — ${clientDisplay}${clientFields.projectRef ? ` (${clientFields.projectRef})` : ""}`,
              text: [
                `A Mutual NDA (CBS-MNDA-2027.2) has been signed by the client and saved to your Studio NDA Vault.`,
                ``,
                `Client (Party B): ${clientDisplay}`,
                `Signer: ${clientFields.partyBPrintedName}${clientFields.partyBTitle ? `, ${clientFields.partyBTitle}` : ""}`,
                `Email: ${clientFields.partyBEmail}${clientFields.partyBPhone ? ` · ${clientFields.partyBPhone}` : ""}`,
                clientFields.projectRef ? `Project / RFQ Ref: ${clientFields.projectRef}` : "",
                `Active Protections: ${protectionsLine}`,
                clientFields.specialTerms ? `Special Terms: ${clientFields.specialTerms}` : "",
                `Executed At: ${executedAt}`,
                `Filename: ${filename}`,
                ``,
                `The fully executed 3-page PDF is attached to this email and saved in your Studio Control Panel:`,
                `${origin}/shop/admin?tab=nda`,
              ]
                .filter(Boolean)
                .join("\n"),
              attachments: [{ filename, content: pdfBase64 }],
            });
            studioEmailSent = true;
          } catch {
            // Keep saved PDF intact even if email provider blips
          }

          // 2. Email copy to the customer with executed PDF attached
          try {
            await sendEmail({
              to: [clientFields.partyBEmail],
              replyTo: ownerEmail,
              subject: `Copy of Executed Mutual NDA — Custom Build Studio${clientFields.projectRef ? ` (${clientFields.projectRef})` : ""}`,
              text: [
                `Hi ${clientFields.partyBContact || clientDisplay},`,
                ``,
                `Thank you for signing our Mutual Non-Disclosure Agreement (CBS-MNDA-2027.2).`,
                ``,
                `Your fully executed 3-page PDF (signed by both Custom Build Studio and ${clientDisplay}) is attached for your records. You can also re-download it anytime from your signing link.`,
                ``,
                `Ready to send your CAD files or drawings? Submit them securely on our quote form:`,
                `${origin}/contact?from=nda`,
                ``,
                `Best,`,
                `Custom Build Studio · Edmonton, AB · ${clientFields.partyAPhone}`,
                `https://custombuildstudio.ca`,
              ].join("\n"),
              attachments: [{ filename, content: pdfBase64 }],
            });
            clientEmailSent = true;
          } catch {
            // Non-fatal
          }
        }

        if (pushToPaperless) {
          try {
            await pushToPaperless({
              pdfBytes: pdfBuf,
              filename,
              title: `${clientFields.partyBDate} Mutual NDA - ${clientDisplay} (Fully Executed)`,
              createdDate: clientFields.partyBDate,
              correspondent: clientDisplay,
              tags: ["NDA", "Mutual NDA", "CBS-MNDA-2027.2", "Fully Executed", ...protections],
            });
            paperlessSynced = true;
          } catch (err) {
            paperlessError = err instanceof Error ? err.message : "Paperless-ngx sync failed";
          }
        }

        // Persist delivery flags cleanly
        if (studioEmailSent || clientEmailSent || paperlessSynced || paperlessError) {
          await adapter.setJSON(`envelope/${id}/meta`, {
            ...nextMeta,
            studioEmailSent,
            clientEmailSent,
            paperlessSynced,
            paperlessError,
          });
        }

        return jsonResponse({
          completed: true,
          id,
          status: "executed",
          filename,
          executedAt,
          studioEmailSent,
          clientEmailSent,
          paperlessSynced,
        });
      }

      return jsonResponse({ error: "Unsupported NDA action." }, 400);
    } catch (err) {
      const status = Number(err?.status) || 500;
      const message =
        status < 500 && err instanceof Error
          ? err.message
          : "Could not process the NDA request. Please try again.";
      return jsonResponse({ error: message }, status);
    }
  };
}
