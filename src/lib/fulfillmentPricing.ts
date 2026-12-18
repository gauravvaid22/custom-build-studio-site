import {orderShippingFee} from "../../commerce/order-shipping.mjs";
import delivery from "../../commerce/delivery-policy.json" with {type:"json"};
import {getCurrentLiveProducts} from "./catalogAvailability";
import pricing from "../../commerce/pricing.json";
export function pickupDifference(id: string) {
 const products = getCurrentLiveProducts();
 const product = products.find(p => p.id === id);
 return product && "pickupPriceDifferenceCents" in product ? product.pickupPriceDifferenceCents ?? pricing.pickupPriceDifferenceCents : pricing.pickupPriceDifferenceCents;
}
export function shippingFee(items: {id: string; quantity: number}[], mode: string, subtotalCents?: number) {
 return orderShippingFee(items,getCurrentLiveProducts(),{
   active:delivery.active,
   mode,
   subtotalCents,
   standardShippingFeeCents: delivery.standardShippingFeeCents ?? 0,
   freeShippingThresholdCents: delivery.freeShippingThresholdCents ?? 10000,
 });
}
export function productShippingFee(id: string) {
 const p = getCurrentLiveProducts().find(item => item.id === id);
 return p && p.shippingPriceMode === "per-order" ? p.shippingFeeCents || 0 : 0;
}
