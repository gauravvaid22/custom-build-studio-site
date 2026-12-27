import { createContext, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { trackShop } from "./Analytics";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { useFulfillment } from "./Fulfillment";
import { fulfillmentSku } from "../lib/shopify";
export type CartAttribute = { key: string; value: string };
export type CartItem = { lineId?: string; id: string; quantity: number; attributes?: CartAttribute[] };
type CartContextType = {
  items: CartItem[];
  setQuantity: (id: string, quantity: number) => void;
  add: (id: string, quantity: number, attributes?: CartAttribute[]) => boolean;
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
      if (Array.isArray(saved))
        setItems(
          saved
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
            ),
        );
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
    setItems((current) =>
      quantity === 0
        ? current.filter((item) => (item.lineId || item.id) !== id)
        : current.map((item) => ((item.lineId || item.id) === id ? { ...item, quantity } : item)),
    );
  };
  const add = (id: string, quantity: number, attributes?: CartAttribute[]) => {
    if (
      !products.some((p) => p.id === id && !("launchReady" in p && p.launchReady === false)) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    )
      return false;
    if(quantity>remainingFor(id)){setNotice("That quantity is not available. Check the remaining stock or refresh your cart.");return false;}
    // Different photos or animal selections must remain separate order lines.
    const photo = attributes?.length;
    const existingLine = items.find(item => item.id === id && JSON.stringify(item.attributes || []) === JSON.stringify(attributes || []));
    const lineId = existingLine ? (existingLine.lineId || existingLine.id) : (photo ? `${id}:${crypto.randomUUID()}` : id);
    const existing = existingLine?.quantity || 0;
    if (existing + quantity > 20) return false;
    setItems((current) => {
      const found = current.find((item) => (item.lineId || item.id) === lineId);
      return found
        ? current.map((item) =>
            (item.lineId || item.id) === lineId
              ? {
                  ...item,
                  quantity: Math.min(20, item.quantity + quantity),
                  ...(attributes?.length ? { attributes } : item.attributes ? { attributes: item.attributes } : {}),
                }
              : item,
          )
        : [...current, { id, ...(photo ? { lineId } : {}), quantity, ...(attributes?.length ? { attributes } : {}) }];
    });
    setNotice(
      `${products.find((p) => p.id === id)!.name} added to cart.`,
    );
    setDrawerOpen(true);
    if (catalogLoaded) trackShop("add_to_cart", [{id, quantity, priceCents: priceFor(id, products.find(p => p.id === id)!.priceCents)}], mode);
    else setPendingEvents(events => [...events, { id, quantity, mode }]);
    return true;
  };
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
                  const thumb = prod.images?.[0]?.thumb || prod.images?.[0]?.src;
                  return (
                    <div key={item.lineId || item.id} className="mini-cart-item">
                      {thumb && <img src={thumb} alt="" width="64" height="64" />}
                      <div className="mini-cart-item-info">
                        <strong>{prod.name}</strong>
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
