import { business, reviewSummary as defaultReviewSummary } from "../data/business";

export type PublicReview = {
  id: string;
  reviewType: "product" | "studio";
  productId: string;
  productName: string;
  rating: number;
  authorName: string;
  city: string;
  text: string;
  photos: string[];
  verifiedBuyer: boolean;
  createdAt: string;
};

export type AdminReview = PublicReview & {
  orderRef: string;
  status: "pending" | "approved" | "hidden";
  updatedAt?: string;
};

export type ReviewAggregate = {
  count: number;
  average: number;
  formatted: string;
};

export type LiveReviewSummary = {
  rating: string;
  googleCount: number;
  etsyCount: number;
  websiteCount: number;
  totalCount: number;
  googleReviewUrl: string;
};

export type PublicReviewsResponse = {
  productId: string;
  reviews: PublicReview[];
  aggregate: ReviewAggregate;
  summary: LiveReviewSummary;
};

export const FALLBACK_SUMMARY: LiveReviewSummary = {
  rating: defaultReviewSummary.rating,
  googleCount: defaultReviewSummary.googleCount,
  etsyCount: defaultReviewSummary.etsyCount,
  websiteCount: 0,
  totalCount: defaultReviewSummary.totalCount,
  googleReviewUrl: business.googleReviewUrl || business.googleProfile,
};

export function reviewPhotoUrl(key: string) {
  return `/.netlify/functions/shop-reviews?photo=${encodeURIComponent(key)}`;
}

export async function fetchPublicReviews(
  productId = "",
  signal?: AbortSignal,
): Promise<PublicReviewsResponse | null> {
  try {
    const query = productId ? `?productId=${encodeURIComponent(productId)}` : "";
    const res = await fetch(`/.netlify/functions/shop-reviews${query}`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as PublicReviewsResponse;
  } catch {
    return null;
  }
}

export function matchCatalogProductId<
  T extends { id: string; variantOf?: string; variants?: ReadonlyArray<{ id: string }> },
>(rawParam: string, catalog: ReadonlyArray<T>): string {
  const clean = rawParam.trim().toLowerCase();
  if (!clean) return "";
  const stripped = clean.replace(/-pickup$/i, "");
  for (const item of catalog) {
    const id = item.id.toLowerCase();
    if (id === clean || id === stripped) {
      return item.variantOf || item.id;
    }
    if (item.variants) {
      for (const v of item.variants) {
        const vid = v.id.toLowerCase();
        if (vid === clean || vid === stripped) {
          return item.variantOf || item.id;
        }
      }
    }
  }
  return "";
}

/**
 * Resizes and compresses a buyer's phone photo (including iOS Safari HEIC)
 * in the browser to a lightweight JPEG (~100-220 KB, max 1200px) so mobile
 * uploads are fast and display reliably on every browser.
 */
export async function compressReviewPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error("Please select an image file (JPG, PNG, WebP, or HEIC).");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read this image. Try a JPG or PNG photo."));
      el.src = objectUrl;
    });
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser image processing is unavailable.");
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.82, 0.68, 0.52]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      // Base64 length ~ 4/3 * bytes
      if (dataUrl.length <= 620_000) {
        return dataUrl;
      }
    }
    throw new Error("Photo is still too large after compression. Please choose a smaller photo.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatReviewDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}
