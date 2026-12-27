import rawProducts from '../../commerce/products.json';
export type PartColorSlot = {
  key: string;
  label: string;
  defaultColorIdx?: number;
  previewVariantId?: string;
  textOption?: {
    label: string;
    placeholder: string;
    maxLength: number;
    attributeKey: string;
  };
};
export type CatalogProduct = {
 bundleOffers?:{quantity:number;sku:string;label?:string}[];purchaseOnly?:boolean;
 addonPricing?:{sku:string;extraPriceCents:number;maxQuantity:number};
 mixPackConfig?:{allowSingle?:boolean;unitSingular?:string;unitPlural?:string;attributeKey?:string};
 seoTitle?:string;seoDescription?:string;titleSource?:string;searchKeywords?:string[];
 id:string; name:string; priceCents:number; category:string; material?:string; description:string; included:string; dimensions:string; notes:string;
 images:{src:string;thumb:string;alt:string;sourceFile?:string;mediaId?:string;design?:string}[];
 seasonal?:boolean; productionReviewed?:boolean; source?:string; video?:string; videos?:string[];
 variants?:{id:string;label:string;priceCents:number;dimensions:string;imageIndex?:number;partSlots?:PartColorSlot[]}[]; variantOf?:string; variantLabel?:string; shopifyHandle?:string;
 colorOptions?:{label:string;spoolName:string;hex:string;accentHex?:string;imageIndex:number;variantImages?:Record<string,number>}[];
 customTextOption?:{label:string;placeholder:string;maxLength:number;attributeKey:string;helper?:string};
 personalized?:boolean; personalization?:{kind:string;photoCount:number}; listingGroup?:string;
 groupedDesigns?:{id:string;label:string;optionIds:string[]}[]; galleryOverviewCover?:boolean; launchReady?:boolean;
 basePriceCents?:number;deliveryExtraCents?:number;pricingSchemaVersion?:number;
 shippingPriceMode?:"included"|"per-order";pickupPriceDifferenceCents?:number; shippingFeeCents?:number;
};
const products = rawProducts as CatalogProduct[];
export default products;
