# ORVANA Fashion Marketplace

Arabic-first multi-brand clothing marketplace. Every approved brand can have its own storefront while its active products appear in the shared marketplace.

## Local preview
Open index.html in a browser. Product imagery and fonts are loaded from external sources.

## Cloudflare Pages deployment
- Git branch: clothing-marketplace
- Pages project: orvana-fashion
- Root directory / build output: orvana-fashion / .
- Build command: none (GitHub Actions installs the Functions dependency and deploys with Wrangler).

## Current application modules
- Public marketplace storefront with category filters, brand filtering, product search and product details.
- Live catalog endpoint: GET /api/catalog.
- Brand application form endpoint: POST /api/brand-applications.
- Cash-on-delivery order endpoint: POST /api/orders with server-side input validation, serialized stock reservation to prevent concurrent overselling, and database order records.
- Admin dashboard: /admin.html, for adding and managing brands and products, tracking incoming orders, and reviewing brand applications.
- Protected admin APIs: /api/admin/brands, /api/admin/products, and /api/admin/operations (orders + brand applications).
- Browser cart persists between visits on the same device.
- Human 3D model viewer supports drag rotation. It is not a true garment try-on yet; that requires fitted, rigged 3D clothing assets for each supported product.

## Cloudflare Pages environment setup

Open Cloudflare Dashboard → Workers & Pages → orvana-fashion → Settings → Variables and Secrets. Add these Production secrets/variables:

1. `DATABASE_URL` — the pooled connection string for the Neon project ORVANA Fashion, database `orvana`. Keep it server-side; never put it in browser code or commit it to GitHub.
2. `SESSION_SECRET` — a fresh random secret of at least 32 characters used to sign secure admin and brand sessions.
3. `OWNER_SETUP_KEY` — a separate one-time owner bootstrap key. Do not reuse a password or expose this value in the browser.
4. `NEON_STORAGE_ACCESS_KEY_ID` — Neon storage credential ID, stored as a Production secret.
5. `NEON_STORAGE_SECRET_ACCESS_KEY` — matching Neon S3 secret, stored as a Production secret.

### Product image storage

Product photos are stored in Neon Object Storage, bucket `orvana-product-images`, in the ORVANA Fashion production branch (Frankfurt / `eu-central-1`). The Cloudflare Pages Functions connect to the branch's S3-compatible endpoint using a scoped Neon credential. The credential must have `storage:read` and `storage:write` scopes. Keep both values in Cloudflare Production Secrets; never commit them or expose them in browser code.

The admin and brand dashboards support uploading up to five JPG, PNG, or WebP images per product (5 MB maximum per image). Uploads require an active platform-admin or brand session. Images are served through the site's `/media/products/` route. Existing external image URLs remain supported.

After adding or changing environment secrets, redeploy the latest commit so Pages Functions receive the new values.

## Neon backend
Project: ORVANA Fashion (`silent-pond-98215358`), region `aws-eu-central-1`, database `orvana`, branch `br-holy-silence-bg1nhr4w`.
The provisioned schema includes brands, products, customers, orders, order_items, brand_applications, and Neon Auth tables.

## Production integrations still required before a public commercial launch
- Complete end-to-end verification of the current role-based, server-side admin and brand sessions, and rotate the one-time owner setup secret after the owner account is created.
- Add actual brands and products with verified images, prices, sizes, colors, and stock. The current production catalog may still be empty.
- Create and test secure brand-owner accounts and confirm each brand can access only its own inventory and orders.
- Connect a payment provider and shipping carrier; the current order flow is cash-on-delivery only with a temporary flat shipping fee.
- Add transactional email / SMS notifications, cancellation and returns workflows.
- Complete real 3D garment fitting assets and test on supported mobile devices.
- Perform end-to-end security, privacy, accessibility, inventory-race and checkout tests.

Do not treat this as a fully commercial launch until the required secrets are configured and the remaining integrations and tests are complete.
