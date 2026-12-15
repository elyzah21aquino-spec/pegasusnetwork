# PEGASUSPVP Store Integration

## Current behavior

The storefront is ready to render a verified public catalogue, filter/search products, persist a cart in the visitor's browser, calculate the displayed subtotal, collect the destination Minecraft username, and hand the order to a trusted checkout service.

This repository did **not** include the live PegasusPvP product catalogue, prices, product terms, payment provider, order API, webhook, or Minecraft delivery endpoint. Therefore, the store ships with an empty catalogue and checkout disabled. It does not make up prices, capture card details, create fake orders, or display a successful-payment state.

## Public browser configuration

Edit `js/store-config.js`. This file is public on GitHub Pages. Only put public display information and public URLs in it. Never add passwords, payment API secrets, Supabase service-role keys, database credentials, or private tokens.

```js
window.PEGASUS_STORE_CONFIG = {
  catalogueUrl: 'https://YOUR-TRUSTED-API.example/store/catalogue',
  checkoutUrl: 'https://YOUR-TRUSTED-API.example/store/checkout',
  paymentHosts: ['YOUR-APPROVED-PAYMENT-HOST.example'],
  products: []
};
```

The example host names above are placeholders and must be replaced with domains actually issued by the selected provider. `paymentHosts` must contain the exact hostname used by the provider's hosted payment page. The storefront only redirects to HTTPS payment URLs whose hostname is in that allowlist.

Alternatively, an official public catalogue can be embedded in the `products` array. Do not use both an embedded catalogue and a catalogue URL unless you intentionally want the URL to be authoritative; when `catalogueUrl` is set, its response takes precedence.

### Catalogue format

The catalogue endpoint must return JSON in either of these shapes:

- an array of products; or
- an object with a `products` array.

Each product must provide:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Stable product ID; letters/numbers/underscore/hyphen only |
| `name` | string | Public product name |
| `category` | string | Real category, for example Ranks or Gold Coins, only if the server actually sells it |
| `description` | string | Accurate public description |
| `priceMinor` | integer | Amount in the smallest currency unit (for example cents); never a formatted string |
| `currencyCode` | string | ISO 4217 three-letter currency code such as `USD` or `PHP` |
| `active` | boolean | Set false to show a listing as unavailable; defaults to true |
| `featured` | boolean | Optional featured placement |
| `image` | string | Optional HTTPS image URL or same-site image path |
| `features` | string array | Optional list of verified product benefits |
| `terms` | string | Optional purchase/delivery terms shown on the product card |
| `quantityLimit` | integer | Optional maximum quantity from 1 to 10; defaults to 1 |

All products on one page must use the same currency. `priceMinor` is only display data: the checkout service must look up the current server-side price by product ID and must ignore any client-supplied amount.

A catalogue response with invalid, duplicate, mixed-currency, or incomplete entries is rejected rather than partially trusted. Product text is inserted as text, not executable HTML.

## Checkout API contract

The browser sends a `POST` request to `checkoutUrl` with `Content-Type: application/json`:

```json
{
  "player": {
    "minecraftUsername": "VerifiedInGameName",
    "email": "optional@example.com"
  },
  "items": [
    { "productId": "official-product-id", "quantity": 1 }
  ],
  "acceptedTerms": true
}
```

The `email` property is omitted when the player leaves it blank. The browser intentionally sends product IDs and quantities only; it does not send or control authoritative prices, discounts, tax, or delivery commands.

The checkout service must:

1. Validate the Minecraft username and all product IDs/quantities on the server. Do not trust a typed username as proof of ownership; require an authenticated Minecraft-account link or an in-game ownership verification challenge before delivery.
2. Load active product prices, currency, purchase limits, and terms from its trusted catalogue/database.
3. Recalculate the order total server-side, including provider fees/tax where applicable.
4. Create a pending order with a unique order ID before redirecting.
5. Create the hosted payment session using secret credentials held only on the server.
6. Return JSON containing both `orderId` and `redirectUrl`, for example:

   ```json
   {
     "orderId": "server-generated-order-id",
     "redirectUrl": "https://YOUR-APPROVED-PAYMENT-HOST.example/hosted-checkout/..."
   }
   ```

7. Send the proper CORS headers for the deployed PegasusPvP website origin, rate-limit the endpoint, validate request size and content, and prevent abuse/replay.
8. Confirm payment only through a verified provider webhook or server-to-server verification. A browser redirect is not proof of payment.
9. Record pending, paid, failed, refunded, and delivery states in the order system.
10. Deliver products through the configured server-side Minecraft integration only after verified payment. Make delivery idempotent so webhook retries cannot grant the same purchase twice.

The browser checks that the returned payment URL uses HTTPS and an explicitly allowlisted hostname. The browser never receives provider secrets and never grants ranks, coins, permissions, or items.

## Order history and account linking

Order history, user account association, refunds, and delivery reconciliation require a trusted backend and a reviewed private data model. The current bundle has no commerce schema or order API. This work deliberately does not add Supabase tables, change existing Auth/RLS policies, or create an assumed database structure. Connect the current account system only after the actual order backend and identity-verification contract are known.

## GitHub Pages deployment notes

GitHub Pages serves static files; it cannot run a secret-bearing payment API. Host the catalogue and checkout endpoints on a trusted server/serverless provider, configure CORS for the live PegasusPvP site origin, and set the public URLs in `js/store-config.js`. `env.example` is a deployment checklist only; GitHub Pages does not read it automatically.

The current changes add only `store.html`, `css/store.css`, `js/store-config.js`, `js/store.js`, and this integration guide (plus project documentation). Existing Supabase migrations/client configuration, `.github/workflows/static.yml`, database data, and protected `/services` paths are not changed.
