# elizaos-plugin-lordevo

An [elizaOS](https://github.com/elizaOS/eliza) plugin (core 1.x) for the website and domain checks at **[shop.lordevo.com](https://shop.lordevo.com)**: robots.txt gate, link check, DNS, email validation, SSL, RDAP, SEO and security. The checks cost from under a cent per call, paid with [x402](https://x402.org) in USDC on Base. There's no account or API key, and failed calls are never charged. To try it free, you get 3 free calls per IP per UTC day on low-priced tools. Current prices: [live catalog](https://shop.lordevo.com/catalog.json).

```bash
npm i elizaos-plugin-lordevo
```

```ts
import lordevoPlugin from "elizaos-plugin-lordevo";

export const character = {
  name: "Scout",
  plugins: [],            // or list "elizaos-plugin-lordevo" by name
  settings: { secrets: { LORDEVO_WALLET_PRIVATE_KEY: process.env.LORDEVO_WALLET_PRIVATE_KEY, LORDEVO_MAX_PRICE_USD: "0.02" } },
};
// project agent: { character, plugins: [lordevoPlugin] }
```

## Actions

| Action | Cost | What it does |
|---|---|---|
| `LORDEVO_ASK` | free | Finds the right check for a request (a tool name and/or a URL, domain, email or IP) and returns its endpoint, price and x402 terms through the shop's A2A endpoint. Needs no wallet. |
| `LORDEVO_CHECK` | paid per call (see the live catalog) | Runs that check and pays from `LORDEVO_WALLET_PRIVATE_KEY`, for example "can-fetch https://example.com/blog", "dns-lookup example.com MX" or "email-validate jane@example.com". Refuses any check priced above `LORDEVO_MAX_PRICE_USD` (default 0.02). |

## Settings

| Setting | Required | Notes |
|---|---|---|
| `LORDEVO_WALLET_PRIVATE_KEY` | only for `LORDEVO_CHECK` | A Base wallet holding a little USDC. Keep it secret and use a dedicated low-balance wallet. |
| `LORDEVO_MAX_PRICE_USD` | no | Per-call cap. Default 0.02. |
| `LORDEVO_BASE_URL` | no | Default `https://shop.lordevo.com`. |

For tests or a custom wallet, use `createLordevoPlugin({ client })` to inject your own paying client.

The test suite loads the plugin into a real `AgentRuntime` from `@elizaos/core` 1.7.2, with no LLM and no database. It runs both handlers against mocks, then makes one free live call through `/a2a`. Run it with `npm test`.

Built on [`lordevo-x402`](https://www.npmjs.com/package/lordevo-x402). Source: [github.com/forbot26/lordevo-x402](https://github.com/forbot26/lordevo-x402/tree/main/elizaos). MIT licence.

elizaOS no longer accepts third-party plugins in its registry, so you install this plugin from npm.
