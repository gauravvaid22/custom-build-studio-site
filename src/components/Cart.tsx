import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { trackShop } from "./Analytics";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { useFulfillment } from "./Fulfillment";
import { fulfillmentSku } from "../lib/shopify";
import {
  normalizePhotoHolderCart,
  PHOTO_HOLDER_ADDON_SKU,
  PHOTO_HOLDER_GROUP_ID,
} from "../lib/photoHolderPricing";
export type CartAttribute = { key: string; value: string };
export type CartItem = { lineId?: string; id: string; quantity: number; attributes?: CartAttribute[] };
export type CartBatchEntry = { id: string; quantity: number; attributes?: CartAttribute[] };
type CartContextType = {
  items: CartItem[];
  setQuantity: (id: string, quantity: number) => void;
  add: (id: string, quantity: number, attributes?: CartAttribute[]) => boolean;
  addBatch: (entries: CartBatchEntry[], summaryNotice?: string) => boolean;
  clear: () => void;
  notice: string;
  remainingFor:(id:string)=>number;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
};
const CartContext = createContext<CartContextType>({
  items: [],
  setQuantity: () => {},
  add: () => false,
  addBatch: () => false,
  clear: () => {},
  notice: "",
  remainingFor:()=>0,
  drawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
});
export function CartProvider({ children }: { children: React.ReactNode }) {
  const { products } = useLiveCatalog();
  const { priceFor, prices, catalogLoaded,stockLimitFor } = useShopifyCatalog();
  const [pendingEvents, setPendingEvents] = useState<{ id: string; quantity: number; mode: typeof mode }[]>([]);
  const { mode } = useFulfillment();
  const [items, setItems] = useState<CartItem[]>([]),
    [loaded, setLoaded] = useState(false),
    [notice, setNotice] = useState(""),
    [drawerOpen, setDrawerOpen] = useState(false);
  const basePhotoHolderIds = useMemo(
    () =>
      new Set(
        products
          .filter(
            (p) =>
              "listingGroup" in p &&
              p.listingGroup === PHOTO_HOLDER_GROUP_ID &&
              !p.purchaseOnly &&
              !("variantOf" in p),
          )
          .map((p) => p.id),
      ),
    [products],
  );
  useEffect(() => {
    if (!catalogLoaded || !pendingEvents.length) return;
    for (const event of pendingEvents) {
      const product = products.find(product => product.id === event.id)!;
      trackShop("add_to_cart", [{ id: event.id, quantity: event.quantity, priceCents: prices[fulfillmentSku(event.id, event.mode)] ?? product.priceCents }], event.mode);
    }
    setPendingEvents([]);
  }, [catalogLoaded, pendingEvents, prices]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cbs-cart-v1") || "[]");
      if (Array.isArray(saved)) {
        const cleaned = saved
          .filter(
            (item: CartItem) =>
              products.some((p) => p.id === item.id) &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0 &&
              item.quantity <= 20,
          )
          .filter(
            (item: CartItem, index: number, array: CartItem[]) =>
              array.findIndex((p) => (p.lineId || p.id) === (item.lineId || item.id)) === index,
          );
        setItems(normalizePhotoHolderCart(cleaned, basePhotoHolderIds));
      }
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded)
      try {
        localStorage.setItem("cbs-cart-v1", JSON.stringify(items));
      } catch {}
  }, [items, loaded]);
  const remainingFor=(id:string)=>Math.max(0,stockLimitFor(id)-items.filter(item=>fulfillmentSku(item.id,mode)===fulfillmentSku(id,mode)).reduce((n,item)=>n+item.quantity,0));
  const setQuantity = (id: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) return;
    const line=items.find(item=>(item.lineId || item.id)===id);
    if(quantity>0 && line && quantity>Math.max(0,stockLimitFor(line.id)-items.filter(item=>(item.lineId || item.id)!==id && fulfillmentSku(item.id,mode)===fulfillmentSku(line.id,mode)).reduce((n,item)=>n+item.quantity,0))){setNotice("That quantity is no longer available. Refresh your cart to check stock.");return;}
    let promoted = false;
    setItems((current) => {
      const rawNext =
        quantity === 0
          ? current.filter((item) => (item.lineId || item.id) !== id)
          : current.map((item) => ((item.lineId || item.id) === id ? { ...item, quantity } : item));
      const normalized = normalizePhotoHolderCart(rawNext, basePhotoHolderIds);
      if (normalized !== rawNext) promoted = true;
      return normalized;
    });
    if (promoted) {
      setNotice("Updated your remaining photo holder to standard single-holder pricing ($19.99 CAD, free shipping included).");
    }
  };
  const addBatch = (entries: CartBatchEntry[], summaryNotice?: string) => {
    if (!entries.length) return false;
    const requestedBySku = new Map<string, number>();
    for (const entry of entries) {
      if (
        !products.some((p) => p.id === entry.id && !("launchReady" in p && p.launchReady === false)) ||
        !Number.isInteger(entry.quantity) ||
        entry.quantity < 1 ||
        entry.quantity > 20
      ) {
        return false;
      }
      const sku = fulfillmentSku(entry.id, mode);
      requestedBySku.set(sku, (requestedBySku.get(sku) || 0) + entry.quantity);
    }
    for (const entry of entries) {
      const sku = fulfillmentSku(entry.id, mode);
      const totalRequested = requestedBySku.get(sku) || 0;
      if (totalRequested > remainingFor(entry.id)) {
        setNotice("That quantity is not available. Check the remaining stock or refresh your cart.");
        return false;
      }
    }
    setItems((current) => {
      let next = [...current];
      for (const entry of entries) {
        const photo = entry.attributes?.length;
        const existingLine = next.find(
          (item) =>
            item.id === entry.id &&
            JSON.stringify(item.attributes || []) === JSON.stringify(entry.attributes || []),
        );
        const lineId = existingLine
          ? existingLine.lineId || existingLine.id
          : photo
            ? `${entry.id}:${crypto.randomUUID()}`
            : entry.id;
        if (existingLine) {
          next = next.map((item) =>
            (item.lineId || item.id) === lineId
              ? {
                  ...item,
                  quantity: Math.min(20, item.quantity + entry.quantity),
                  ...(entry.attributes?.length
                    ? { attributes: entry.attributes }
                    : item.attributes
                      ? { attributes: item.attributes }
                      : {}),
                }
              : item,
          );
        } else {
          next.push({
            id: entry.id,
            ...(photo ? { lineId } : {}),
            quantity: entry.quantity,
            ...(entry.attributes?.length ? { attributes: entry.attributes } : {}),
          });
        }
      }
      return normalizePhotoHolderCart(next, basePhotoHolderIds);
    });
    const firstProd = products.find((p) => p.id === entries[0].id);
    setNotice(summaryNotice || `${firstProd?.name || "Item"} added to cart.`);
    setDrawerOpen(true);
    if (catalogLoaded) {
      trackShop(
        "add_to_cart",
        entries.map((entry) => ({
          id: entry.id,
          quantity: entry.quantity,
          priceCents: priceFor(entry.id, products.find((p) => p.id === entry.id)!.priceCents),
        })),
        mode,
      );
    } else {
      setPendingEvents((events) => [
        ...events,
        ...entries.map((entry) => ({ id: entry.id, quantity: entry.quantity, mode })),
      ]);
    }
    return true;
  };
  const add = (id: string, quantity: number, attributes?: CartAttribute[]) =>
    addBatch([{ id, quantity, attributes }]);
  const subtotal = items.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.id);
    return sum + (prod ? priceFor(prod.id, prod.priceCents) * item.quantity : 0);
  }, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <CartContext.Provider
      value={{
        items,
        setQuantity,
        add,
        addBatch,
        clear: () => setItems([]),
        notice,
        remainingFor,
        drawerOpen,
        openDrawer: () => setDrawerOpen(true),
        closeDrawer: () => setDrawerOpen(false),
      }}
    >
      {children}
      {drawerOpen && (
        <div
          className="mini-cart-backdrop"
          role="presentation"
          onMouseDown={() => setDrawerOpen(false)}
        >
          <aside
            className="mini-cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Your shopping cart"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mini-cart-header">
              <div>
                <strong>Your Cart ({totalCount})</strong>
                <small>✓ FREE tracked Canadian shipping included</small>
              </div>
              <button
                type="button"
                className="mini-cart-close"
                aria-label="Close cart drawer"
                onClick={() => setDrawerOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="mini-cart-items">
              {items.length === 0 ? (
                <p className="small">Your cart is empty.</p>
              ) : (
                items.map((item) => {
                  const prod = products.find((p) => p.id === item.id);
                  if (!prod) return null;
                  const designSku =
                    item.id === PHOTO_HOLDER_ADDON_SKU
                      ? item.attributes?.find((a) => a.key === "Design SKU")?.value
                      : undefined;
                  const visualProd = (designSku && products.find((p) => p.id === designSku)) || prod;
                  const colorAttr = item.attributes?.find((a) => a.key === "Colour")?.value;
                  const matchedColorOpt = colorAttr
                    ? visualProd.colorOptions?.find(
                        (c) => c.spoolName === colorAttr || c.label === colorAttr,
                      )
                    : undefined;
                  const colorImgIdx = matchedColorOpt?.variantImages?.[prod.id] ?? matchedColorOpt?.imageIndex;
                  const chosenImg =
                    typeof colorImgIdx === "number" && visualProd.images?.[colorImgIdx]
                      ? visualProd.images[colorImgIdx]
                      : visualProd.images?.[0];
                  const thumb = chosenImg?.thumb || chosenImg?.src;
                  const designLabel =
                    item.attributes?.find((a) => a.key === "Holder design")?.value ||
                    item.attributes?.find((a) => a.key === "Holder designs")?.value;
                  const slotLabel = item.attributes?.find((a) => a.key === "Holder slot")?.value;
                  const baseOptionAttr = item.attributes?.find((a) => a.key === "Base option")?.value;
                  const metaParts = [
                    colorAttr ? `Colour: ${colorAttr}` : "",
                    baseOptionAttr ? `Base option: ${baseOptionAttr}` : "",
                    slotLabel || "",
                    designLabel || "",
                  ].filter(Boolean);
                  return (
                    <div key={item.lineId || item.id} className="mini-cart-item">
                      {thumb && <img src={thumb} alt="" width="64" height="64" />}
                      <div className="mini-cart-item-info">
                        <strong>{prod.name}</strong>
                        {metaParts.length > 0 && (
                          <small className="mini-cart-item-meta">
                            {metaParts.join(" · ")}
                          </small>
                        )}
                        <small>
                          Qty {item.quantity} · {money(priceFor(prod.id, prod.priceCents) * item.quantity)} CAD
                        </small>
                      </div>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setQuantity(item.lineId || item.id, 0)}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="mini-cart-footer">
              <div className="mini-cart-subtotal">
                <span>Subtotal (Free CA Shipping)</span>
                <strong>{money(subtotal)} CAD</strong>
              </div>
              <p className="small">Edmonton local pickup (+10% off next order) available in cart.</p>
              <Link
                to="/shop/cart"
                className="button mini-cart-checkout-btn"
                onClick={() => setDrawerOpen(false)}
              >
                Review Cart &amp; Checkout →
              </Link>
              <button
                type="button"
                className="text-link"
                onClick={() => setDrawerOpen(false)}
              >
                Continue shopping
              </button>
            </div>
          </aside>
        </div>
      )}
    </CartContext.Provider>
  );
}
export const useCart = () => useContext(CartContext);
export const money = (cents: number) =>
  new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(
    cents / 100,
  );
