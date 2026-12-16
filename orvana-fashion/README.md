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

### Product image storage (required for direct uploads)

Create an R2 bucket in Cloudflare, for example `orvana-product-images`. Then open the Pages project → Settings → Functions → R2 bucket bindings and add:

- Variable name: `PRODUCT_IMAGES`
- R2 bucket: `orvana-product-images`

Redeploy after adding the binding. The admin and brand dashboards then support uploading up to five JPG, PNG, or WebP images per product (5 MB maximum per image). Images are stored in the private R2 bucket and served through the site's `/media/products/` route.

If the R2 binding is missing, the upload endpoint returns a clear setup message; existing external image URLs remain supported.

Save the settings and redeploy the latest commit. The storefront uses the live API catalog when the database is connected. Add real brands and products before customers can place meaningful orders.

## Neon backend
Project: ORVANA Fashion (silent-pond-98215358), region aws-eu-central-1, database orvana, branch production.
The provisioned schema includes brands, products, customers, orders, order_items, brand_applications, and Neon Auth tables. Neon Auth is enabled and the production Pages origin has been added to its trusted domains.

## Production integrations still required before a public commercial launch
- Complete end-to-end verification of the current role-based, server-side admin and brand sessions, and rotate the one-time owner setup secret after the owner account is created.
- Add actual brands and products with verified images, prices, sizes, colors, and stock. The current production catalog is empty.
- Add secure brand-owner accounts and isolate each brand's inventory and order access.
- Configure product image storage and upload permissions.
- Connect a payment provider and shipping carrier; the current order flow is cash-on-delivery only with a temporary flat shipping fee.
- Add transactional email / SMS notifications, cancellation and returns workflows.
- Complete real 3D garment fitting assets and test on supported mobile devices.
- Perform end-to-end security, privacy, accessibility, inventory-race and checkout tests.

Do not treat this as a fully commercial launch until the required secrets are configured and the remaining integrations and tests are complete.
