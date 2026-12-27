# Valentine's Day 2027 — Offline Storefront & Go-Live Runbook

Everything in this repository has been staged, built, and verified **100% offline** (zero live pushes to GitHub, Netlify, or Shopify).

---

## 1. Local Offline Preview (`http://127.0.0.1:4180`)

Run from `C:\CUSTOM_BUILD_STUDIO\custom-build-studio-site`:

```powershell
npm.cmd run build
npm.cmd run verify
npm.cmd run preview:shop
```

Then open:
- **Interactive Valentine 2027 Special:** `http://127.0.0.1:4180/shop/valentine-special/`
- **Valentine's Day Collection Hub:** `http://127.0.0.1:4180/shop/valentines-gifts/`
- **AI Discovery Feeds:** `http://127.0.0.1:4180/llms.txt` & `http://127.0.0.1:4180/llms-full.txt`
- **XML Sitemap (with Image Sitemap tags):** `http://127.0.0.1:4180/sitemap.xml`

---

## 2. 5-Step Go-Live Sequence (Whenever You Are Ready to Publish)

1. **Import New & Repriced SKUs into Shopify Admin (`aqk73w-k2.myshopify.com`):**
   - Import `docs/valentine-2027-shopify-sync-pack.csv` in **Shopify Admin -> Products -> Import** (and enable **My Store Headless** sales channel on the newly imported products).
   - Assign `-pickup` variants to the **Edmonton pickup only** shipping profile and Delivered variants to the **General** shipping profile (`$8.99` flat-rate / Free `$80+` CAD).
2. **Verify Live Storefront API Lookup:**
   - Once imported in Shopify, `ShopifyCatalogProvider` and `/.netlify/functions/shop-discovery` (`google-products.xml`) will automatically resolve live CAD offers by matching `shopifyHandle` and `sku`.
3. **Commit & Push to Deploy on Netlify:**
   - Commit the staged Valentine 2027 changes and push `main` (note: `commerce/catalog-baseline.json` is already synced with `commerce/products.json` and `commerce/collections.json` so `scripts/export-admin-catalog.mjs` preserves every new product and price during Netlify production builds).
4. **Submit Updated Sitemap & Merchant Feed in Google Search Console / Merchant Center:**
   - Ping/resubmit `https://custombuildstudio.ca/sitemap.xml` in Google Search Console and trigger a fetch of `https://custombuildstudio.ca/google-products.xml` in Google Merchant Center.
5. **Post-Feb-14 Evergreen Switch (Feb 15, 2027):**
   - In `/shop/admin` (or `commerce/shop-merchandising.json`), switch `activeSeason` from `"valentine"` back to `"everyday"` — all new sculptures, lamps, bookends, EDC docks, photo boxes, and ring vaults remain live year-round in their evergreen collections (`Lamps & Photo`, `Clever Home`, `Planters`, `Desk & Gaming`, `Roses & Hearts`, and `$25 & under`)!
