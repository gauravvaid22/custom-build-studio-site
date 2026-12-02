# Customer Review & Reputation Playbook — Custom Build Studio

This playbook explains how to get the highest possible response rate from real buyers, grow your **Google Maps ranking in Edmonton** for custom 3D printing / CAD / scanning jobs, and build **product-specific reviews + Google Search stars** on `custombuildstudio.ca`.

---

## 1. One-Time Setup (5 Minutes)

### A. Paste Your Direct Google "Write a Review" Link
Your Google Business Profile has a direct link that opens the 5-star review popup in 1 tap (much higher conversion than opening your general profile):
1. Search **"Custom Build Studio"** on Google while signed into your business Google account (or open Google Business Profile Manager).
2. Click **Ask for reviews** and copy the short link (looks like `https://g.page/r/XXXXXXXX/review`).
3. Open `https://custombuildstudio.ca/shop/admin` → **Reviews** → **Live Google & Etsy review counts**, paste it into **Direct Google "Write a Review" link**, and click **Save**.

### B. Optional: Enable Free Google Customer Reviews in Merchant Center
Because your site already publishes `https://custombuildstudio.ca/google-products.xml`, you can enable **Google Customer Reviews** for free inside **Google Merchant Center → Growth → Manage programs → Customer Reviews**.

---

## 2. Two-Track Strategy (Which Link to Send?)

| Customer Type | Where to Send Them | Why |
| :--- | :--- | :--- |
| **Custom 3D Print / CAD / 3D Scanning** | **Direct Google Review Link** (`g.page/r/.../review`) | Directly boosts your Edmonton Google Maps ranking for *"3D printing Edmonton"*, *"CAD design Edmonton"*, *"3D scanning Edmonton"*. |
| **Edmonton Local Pickup (`-pickup` SKU)** | **Direct Google Review Link** (2 days after pickup) | Local buyers with Edmonton Google accounts carry extra local SEO weight. |
| **Shipped `/shop` Orders (Across Canada)** | **`custombuildstudio.ca/review?sku=...`** (12 days after fulfillment) | Collects a product-specific review (for product-page trust + Google Search stars), then offers a 1-click **"Copy my review & share on Google"** bonus. |

> **Google Policy Reminder:** Never offer discounts *in exchange* for positive reviews, and never hide the Google link from unhappy customers. Always include a helpful line like *"If anything arrived damaged or isn't right, reply to this email first so I can make it right right away."*

---

## 3. Printed Thank-You Card with QR Code (Highest ROI)

Include a small 4×6" or business-card insert in **every shipping box and Edmonton pickup bag**.
Download the print-ready **1024px PNG** or **Vector SVG** QR code from `/shop/admin` → **Reviews** (keep it set to **QR → `/review`** so you never have to reprint cards if your Google link ever changes).

### Ready-to-Print Card Copy

> **Handcrafted in Edmonton by Gary at Custom Build Studio**
>
> Thank you for supporting a small local studio! Every piece is printed, inspected, and packed by hand.
>
> **Love how it turned out?**
> Scan the QR code to leave a quick 20-second review — photos of your piece in its new home are always welcome!
>
> `[ QR CODE → https://custombuildstudio.ca/review ]`
>
> *Something damaged in transit or not quite right? Email `custombuildstudio@gmail.com` or text `780-203-0081` first and I'll make it right immediately.*

---

## 4. Free Automated Post-Delivery Emails in Shopify Flow

Shopify includes **Shopify Flow** + **Shopify Email** (10,000 free emails/month). Set up one simple workflow so every `/shop` order gets asked at the right time:

1. In **Shopify Admin**, open **Apps → Flow → Create workflow**.
2. **Trigger:** `Order fulfilled`.
3. **Condition:** Check if any `order.lineItems.sku` **ends with** `-pickup`.
   - **Branch A — Local Pickup (`-pickup` matched):**
     - Add action: **Wait** → `2 days`.
     - Add action: **Send marketing email** (or Shopify Email template) with your direct Google Review link.
   - **Branch B — Shipped Across Canada (otherwise):**
     - Add action: **Wait** → `12 days` *(gives Canada Post 2–7 business days + a few days to unbox)*.
     - Add action: **Send email** linking to:
       `https://custombuildstudio.ca/review?sku={{order.lineItems.first.sku}}&order={{order.name}}`
       *(The `/review` page automatically matches the SKU, strips `-pickup` if present, and pre-selects the exact product!)*

### Suggested Shopify Email Copy (Shipped Order)

- **Subject:** `How did your Custom Build Studio order turn out?`
- **Body:**
  > Hi {{ customer.first_name | default: "there" }},
  >
  > Thanks again for ordering from Custom Build Studio in Edmonton! By now your package should have arrived, and I hope you love how it turned out.
  >
  > If you have 20 seconds, I'd really appreciate a quick review (you can even snap a photo if you'd like):
  >
  > **[Leave a Quick Review →]** (`https://custombuildstudio.ca/review?sku={{order.lineItems.first.sku}}&order={{order.name}}`)
  >
  > If anything arrived damaged or isn't quite what you expected, just reply to this email first and I'll take care of it right away.
  >
  > Thanks for supporting a small Canadian studio,
  > Gary — Custom Build Studio

---

## 5. Custom 3D Printing / CAD / Scanning Follow-Up (Within 24 Hours)

Personal follow-ups for custom jobs convert at **40–60%**. Use the **Quick Review Request Generator** inside `/shop/admin` → **Reviews** to 1-click copy personalized SMS or Email scripts right after a client picks up their parts or says *"Looks great!"*.

### Pro Tip: Reply to Every Google Review
Whenever a customer leaves a Google review, reply within 48 hours and naturally mention the service or item, for example:
- *"Thanks Sean! Glad those custom 3D-printed parts fit right on the first try — reach out anytime you need another Edmonton print or CAD tweak."*

Google reads owner replies as a trust and relevance signal, and prospective customers love seeing an active, responsive studio owner.
