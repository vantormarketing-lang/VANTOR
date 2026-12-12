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
