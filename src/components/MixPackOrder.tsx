import { StockStatus } from "./StockStatus";
import { useState } from "react";
import { type CatalogProduct } from "../data/catalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { useCart, money } from "./Cart";
import { useShopifyCatalog } from "./ShopifyCatalog";

export function MixPackOrder({
  product,
  onPreview,
  initialDesignId,
  activePreviewId,
}: {
  product: CatalogProduct;
  onPreview: (id: string) => void;
  initialDesignId?: string;
  activePreviewId?: string;
}) {
  const { products } = useLiveCatalog();
  const { add, remainingFor } = useCart();
  const { priceFor } = useShopifyCatalog();

  const cfg = product.mixPackConfig || {};
  const allowSingle = cfg.allowSingle !== false;
  const unitSingular = cfg.unitSingular || "animal";
  const unitPlural = cfg.unitPlural || "animals";
  const attributeKey = cfg.attributeKey || "Animal choices";

  const offers = product.bundleOffers || [];
  const defaultSize = allowSingle ? 1 : offers[0]?.quantity || 2;
  const designs = product.groupedDesigns || [];

  const [size, setSize] = useState(defaultSize);
  const [choices, setChoices] = useState<Record<string, number>>(() =>
    initialDesignId && designs.some((d) => d.id === initialDesignId)
      ? { [initialDesignId]: 1 }
      : {},
  );
  const [message, setMessage] = useState("");

  const count = Object.values(choices).reduce((a, b) => a + b, 0);
  const offer = offers.find((o) => o.quantity === size);
  const pack = products.find((p) => p.id === offer?.sku);
  const chosen = designs.find((d) => choices[d.id] === 1);
  const single = products.find((p) => p.id === chosen?.optionIds[0]);
  const price = pack
    ? priceFor(pack.id, pack.priceCents)
    : single
      ? priceFor(single.id, single.priceCents)
      : priceFor(product.id, product.priceCents);

  const packSizes = allowSingle
    ? [1, ...offers.map((o) => o.quantity)]
    : offers.map((o) => o.quantity);

  const updateChoice = (designId: string, nextVal: number, previewOptionId: string) => {
    const current = choices[designId] || 0;
    const maxAllowed = size - count + current;
    if (Number.isInteger(nextVal) && nextVal >= 0 && nextVal <= maxAllowed) {
      setChoices({ ...choices, [designId]: nextVal });
      setMessage("");
      if (nextVal > current) onPreview(previewOptionId);
    }
  };

  return (
    <form
      id="product-purchase-form"
      className="mix-pack-order"
      onSubmit={(e) => {
        e.preventDefault();
        if (count !== size) {
          setMessage(`Choose exactly ${size} ${size === 1 ? unitSingular : unitPlural}.`);
          return;
        }
        const id = size === 1 && allowSingle ? single?.id : offer?.sku;
        if (!id) return;
        const summary = designs
          .filter((d) => choices[d.id])
          .map((d) => `${d.label} × ${choices[d.id]}`)
          .join("; ");
        if (
          add(
            id,
            1,
            size > 1
              ? [
                  { key: attributeKey, value: summary },
                  { key: "Pack size", value: `${size} ${unitPlural}` },
                ]
              : undefined,
          )
        ) {
          setMessage("Added to your cart.");
        } else {
          setMessage("Unable to add this pack. Please check your cart.");
        }
      }}
    >
      <fieldset>
        <legend>{packSizes.length > 1 ? "Choose your pack" : `Mix & match — ${size} for ${money(price)} CAD`}</legend>
        {packSizes.length > 1 && (
          <div className="button-row">
            {packSizes.map((q) => {
              const o = offers.find((item) => item.quantity === q);
              const p = products.find((item) => item.id === o?.sku);
              return (
                <button
                  type="button"
                  key={q}
                  aria-pressed={size === q}
                  className="button"
                  onClick={() => {
                    setSize(q);
                    setChoices({});
                    setMessage("");
                  }}
                >
                  {q === 1 ? `1 ${unitSingular}` : o?.label || `Any ${q}`} ·{" "}
                  {money(p ? priceFor(p.id, p.priceCents) : product.priceCents)}
                </button>
              );
            })}
          </div>
        )}
        <p>FREE tracked Canadian shipping across provinces. Choose any {size} {size === 1 ? unitSingular : unitPlural}, including repeats.</p>
      </fieldset>
      <fieldset>
        <legend>
          Choose {size === 1 ? `your ${unitSingular}` : `any ${size} ${unitPlural}`}
        </legend>
        <p role="status">
          <strong>{count} of {size}</strong> selected
          {count < size ? ` — pick ${size - count} more` : " — ready to add to cart"}
        </p>
        <div className="mix-pack-designs">
          {designs.map((d) => {
            const p = products.find((item) => item.id === d.id);
            const qty = choices[d.id] || 0;
            const maxAllowed = size - count + qty;
            const isPreviewing = Boolean(
              activePreviewId &&
                (activePreviewId === d.id || d.optionIds.includes(activePreviewId)),
            );
            return (
              <label key={d.id} className={[qty > 0 ? "is-selected" : "", isPreviewing ? "is-previewing" : ""].filter(Boolean).join(" ") || undefined}>
                <button
                  type="button"
                  className="mix-pack-photo"
                  aria-pressed={isPreviewing}
                  onClick={() => onPreview(d.optionIds[0])}
                  aria-label={`View ${d.label} photos`}
                >
                  <img src={p?.images[0]?.thumb} alt="" loading="lazy" />
                </button>
                <span>{d.label}</span>
                {size === 1 && allowSingle ? (
                  <input
                    type="radio"
                    name="mix-pack-single"
                    aria-label={`Choose ${d.label}`}
                    checked={qty === 1}
                    onChange={() => {
                      setChoices({ [d.id]: 1 });
                      onPreview(d.optionIds[0]);
                    }}
                  />
                ) : (
                  <div className="mix-pack-stepper">
                    <button
                      type="button"
                      className="mix-pack-step-btn"
                      aria-label={`Remove one ${d.label}`}
                      disabled={qty <= 0}
                      onClick={() => updateChoice(d.id, qty - 1, d.optionIds[0])}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min="0"
                      max={maxAllowed}
                      aria-label={`Quantity of ${d.label}`}
                      value={qty}
                      onChange={(e) => updateChoice(d.id, Number(e.target.value), d.optionIds[0])}
                    />
                    <button
                      type="button"
                      className="mix-pack-step-btn"
                      aria-label={`Add one ${d.label}`}
                      disabled={qty >= maxAllowed}
                      onClick={() => updateChoice(d.id, qty + 1, d.optionIds[0])}
                    >
                      +
                    </button>
                  </div>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>
      <StockStatus
        ids={
          size === 1 && allowSingle
            ? single
              ? [single.id]
              : designs.flatMap((d) => d.optionIds)
            : offer
              ? [offer.sku]
              : []
        }
      />
      <p className="shop-price">
        {!allowSingle && size > 1 ? `${size} for ` : ""}
        {money(price)} CAD <small>· free Canadian shipping</small>
      </p>
      <button
        className="button"
        type="submit"
        disabled={
          count !== size ||
          (size > 1 && !pack) ||
          remainingFor(size === 1 && allowSingle ? single?.id || product.id : offer?.sku || product.id) < 1
        }
      >
        {!allowSingle
          ? `Add ${size} ${unitPlural} to cart (${money(price)})`
          : `Add ${size === 1 ? unitSingular : "pack"} to cart`}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
