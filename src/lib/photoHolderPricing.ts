export const PHOTO_HOLDER_GROUP_ID = "personalized-photo-holder-designs";
export const PHOTO_HOLDER_PACK3_SKU = "personalized-photo-holder-designs-mix-pack";
export const PHOTO_HOLDER_ADDON_SKU = "personalized-photo-holder-addon";
export const PHOTO_HOLDER_DEFAULT_FALLBACK_SKU = "daisy-duo-photo-frame";
export const PHOTO_HOLDER_MAX_QTY = 20;

export function computePhotoHolderTotalCents(
  qty: number,
  singleCents: number,
  pack3Cents: number,
  addonCents: number,
): number {
  if (!Number.isInteger(qty) || qty <= 0) return 0;
  if (qty === 1) return singleCents;
  if (qty === 2) return singleCents + addonCents;
  if (qty === 3) return pack3Cents;
  return pack3Cents + (qty - 3) * addonCents;
}

export function computePhotoHolderSavingsCents(
  qty: number,
  singleCents: number,
  pack3Cents: number,
  addonCents: number,
): number {
  if (!Number.isInteger(qty) || qty <= 1) return 0;
  return Math.max(0, qty * singleCents - computePhotoHolderTotalCents(qty, singleCents, pack3Cents, addonCents));
}

export type MinimalCartLine = {
  lineId?: string;
  id: string;
  quantity: number;
  attributes?: { key: string; value: string }[];
};

/**
 * Prevents checking out $9.00 add-on photo holders without at least one $19.99 base holder or $34.99 3-pack.
 * If the customer removes the anchor holder in cart while add-on lines remain, automatically promotes
 * the first add-on unit up to its matching $19.99 base design SKU.
 */
export function normalizePhotoHolderCart<T extends MinimalCartLine>(
  items: T[],
  basePhotoHolderIds: Set<string>,
): T[] {
  const hasAddon = items.some((item) => item.id === PHOTO_HOLDER_ADDON_SKU && item.quantity > 0);
  if (!hasAddon) return items;

  const hasAnchor = items.some(
    (item) =>
      item.quantity > 0 &&
      (item.id === PHOTO_HOLDER_PACK3_SKU || basePhotoHolderIds.has(item.id)),
  );
  if (hasAnchor) return items;

  const firstAddonIdx = items.findIndex((item) => item.id === PHOTO_HOLDER_ADDON_SKU && item.quantity > 0);
  if (firstAddonIdx < 0) return items;

  const target = items[firstAddonIdx];
  const designSkuAttr = target.attributes?.find((a) => a.key === "Design SKU")?.value?.trim();
  const promotedSku =
    designSkuAttr && basePhotoHolderIds.has(designSkuAttr)
      ? designSkuAttr
      : PHOTO_HOLDER_DEFAULT_FALLBACK_SKU;

  const cleanedAttrs = (target.attributes || []).filter((a) => a.key !== "Design SKU");
  const promotedLine: T = {
    ...target,
    id: promotedSku,
    lineId: `${promotedSku}:promoted:${target.lineId || firstAddonIdx}`,
    quantity: 1,
    attributes: cleanedAttrs,
  };

  const next: T[] = [];
  items.forEach((item, idx) => {
    if (idx !== firstAddonIdx) {
      next.push(item);
      return;
    }
    next.push(promotedLine);
    if (item.quantity > 1) {
      next.push({ ...item, quantity: item.quantity - 1 });
    }
  });
  return next;
}
