# Pulpoffe website

A static, photo-led coffee website built around the supplied brand materials and visual references. Six original images were created in Canva AI and optimized to WebP. No videos or WebGL renderer are used.

Serve `dist` through an HTTP server. No build step is required. Google Fonts supplies Poppins and Cormorant Garamond, with system fallbacks.

Interactions include scroll reveals and gentle image parallax, collection filters, accessible coffee detail dialogs, mobile navigation, and a blend preference brief download. No order or enquiry is transmitted. Reduced motion is respected.

Imagery is illustrative; packaging, pricing, testimonials and contact details have not been invented.

Canva image creation workspace: https://www.canva.com/ai/thread/53d29246-3e16-4f31-804d-1029e1110b0f

Catalogue update: 24 documented coffee variants, search and collection filters, a device-local enquiry basket with quantity controls and download, compact homepage cards, and repeatable scroll animations. Razorpay is the selected future provider; live payments are not implemented or enabled because pack sizes, prices and payment account setup are missing. No order is submitted.


## Accounts and business enquiries

The website includes built-in email and password authentication powered by SQLite/D1. Customer registration, login, and enquiries are stored securely. Admin access is server-authorised for dmin@pulpoffe.com and configured via the ADMIN_EMAILS runtime secret.

### Demo Test Credentials
- **Customer Account:** `customer@pulpoffe.com` / `Password123!`
- **Admin Workspace:** `admin@pulpoffe.com` / `AdminPassword123!`

Customer and admin account pages, enquiry submission/history/status changes, and draft/published contact settings use the /api routes in worker/index.mjs. The nine backend tests cover authentication, access control, validation, customer isolation and contact-setting publication.

Build: node scripts/build-worker.mjs. Local QA: node scripts/local-preview.mjs --test-user binds 127.0.0.1 only with an explicit test identity. This option is not part of the production Worker. Test records remain in work/pulpoffe-preview, not the published archive.

## Checkout, tracking, and confirmation email

Run `npm run build` and `npm start` for the local checkout server. To simulate a guest payment, start with both Razorpay key variables empty. Set `ORDER_EMAIL_PREVIEW=1` to write each confirmation under `.data/order-email-previews/`. The preview contains the customer-facing email and tracking link.

For delivery through Resend, set `RESEND_API_KEY`, `ORDER_EMAIL_FROM` to a verified sender, and `PUBLIC_SITE_ORIGIN` to the public store origin. Configure `ORDER_DATA_DIR` on persistent storage and keep `ORDER_LINK_SECRET` stable across deployments. This preserves queued confirmations and existing tracking links. The Render free configuration needs persistent storage before using this checkout in production.

### Hostinger managed Node.js deployment

Use Node.js 24, the Other preset, `npm run build`, and `server.mjs` as the entry file. Set `NODE_ENV=production`, `PUBLIC_SITE_ORIGIN` to the deployment URL, and `ORDER_DATA_DIR` to a private writable directory outside the build, such as `~/.pulpoffe-hostinger-staging`. The app creates its tracking secret in that directory when no explicit `ORDER_LINK_SECRET` is provided. Back up the directory and use separate directories for staging and production.

Set `ORDER_EMAIL_DELIVERY=cron` for Hostinger managed hosting. To send through Hostinger Mail, set `ORDER_SMTP_USER` to the full mailbox address and `ORDER_SMTP_PASSWORD` to its app password or SMTP credential. The app sends as that mailbox using TLS on port 465. Alternatively, use the Resend settings above. Schedule `scripts/drain-order-email.mjs` with hPanel Cron Jobs and load the app's runtime settings with Node's `--env-file` option. VPS deployments can use the built-in periodic sender.

Production admin access requires an explicitly provisioned account. Set `ADMIN_BOOTSTRAP_EMAIL` and a unique `ADMIN_BOOTSTRAP_PASSWORD` of at least 16 characters on the server for the first start, then remove both bootstrap variables. Demo accounts are available to the local development server.

Four supplied estate photos and the Illustrator logo’s original vector paths replace the previous boxed logo and generated estate image. Videos are not used. Contact details start unpublished with sample placeholders in admin. No email or WhatsApp notification is sent automatically; the admin inbox is the enquiry destination.

