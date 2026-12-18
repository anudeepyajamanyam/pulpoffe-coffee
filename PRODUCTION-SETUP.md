# Pulpoffe Coffee — Production Configuration & Go-Live Guide

The application code is complete and production-hardened. Demo accounts and mock payment fallbacks are disabled in production, and all order pricing, Razorpay order creation, HMAC-SHA256 callback verification, webhook deduplication, and order confirmation emails are handled server-side.

Complete the steps below on **Razorpay** and your **Hosting Platform (Hostinger / Render)** to go live.

---

## 1. Razorpay Dashboard Setup (Live Mode)

1. **Activate Live Mode:**
   - Log in to [dashboard.razorpay.com](https://dashboard.razorpay.com/).
   - Ensure KYC and business verification are approved, then switch the top toggle from **Test Mode** to **Live Mode**.
2. **Generate Live API Keys:**
   - Go to **Account & Settings → API Keys → Generate Live Key**.
   - Copy and save both values securely:
     - `RAZORPAY_KEY_ID` (starts with `rzp_live_...`)
     - `RAZORPAY_KEY_SECRET`
3. **Configure Live Webhook:**
   - Go to **Account & Settings → Webhooks → + Add New Webhook**.
   - **Webhook URL:** `https://<your-domain>/api/webhooks/razorpay`
   - **Secret:** Generate a strong random secret (store this as `RAZORPAY_WEBHOOK_SECRET`).
   - **Active Events** (select all 4):
     - `payment.captured`
     - `order.paid`
     - `payment.failed`
     - `refund.processed`

---

## 2. Production Environment Variables

Add the following variables in your hosting control panel (**Hostinger → Node.js App → Environment Variables** or **Render → Environment**). Never commit secrets to Git.

### Required Core & Security
| Variable | Value / Format | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Enables production security & disables dev email previews |
| `PUBLIC_SITE_ORIGIN` | `https://<your-domain>` | Used for order tracking links in emails (e.g. `https://pulpoffe.com`) |
| `SIGNING_SECRET` | 32+ character random string | Signs login sessions & cookies |
| `ORDER_LINK_SECRET` | 32+ character random string | Signs customer order tracking URLs (`order-status.html`). Keep constant across deploys so existing tracking links stay valid |
| `ORDER_DATA_DIR` | `/absolute/path/to/pulpoffe-data` | **Must be a persistent directory outside the deploy folder** so `pulpoffe.sqlite` orders, users, and settings are preserved on redeploy |

### Required Admin Account Bootstrap
| Variable | Value / Format | Notes |
| :--- | :--- | :--- |
| `ADMIN_EMAILS` | `pulpoffe@gmail.com` | Comma-separated list of admin email addresses |
| `ADMIN_BOOTSTRAP_EMAIL` | `pulpoffe@gmail.com` | Creates/updates the admin user on server startup |
| `ADMIN_BOOTSTRAP_PASSWORD` | 16–100 character strong password | Required length is **16 to 100 characters** |

### Required Razorpay Live Credentials
| Variable | Value / Format | Notes |
| :--- | :--- | :--- |
| `REQUIRE_LIVE_PAYMENTS` | `1` | Blocks checkout if `rzp_live_` keys are missing |
| `RAZORPAY_KEY_ID` | `rzp_live_...` | From Razorpay Live Mode → API Keys |
| `RAZORPAY_KEY_SECRET` | `<live key secret>` | From Razorpay Live Mode → API Keys |
| `RAZORPAY_WEBHOOK_SECRET` | `<webhook secret>` | Must match the secret set in Razorpay Live Webhooks |

### Order Confirmation Emails (Choose One)
- **Option A — Hostinger Email (`smtp.hostinger.com:465`):**
  - `ORDER_SMTP_USER`: e.g. `orders@pulpoffe.com`
  - `ORDER_SMTP_PASSWORD`: mailbox password
- **Option B — Resend API:**
  - `ORDER_EMAIL_FROM`: e.g. `Pulpoffe Coffee <orders@pulpoffe.com>`
  - `RESEND_API_KEY`: `re_...`

---

## 3. Build & Start Commands

- **Node Version:** `22.11.0+` (or `24.x`)
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start` *(runs `node --experimental-sqlite server.mjs`)*

---

## 4. Storefront & Admin Configuration (After First Deploy)

1. Open `https://<your-domain>/admin.html` and sign in with `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD`.
2. **Products Tab:** Review prices, descriptions, pack labels, and upload/manage up to 6 photos per coffee.
3. **Settings Tab:**
   - **Business Contact Settings:** Enter official email, phone/WhatsApp, estate address, and check **Publish these contact details on the storefront**.
   - **Storefront Content & Socials:** Add official Instagram, Facebook, LinkedIn, and YouTube URLs.
   - **Payment & Shipping Configuration:** Confirm the badge reads **`Razorpay: LIVE MODE (rzp_live_...)`**, and adjust Free Delivery Threshold (`₹1000`) and Standard Delivery Fee (`₹60`) if needed.

---

## 5. Go-Live Smoke Test Checklist

- [ ] **Store Config Check:** `https://<your-domain>/api/store-config` returns `"razorpayMode": "live"`.
- [ ] **Live Payment Test:** Place a small real order (e.g. 1 pack via UPI on `/checkout.html`), complete payment in Razorpay, and confirm redirect to `/order-confirmation.html?orderId=PLF-...` showing `✓ Paid via Razorpay`.
- [ ] **Order Email Check:** Confirm the customer receives the order confirmation email with a working `/order-status.html` tracking link.
- [ ] **Webhook Log Check:** In **Razorpay Dashboard → Webhooks → Logs**, confirm `payment.captured` / `order.paid` returned HTTP **`200`**.
- [ ] **Cancel / Retry Check:** Start checkout, close the Razorpay modal (`×`), confirm redirect to `/order-failed.html`, and verify **Retry Payment** re-opens Razorpay.
- [ ] **Admin Dashboard Check:** Confirm the live order appears under **Orders** and the callback/webhook events appear under **Performance** on `/admin.html`.
