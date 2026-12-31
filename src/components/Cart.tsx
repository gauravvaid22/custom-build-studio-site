import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { trackShop } from "./Analytics";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { useFulfillment } from "./Fulfillment";
import { fulfillmentSku } from "../lib/shopify";
import { shippingFee } from "../lib/fulfillmentPricing";
import {
  normalizePhotoHolderCart,
  PHOTO_HOLDER_ADDON_SKU,
  PHOTO_HOLDER_GROUP_ID,
} from "../lib/photoHolderPricing";
export type CartAttribute = { key: string; value: string };
export type CartItem = { lineId?: string; id: string; quantity: number; attributes?: CartAttribute[] };
export type CartBatchEntry = { id: string; quantity: number; attributes?: CartAttribute[] };
export type RemovedCartSnapshot = { item: CartItem; name: string };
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
  lastRemoved: RemovedCartSnapshot | null;
  undoRemove: () => void;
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
  lastRemoved: null,
  undoRemove: () => {},
});
export function CartProvider({ children }: { children: React.ReactNode }) {
  const { products } = useLiveCatalog();
  const { priceFor, prices, catalogLoaded,stockLimitFor } = useShopifyCatalog();
  const [pendingEvents, setPendingEvents] = useState<{ id: string; quantity: number; mode: typeof mode }[]>([]);
  const { mode, pickupRequested, policy } = useFulfillment();
  const [items, setItems] = useState<CartItem[]>([]),
    [loaded, setLoaded] = useState(false),
    [notice, setNotice] = useState(""),
    [drawerOpen, setDrawerOpen] = useState(false),
    [lastRemoved, setLastRemoved] = useState<RemovedCartSnapshot | null>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const undoTimerRef = useRef<number | null>(null);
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
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => drawerCloseRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setDrawerOpen(false);
        return;
      }
      if (event.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      prev?.focus?.();
    };
  }, [drawerOpen]);
  useEffect(() => () => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  }, []);
  const remainingFor=(id:string)=>Math.max(0,stockLimitFor(id)-items.filter(item=>fulfillmentSku(item.id,mode)===fulfillmentSku(id,mode)).reduce((n,item)=>n+item.quantity,0));
  const setQuantity = (id: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) return;
    const line=items.find(item=>(item.lineId || item.id)===id);
    if(quantity>0 && line && quantity>Math.max(0,stockLimitFor(line.id)-items.filter(item=>(item.lineId || item.id)!==id && fulfillmentSku(item.id,mode)===fulfillmentSku(line.id,mode)).reduce((n,item)=>n+item.quantity,0))){setNotice("That quantity is no longer available. Refresh your cart to check stock.");return;}
    if (quantity === 0 && line) {
      const removedProd = products.find((p) => p.id === line.id);
      const rawName = removedProd?.name || "Item";
      const shortPart = rawName.split(/\s+—\s+/)[0].trim();
      const shortName = shortPart.length > 48 ? `${shortPart.slice(0, 45).trimEnd()}…` : shortPart;
      setLastRemoved({ item: line, name: shortName });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setLastRemoved(null), 10000);
    }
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
  const undoRemove = () => {
    if (!lastRemoved) return;
    const snapshot = lastRemoved.item;
    setItems((current) => {
      const key = snapshot.lineId || snapshot.id;
      if (current.some((entry) => (entry.lineId || entry.id) === key)) return current;
      return normalizePhotoHolderCart([...current, snapshot], basePhotoHolderIds);
    });
    setNotice(`Restored ${lastRemoved.name} to your cart.`);
    setLastRemoved(null);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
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
  const isLocalPickup = (policy.active && pickupRequested) || mode === "pickup";
  const fulfillmentFee = isLocalPickup ? 0 : shippingFee(items, mode, subtotal);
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
        lastRemoved,
        undoRemove,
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
            ref={drawerRef}
            className="mini-cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Your shopping cart"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mini-cart-header">
              <div>
                <strong>Your Cart ({totalCount})</strong>
                <small>
                  {isLocalPickup
                    ? "✓ Free South Edmonton pickup selected"
                    : fulfillmentFee > 0
                      ? `Tracked Canadian shipping: ${money(fulfillmentFee)} CAD`
                      : "✓ FREE tracked Canadian shipping included"}
                </small>
              </div>
              <button
                ref={drawerCloseRef}
                type="button"
                className="mini-cart-close"
                aria-label="Close cart drawer"
                onClick={() => setDrawerOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="mini-cart-items">
              {lastRemoved && (
                <div className="cart-undo-banner" role="status" aria-live="polite">
                  <span>Removed <strong>{lastRemoved.name}</strong>.</span>
                  <button type="button" className="cart-undo-btn" onClick={undoRemove}>Undo</button>
                </div>
              )}
              {items.length === 0 ? (
                <p className="small">Your cart is empty.</p>
              ) : (
                items.map((item) => {
                  const prod = products.find((p) => p.id === item.id);
                  if (!prod) return null;
                  const lineKey = item.lineId || item.id;
                  const lineMax = Math.min(20, Math.max(item.quantity, stockLimitFor(item.id)));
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
                    <div key={lineKey} className="mini-cart-item">
                      {thumb && <img src={thumb} alt="" width="64" height="64" />}
                      <div className="mini-cart-item-info">
                        <strong>{prod.name}</strong>
                        {metaParts.length > 0 && (
                          <small className="mini-cart-item-meta">
                            {metaParts.join(" · ")}
                          </small>
                        )}
                        <div className="mini-cart-item-controls">
                          <div className="mini-cart-stepper" role="group" aria-label={`Quantity for ${prod.name}`}>
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${prod.name}`}
                              onClick={() => setQuantity(lineKey, item.quantity - 1)}
                            >
                              −
                            </button>
                            <span aria-live="polite">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${prod.name}`}
                              disabled={item.quantity >= lineMax}
                              onClick={() => setQuantity(lineKey, item.quantity + 1)}
                            >
                              +
                            </button>
                          </div>
                          <small className="mini-cart-line-price">
                            {money(priceFor(prod.id, prod.priceCents) * item.quantity)}&nbsp;CAD
                          </small>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="text-link mini-cart-remove"
                        aria-label={`Remove ${prod.name}`}
                        onClick={() => setQuantity(lineKey, 0)}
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
                <span>
                  {isLocalPickup
                    ? "Subtotal (Free Edmonton Pickup)"
                    : fulfillmentFee > 0
                      ? `Subtotal (+ ${money(fulfillmentFee)} shipping)`
                      : "Subtotal (Free CA Shipping)"}
                </span>
                <strong>{money(subtotal)}&nbsp;CAD</strong>
              </div>
              <p className="small">
                {isLocalPickup
                  ? "We’ll email your private South Edmonton pickup address after checkout."
                  : "Edmonton local pickup (+10% off next order) available in cart."}
              </p>
              <Link
                to="/shop/cart"
                className="button mini-cart-checkout-btn"
                onClick={() => setDrawerOpen(false)}
              >
                Review Cart &amp; Checkout →
              </Link>
              <button
                type="button"
                className="text-link mini-cart-continue"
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
