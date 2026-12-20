# Merchant Image Preflight

Review product image catalogs before upload using a browser-local workspace and an MCP metadata service.

[Live workspace](https://merchant-image-preflight.pages.dev/) · [MCP endpoint](https://merchant-image-preflight.pages.dev/mcp)

## Browser workflow

Load local images or the synthetic sample catalog. Inspect dimensions, byte size, file format, duplicate hashes, sampled border color and sharpness signals. Mark promotional overlays manually, choose image roles, save a comparison baseline, and export CSV or JSON. Download a white-background JPEG copy with aspect-preserving placement. Small images are not upscaled.

Image pixels stay in the browser. Visual signals are heuristics and do not establish image quality or policy compliance. The workspace does not fetch image URLs or detect promotional overlays automatically. Google decides final approval.

The policy reference follows [Google Merchant Center image link guidance](https://support.google.com/merchants/answer/6324350?hl=en). Google announces a 500 × 500 minimum beginning January 31, 2027 and recommends 1500 × 1500 or larger. The tool treats the 16 MB file limit conservatively as 16,000,000 bytes. Check current policy before submission.

## MCP and payments

Eight tools cover image inspection, batch reports, revision comparisons, resize planning, URL syntax, CSV export, policy references and purchase options. The free batch preview accepts eight images. Send JSON with an `items` array to `POST /v1/preview`. Each item requires `id`, `width`, `height`, `bytes` and `mime`. Optional fields include `role`, `url`, `sha256`, `hasOverlay` and `metrics`. An optional ISO date `asOf` controls the dated checks.

`POST /v1/image-report` accepts up to 128 items for US$3 via x402 USDC on Base. Stripe checkout uses `POST /v1/checkout` and `POST /v1/stripe-report` with the identical body and the checkout ID in `stripe-checkout-session`. Configure `STUDIO_STRIPE_SECRET_KEY` to enable checkout. Manual methods are listed by `GET /payments` and require separate delivery. The browser batch unlock uses Stripe when configured. Local UI restrictions are not a security boundary.

## Development

Use Node.js 22 or newer. Run `npm ci`, `npm test` and `npm run build:pages`. Run `node serve.mjs` for the local workspace at http://127.0.0.1:18878. The build produces a Cloudflare Pages advanced-mode Worker module. The deployment script requires Cloudflare credentials and the `nodejs_compat` flag. Functions share account quotas and may incur usage charges.

MIT licensed.
