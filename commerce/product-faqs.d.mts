export declare const ASA_STASH_IDS: Set<string>;
export declare const SELF_WATERING_PLANTER_IDS: Set<string>;
export declare const STUDIO_PLANTER_IDS: Set<string>;
export declare const asaStashFaqs: [string, string][];
export declare const plantersCollectionFaqs: [string, string][];
export declare const selfWateringPlanterFaqs: [string, string][];
export declare function productFaqsFor(
  product: { id?: string; listingGroup?: string } | null | undefined,
  deps?: {
    lithophaneFaqs?: [string, string][];
    vialCaseFaqs?: [string, string][];
    holyWallArtFaqs?: [string, string][];
  },
): [string, string][];
