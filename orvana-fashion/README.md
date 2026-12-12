# ORVANA Fashion Marketplace — Prototype

A responsive Arabic-first clothing marketplace prototype based on the approved ORVANA reference design.

## Preview locally
Open `index.html` in a browser. The page uses external image assets, Google Fonts, and Google's `model-viewer` component.

## Cloudflare Pages
Create a new Pages project connected to this repository and choose the `clothing-marketplace` branch.

- Framework preset: None
- Root directory: `orvana-fashion`
- Build command: leave empty
- Build output directory: `.`

The live Pages URL is created by Cloudflare after the project is connected and deployed.

## Prototype scope
- Arabic-first responsive clothing marketplace UI
- Brand filters, category filters, product search, product details, cart counter
- Interactive human 3D viewer with drag-to-rotate controls
- Sample catalog and sample imagery

## 3D model
The demo viewer uses Mint's Realistic Human GLB, released under CC0 1.0. It is a static human model. Real garment swapping on the body is not implemented yet: that requires compatible 3D garment assets (or a rigged avatar plus garment fitting/skin weights) for each supported product and color.

Model source: https://mint.gg/free-3d-models/realistic-human


Deployment trigger: GitHub Actions deploys this folder to Cloudflare Pages when this branch changes.


## Production backend foundation (provisioned)
A dedicated Neon project named **ORVANA Fashion** has been created in `aws-eu-central-1`, with a `production` branch and an `orvana` database. The following schema is provisioned:

- `brands`, `products` — brand catalog, product variants, prices and stock
- `customers`, `orders`, `order_items` — checkout and order records
- `brand_applications` — incoming brand onboarding requests
- `neon_auth` — Managed Better Auth tables provisioned for future admin/brand accounts

The database schema and auth service exist, but the static storefront is not yet connected to the API. Do not enter real customer orders or credentials until the API authorization, checkout validation, and deployment configuration are completed.

## Remaining production integrations
- Deploy a server-side API and connect it to the Neon database using server-only secrets.
- Configure admin and brand-owner roles and permissions.
- Connect product image uploads to object storage.
- Connect a real payment provider and shipping workflow before enabling online payments or live fulfillment.
- Run end-to-end tests for registration, catalog updates, inventory, checkout, and order management.
