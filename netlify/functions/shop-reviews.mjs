import { getStore } from "@netlify/blobs";
import catalog from "../../commerce/products.json" with { type: "json" };
import {
  createBlobReviewsAdapter,
  createReviewsHandler,
  createReviewsService,
} from "../../commerce/reviews-store.mjs";

async function notifyOwnerNewReview(review) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.ORDER_NOTIFY_EMAIL?.trim() || "custombuildstudio@gmail.com";
  const from = process.env.ORDER_FROM_EMAIL?.trim() || "Custom Build Studio <orders@custombuildstudio.ca>";
  if (!apiKey) return;
  const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
  const subject = `New ${review.rating}★ review pending approval${review.productName ? ` — ${review.productName}` : ""}`;
  const text = [
    `New customer review submitted on custombuildstudio.ca/review`,
    ``,
    `Rating: ${stars} (${review.rating}/5)`,
    `Name: ${review.authorName}${review.city ? ` (${review.city})` : ""}`,
    review.productName ? `Product: ${review.productName}` : `Type: Studio / Custom Job`,
    review.orderRef ? `Order #: ${review.orderRef}` : "",
    review.photos?.length ? `Photos attached: ${review.photos.length}` : "",
    ``,
    `Review:`,
    `"${review.text}"`,
    ``,
    `Approve or hide it in Studio Control Panel:`,
    `https://custombuildstudio.ca/shop/admin`,
  ]
    .filter(Boolean)
    .join("\n");
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
  });
}

export default async (request, context) => {
  const deployContext = context?.deploy?.context || process.env.CONTEXT;
  const production = deployContext === "production";
  const store = getStore({
    name: production
      ? "shop-reviews-v1"
      : `shop-reviews-preview-${context?.deploy?.id || process.env.DEPLOY_ID || "local"}`,
    consistency: "strong",
  });
  const service = createReviewsService({
    adapter: createBlobReviewsAdapter(store),
    adminKey: process.env.SHOP_ADMIN_KEY || "",
    catalog,
    onNewReview: notifyOwnerNewReview,
  });
  const handle = createReviewsHandler(service);
  return handle(request);
};
