import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryNdaAdapter, createNdaVaultHandler } from "../commerce/nda-vault.mjs";
import { sessionCookie } from "../commerce/admin-session.mjs";

const ADMIN_KEY = "a".repeat(40);
const ORIGIN = "https://custombuildstudio.ca";
const SAMPLE_PNG_B64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]).toString("base64");
const SAMPLE_PDF_B64 = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF").toString("base64");

function makeAdminCookieHeader() {
  const full = sessionCookie(ADMIN_KEY, Date.now(), true);
  return full.split(";")[0];
}

test("Studio-First NDA Vault full lifecycle, auth, token isolation, email & Paperless hooks", async () => {
  const adapter = createMemoryNdaAdapter();
  const sentEmails = [];
  const paperlessUploads = [];

  const handler = createNdaVaultHandler({
    adapter,
    adminKey: ADMIN_KEY,
    siteOrigin: ORIGIN,
    ownerEmail: "custombuildstudio@gmail.com",
    sendEmail: async (payload) => {
      sentEmails.push(payload);
    },
    pushToPaperless: async (payload) => {
      paperlessUploads.push(payload);
    },
  });

  // 1. Unauthenticated admin_list is rejected
  const unauthRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=admin_list`),
  );
  assert.equal(unauthRes.status, 401);

  // 2. Authenticated admin creates pre-signed NDA envelope + sends invite email + saves Studio profile
  const createRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=admin_create`, {
      method: "POST",
      headers: {
        Origin: ORIGIN,
        Cookie: makeAdminCookieHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        partyASigBase64: SAMPLE_PNG_B64,
        saveStudioProfile: true,
        sendInviteEmail: true,
        form: {
          partyAPrintedName: "Gary - Custom Build Studio",
          partyATitle: "Owner / Principal",
          partyADate: "2027-01-02",
          initA: "CBS",
          partyBName: "Northstar Robotics Inc.",
          partyBContact: "Alex Rivera",
          partyBEmail: "alex@northstar.example",
          projectRef: "LiDAR Mount Gen-4",
          optNoPortfolio: true,
          optNoAi: true,
          specialTerms: "Pre-approved anodizer: Edmonton Finishing Ltd.",
        },
      }),
    }),
  );
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert(created.id, "Envelope ID returned");
  assert(created.signingUrl.startsWith(`${ORIGIN}/nda/?id=`), "Signing URL returned");
  assert.equal(created.inviteEmailSent, true, "Invite email sent to client");
  assert.equal(sentEmails.length, 1);
  assert.equal(sentEmails[0].to[0], "alex@northstar.example");

  const parsedUrl = new URL(created.signingUrl);
  const id = parsedUrl.searchParams.get("id");
  const token = parsedUrl.searchParams.get("t");

  // 3. Bad token cannot read envelope
  const badTokRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=envelope&id=${id}&t=wrong_token_1234567890`),
  );
  assert.equal(badTokRes.status, 404);

  // 4. Client opens link with valid token and receives pre-signed Party A signature + terms
  const envRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=envelope&id=${id}&t=${token}`),
  );
  assert.equal(envRes.status, 200);
  const env = await envRes.json();
  assert.equal(env.status, "pending_client");
  assert.equal(env.partyASigBase64, SAMPLE_PNG_B64);
  assert.equal(env.form.partyAPrintedName, "Gary - Custom Build Studio");
  assert.equal(env.form.optNoPortfolio, true);

  // 5. Reject non-PDF submission on complete
  const badPdfRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=complete&id=${id}&t=${token}`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        pdfBase64: Buffer.from("not a pdf").toString("base64"),
        filename: "test.pdf",
        partyB: { partyBName: "Northstar Robotics Inc.", partyBContact: "Alex Rivera", partyBEmail: "alex@northstar.example" },
      }),
    }),
  );
  assert.equal(badPdfRes.status, 400);

  // 6. Client completes signing -> saves PDF, locks envelope, emails Studio + Client, pushes Paperless-ngx
  const completeRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=complete&id=${id}&t=${token}`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        pdfBase64: SAMPLE_PDF_B64,
        filename: "2027-01-02_CBS-MNDA_Northstar_Robotics_Inc_Fully_Executed.pdf",
        partyB: {
          partyBName: "Northstar Robotics Inc.",
          partyBContact: "Alex Rivera",
          partyBEmail: "alex@northstar.example",
          partyBPhone: "780-555-0194",
          partyBTitle: "VP Engineering",
          partyBDate: "2027-01-02",
        },
      }),
    }),
  );
  assert.equal(completeRes.status, 200);
  const completed = await completeRes.json();
  assert.equal(completed.status, "executed");
  assert.equal(completed.studioEmailSent, true);
  assert.equal(completed.clientEmailSent, true);
  assert.equal(completed.paperlessSynced, true);
  assert.equal(sentEmails.length, 3); // 1 invite + 1 studio executed + 1 client executed
  assert.equal(sentEmails[1].attachments[0].filename, "2027-01-02_CBS-MNDA_Northstar_Robotics_Inc_Fully_Executed.pdf");
  assert.equal(sentEmails[2].to[0], "alex@northstar.example");
  assert.equal(paperlessUploads.length, 1);

  // 7. Double-signing attempt is rejected with 409 Conflict
  const doubleRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=complete&id=${id}&t=${token}`, {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify({
        pdfBase64: SAMPLE_PDF_B64,
        filename: "retry.pdf",
        partyB: { partyBName: "Hacker", partyBContact: "X", partyBEmail: "x@x.com" },
      }),
    }),
  );
  assert.equal(doubleRes.status, 409);

  // 8. Client and Admin can both download exact stored PDF bytes
  const clientDl = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=download&id=${id}&t=${token}`),
  );
  assert.equal(clientDl.status, 200);
  assert.equal(clientDl.headers.get("Content-Type"), "application/pdf");
  const dlBytes = Buffer.from(await clientDl.arrayBuffer()).toString("base64");
  assert.equal(dlBytes, SAMPLE_PDF_B64);

  const adminDl = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=admin_download&id=${id}`, {
      headers: { Cookie: makeAdminCookieHeader() },
    }),
  );
  assert.equal(adminDl.status, 200);

  // 9. Admin list returns executed envelope AND saved Studio profile
  const listRes = await handler(
    new Request(`${ORIGIN}/.netlify/functions/nda?action=admin_list`, {
      headers: { Cookie: makeAdminCookieHeader() },
    }),
  );
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.envelopes.length, 1);
  assert.equal(listData.envelopes[0].status, "executed");
  assert.equal(listData.envelopes[0].paperlessSynced, true);
  assert.equal(listData.profile.printedName, "Gary - Custom Build Studio");
  assert.equal(listData.profile.sigPngBase64, SAMPLE_PNG_B64);
});
