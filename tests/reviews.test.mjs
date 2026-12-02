import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  computeAggregate,
  createFileReviewsAdapter,
  createReviewsHandler,
  createReviewsService,
  normalizeSkuToProductId,
} from "../commerce/reviews-store.mjs";

const ADMIN_KEY = "test-admin-key-at-least-32-chars-long-123456";
const SAMPLE_CATALOG = [
  { id: "endless-swirling-tree", name: "Spiral Tabletop Christmas Tree" },
  {
    id: "lithophane-table-lamp",
    name: "Personalized Photo Table Lamp",
    variants: [{ id: "lithophane-table-lamp-standard", sku: "LITH-STD" }],
  },
];

// 1x1 JPEG data URL
const TINY_JPEG_DATA_URL =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";

test("normalizeSkuToProductId strips -pickup and matches variants", () => {
  assert.equal(normalizeSkuToProductId("endless-swirling-tree-pickup", SAMPLE_CATALOG), "endless-swirling-tree");
  assert.equal(normalizeSkuToProductId("ENDLESS-SWIRLING-TREE", SAMPLE_CATALOG), "endless-swirling-tree");
  assert.equal(normalizeSkuToProductId("lith-std-pickup", SAMPLE_CATALOG), "lithophane-table-lamp");
  assert.equal(normalizeSkuToProductId("unknown-item", SAMPLE_CATALOG), "");
});

test("end-to-end review lifecycle: submit, spam filter, photo privacy, moderation, summary, delete", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cbs-reviews-test-"));
  try {
    const adapter = createFileReviewsAdapter(join(dir, "reviews.json"));
    const service = createReviewsService({
      adapter,
      adminKey: ADMIN_KEY,
      catalog: SAMPLE_CATALOG,
    });
    const handler = createReviewsHandler(service);
    const origin = "http://127.0.0.1:4180";

    // 1. Honeypot spam is silently accepted without being stored
    const spamRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin },
        body: JSON.stringify({
          rating: 5,
          text: "Buy cheap spam links!",
          authorName: "Bot",
          website: "https://spam.example",
          startedAt: Date.now() - 5000,
        }),
      }),
    );
    assert.equal(spamRes.status, 201);
    const afterSpam = await service.adminList();
    assert.equal(afterSpam.counts.total, 0);

    // 2. Real customer submission with photo & -pickup SKU
    const submitRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin },
        body: JSON.stringify({
          productId: "endless-swirling-tree-pickup",
          rating: 5,
          text: "Super crisp print quality and looked amazing on our table!",
          authorName: "Sarah",
          city: "Edmonton, AB",
          orderRef: "#1042",
          photos: [TINY_JPEG_DATA_URL],
          startedAt: Date.now() - 5000,
        }),
      }),
    );
    assert.equal(submitRes.status, 201);
    const submitted = await submitRes.json();
    assert.equal(submitted.ok, true);
    assert.equal(submitted.status, "pending");

    // 3. Not public yet while pending
    const publicPending = await (
      await handler(new Request(`${origin}/.netlify/functions/shop-reviews?productId=endless-swirling-tree`))
    ).json();
    assert.equal(publicPending.reviews.length, 0);
    assert.equal(publicPending.aggregate.count, 0);

    // 4. Unauthenticated admin list is rejected
    const unauthRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?action=admin-list`, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin },
        body: "{}",
      }),
    );
    assert.equal(unauthRes.status, 401);

    // 5. Authenticated admin list sees pending review and its photo
    const adminListRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?action=admin-list`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
          origin,
        },
        body: "{}",
      }),
    );
    assert.equal(adminListRes.status, 200);
    const adminData = await adminListRes.json();
    assert.equal(adminData.counts.pending, 1);
    const photoKey = adminData.reviews[0].photos[0];
    assert.ok(photoKey);

    // Photo is hidden from public while pending, visible to admin
    const publicPhotoPending = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?photo=${encodeURIComponent(photoKey)}`),
    );
    assert.equal(publicPhotoPending.status, 404);
    const adminPhotoPending = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?photo=${encodeURIComponent(photoKey)}`, {
        headers: { Authorization: `Bearer ${ADMIN_KEY}` },
      }),
    );
    assert.equal(adminPhotoPending.status, 200);

    // 6. Admin approves & marks Verified Buyer
    const approveRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?action=admin-update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
          origin,
        },
        body: JSON.stringify({ id: submitted.id, status: "approved", verifiedBuyer: true }),
      }),
    );
    assert.equal(approveRes.status, 200);

    // 7. Now visible publicly with photo & aggregate rating
    const publicApproved = await (
      await handler(new Request(`${origin}/.netlify/functions/shop-reviews?productId=endless-swirling-tree`))
    ).json();
    assert.equal(publicApproved.reviews.length, 1);
    assert.equal(publicApproved.reviews[0].verifiedBuyer, true);
    assert.equal(publicApproved.reviews[0].productId, "endless-swirling-tree");
    assert.equal(publicApproved.aggregate.count, 1);
    assert.equal(publicApproved.aggregate.formatted, "5.0");

    const publicPhotoApproved = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?photo=${encodeURIComponent(photoKey)}`),
    );
    assert.equal(publicPhotoApproved.status, 200);

    // 8. Admin updates Google review count & direct review URL
    const summaryRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?action=admin-summary`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
          origin,
        },
        body: JSON.stringify({
          googleCount: 25,
          etsyCount: 6,
          rating: 5.0,
          googleReviewUrl: "https://g.page/r/example/review",
        }),
      }),
    );
    assert.equal(summaryRes.status, 200);
    const publicAfterSummary = await (
      await handler(new Request(`${origin}/.netlify/functions/shop-reviews`))
    ).json();
    assert.equal(publicAfterSummary.summary.googleCount, 25);
    assert.equal(publicAfterSummary.summary.totalCount, 32); // 25 + 6 + 1 website review
    assert.equal(publicAfterSummary.summary.googleReviewUrl, "https://g.page/r/example/review");

    // 9. Admin deletes review & cleans up photo
    const deleteRes = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?action=admin-delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${ADMIN_KEY}`,
          origin,
        },
        body: JSON.stringify({ id: submitted.id }),
      }),
    );
    assert.equal(deleteRes.status, 200);
    const photoAfterDelete = await handler(
      new Request(`${origin}/.netlify/functions/shop-reviews?photo=${encodeURIComponent(photoKey)}`),
    );
    assert.equal(photoAfterDelete.status, 404);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("computeAggregate averages only approved reviews", () => {
  const agg = computeAggregate([
    { status: "approved", rating: 5 },
    { status: "approved", rating: 4 },
    { status: "pending", rating: 1 },
  ]);
  assert.equal(agg.count, 2);
  assert.equal(agg.formatted, "4.5");
});
