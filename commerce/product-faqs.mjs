export const ASA_STASH_IDS = new Set([
  "house-number-stash",
  "lovebirds-secret",
  "sneaky-cat-plaque",
  "secret-doorway",
]);

export const SELF_WATERING_PLANTER_IDS = new Set([
  "attitude-check-planter",
  "the-eyes-swap-planter",
]);

export const asaStashFaqs = [
  [
    "Is this hidden key holder weatherproof for outdoor Canadian use?",
    "Yes. Unlike standard indoor PLA or PETG 3D prints, this hidden key holder is specially crafted in UV-resistant outdoor ASA plastic engineered to withstand sun, rain, and outdoor temperatures.",
  ],
  [
    "Will the colours match the photos identically?",
    "Exact colours will not match the reference photos identically — slight shade variations are normal with outdoor UV-resistant ASA filaments.",
  ],
  [
    "How much is shipping across Canada?",
    "Tracked Canadian shipping is a $8.99 CAD flat rate across Canadian provinces ($19.99 YT/NT/NU), and FREE on orders $80+ CAD. Local South Edmonton pickup by appointment is free.",
  ],
];

export const selfWateringPlanterFaqs = [
  [
    "Does this self-watering planter include the cotton wick?",
    "Yes! Every self-watering planter ships complete with its outer reservoir pot, removable inner planter pot, and cotton self-watering wick. Plants and potting soil are not included.",
  ],
  [
    "How much is shipping across Canada?",
    "Tracked Canadian shipping is a $8.99 CAD flat rate across Canadian provinces ($19.99 YT/NT/NU), and FREE on orders $80+ CAD. Local South Edmonton pickup by appointment is free.",
  ],
];

export function productFaqsFor(product, { lithophaneFaqs = [], vialCaseFaqs = [], holyWallArtFaqs = [] } = {}) {
  if (!product) return [];
  if (product.id === "lithophane-table-lamp") return lithophaneFaqs;
  if (product.id === "kitty-pod-vial-case") return vialCaseFaqs;
  if (product.id === "christian-wall-art-designs" || product.listingGroup === "christian-wall-art-designs") {
    return holyWallArtFaqs;
  }
  if (ASA_STASH_IDS.has(product.id)) return asaStashFaqs;
  if (SELF_WATERING_PLANTER_IDS.has(product.id)) return selfWateringPlanterFaqs;
  return [];
}
