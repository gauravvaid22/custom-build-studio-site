import { getStore } from "@netlify/blobs";
import { createBlobNdaAdapter, createNdaVaultHandler } from "../../commerce/nda-vault.mjs";

function makeResendSender() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  const from =
    process.env.ORDER_FROM_EMAIL?.trim() ||
    process.env.SHOP_EMAIL_FROM?.trim() ||
    "Custom Build Studio <orders@custombuildstudio.ca>";

  return async ({ to, replyTo, subject, text, attachments }) => {
    const payload = {
      from,
      to,
      subject,
      text,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(attachments?.length ? { attachments } : {}),
    };
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Resend HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }
  };
}

function makePaperlessPusher() {
  const baseUrl = process.env.PAPERLESS_API_URL?.trim().replace(/\/+$/, "");
  const token = process.env.PAPERLESS_API_TOKEN?.trim();
  if (!baseUrl || !token) return null;

  return async ({ pdfBytes, filename, title, createdDate }) => {
    const form = new FormData();
    form.append("document", new Blob([pdfBytes], { type: "application/pdf" }), filename);
    if (title) form.append("title", title);
    if (createdDate) form.append("created", createdDate);

    const res = await fetch(`${baseUrl}/api/documents/post_document/`, {
      method: "POST",
      headers: {
        Authorization: `Token ${token}`,
      },
      body: form,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Paperless-ngx HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }
  };
}

export default async (request, context) => {
  const deployContext = context?.deploy?.context || process.env.CONTEXT;
  const production = deployContext === "production";
  const store = getStore({
    name: production
      ? "nda-vault-v1"
      : `nda-vault-preview-${context?.deploy?.id || process.env.DEPLOY_ID || "local"}`,
    consistency: "strong",
  });

  const handler = createNdaVaultHandler({
    adapter: createBlobNdaAdapter(store),
    adminKey: process.env.SHOP_ADMIN_KEY || "",
    siteOrigin: "https://custombuildstudio.ca",
    ownerEmail: process.env.ORDER_NOTIFY_EMAIL?.trim() || "custombuildstudio@gmail.com",
    sendEmail: production ? makeResendSender() : null,
    pushToPaperless: production ? makePaperlessPusher() : null,
  });

  return handler(request);
};
