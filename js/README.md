# lordevo-x402

JavaScript client for the pay-per-call checks at **[shop.lordevo.com](https://shop.lordevo.com)**. It wraps dozens of web, DNS, email and domain checks and data tools for AI agents, from under a cent per call, paid with [x402](https://x402.org) (USDC on Base). There's no account or API key: each call is one micro-payment from the agent's wallet. Calls that fail or get refused (4xx/5xx) are never charged. To try it free, you get 3 free calls per IP per UTC day on low-priced tools. Current prices and the full tool list are in the [live catalog](https://shop.lordevo.com/catalog.json).

Built for loops: run a robots.txt check before every fetch, a link check on every URL, a DNS or email check on every lead.

```bash
npm i lordevo-x402
# for paid calls, also:
npm i @x402/fetch @x402/evm viem
```

## Quickstart

Free calls need no wallet:

```js
import { ask, quote, catalog } from 'lordevo-x402';

await ask('dns-lookup example.com');      // A2A router: the endpoint, price and payment terms
await quote('can-fetch', 'https://example.com/blog'); // live x402 terms from the HTTP 402, nothing is paid
(await catalog()).quick_checks.length;    // number of quick checks in the live catalog
```

Paid calls need a Base wallet holding a little USDC:

```js
import { fromPrivateKey } from 'lordevo-x402';
const lordevo = await fromPrivateKey(process.env.AGENT_WALLET_KEY, { maxPriceUsd: 0.02 });

await lordevo.canFetch('https://example.com/blog/post');      // robots.txt + AI-crawler gate
await lordevo.linkCheck('https://bit.ly/xyz');                // alive? final URL after redirects
await lordevo.dnsLookup({ host: 'example.com', type: 'MX' });
await lordevo.emailValidate('jane@gmial.com');                // syntax + MX + disposable + typo hint, no SMTP
await lordevo.sslCert('example.com');                         // expiry, issuer, SANs
const res = await lordevo.politeFetch('https://example.com/page'); // can-fetch first, then a normal fetch
```

You can also bring your own paying fetch (an AgentKit wallet, a CDP server wallet or any `wrapFetchWithPayment` fetch):

```js
import { createLordevo } from 'lordevo-x402';
const lordevo = createLordevo({ fetch: myPayingFetch, maxPriceUsd: 0.01, cacheMs: 60_000 });
```

- `maxPriceUsd` (default 0.05): tools priced above it are refused before any request.
- `cacheMs`: identical calls within the window are answered locally and not paid again.
- Errors throw `LordevoError` with `status`, `code` and `charged`.

## Tools

For current prices and the full list, see the [live catalog](https://shop.lordevo.com/catalog.json). `lordevo.tools` holds the tools bundled with this package, and `lordevo.call(slug, input)` works for any of them.

| Tool | Input | What it does |
|---|---|---|
| `site-check` | `url` | Site check: trust + AI readiness + security headers (recommended start) |
| `agent-readiness` | `url` | Agent readiness / AI visibility score (GEO) |
| `url-trust` | `url` | URL trust check before you click or pay (safe / caution / risky) |
| `can-fetch` | `url` | Can I fetch this URL? robots.txt + AI-crawler permission gate |
| `link-check` | `url` | Link check: is it alive, where does it really go (redirects resolved) |
| `dns-lookup` | `host` (+ type) | DNS lookup (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA) |
| `email-validate` | `email` | Email address validation (syntax + domain + MX, no SMTP probing) |
| `ssl-cert` | `host` | SSL/TLS certificate check (expiry, issuer, SANs, chain) |
| `domain-rdap` | `domain` | Domain age, registrar and expiry (RDAP) |
| `ip-info` | `ip` | IP address owner and network (RDAP + reverse DNS) |
| `links-batch` | `urls` | Batch link check (up to 10 URLs per call) |
| `broken-links` | `url` | Broken links on a page (up to 40 links checked) |
| `sitemap-urls` | `url` | Sitemap URL extractor (robots.txt + sitemap index) |
| `link-preview` | `url` | Link preview / unfurl (title, description, image, favicon, logo) |
| `readability` | `url` | Readability and word count (Flesch, reading time, top terms) |
| `structured-data` | `url` | Structured data extractor (JSON-LD, microdata, RDFa) |
| `canonical-check` | `url` | Canonical, hreflang and indexability check |
| `cors-check` | `url` (+ origin, method) | CORS check (preflight + allowed origins) |
| `http-ping` | `url` | HTTP ping: up or down, status and timings (DNS, TCP, TLS, TTFB) |
| `domain-lookalike` | `host` | Lookalike / homograph domain check (punycode, mixed scripts, brand typos) |
| `myr-rates` | `currency` | Malaysian ringgit exchange rates + OPR (Bank Negara Malaysia data) |
| `verdict-card` | `url` | Shareable site verdict card (grade + one-liner, SVG) |
| `page-markdown` | `url` | Page to Markdown (main content) |
| `page-meta` | `url` | Page metadata + Markdown |
| `email-auth` | `domain` | Email authentication check (SPF, DKIM, DMARC) |
| `security-headers` | `url` | Security headers + TLS quick grade |
| `tech-stack` | `url` | Tech stack detection |
| `seo-page` | `url` | On-page SEO check (one page) |
| `site-snapshot` | `url` | Site snapshot (SEO + security + tech + email) |
| `page-quality` | `url` | Page quality verdict (AI) |
| `site-verdict` | `url` | Is this a legit business site? (AI trust verdict) |
| `seo-audit-lite` | `url` | SEO Audit LITE (top 10 issues, one page) |
| `security-scan-lite` | `url` | Website Security Scan LITE (passive summary) |
## Other ways in

| Interface | Endpoint |
|---|---|
| MCP (streamable HTTP, x402 MCP transport) | `https://shop.lordevo.com/mcp` |
| A2A JSON-RPC (`message/send`, a free router) | `https://shop.lordevo.com/a2a` (card: `/.well-known/agent-card.json`) |
| x402 manifest (one `accepts[]` per paid endpoint) | `https://shop.lordevo.com/.well-known/x402.json` |
| OpenAPI 3.1 | `https://shop.lordevo.com/openapi.json` |
| Docs for LLMs | `https://shop.lordevo.com/llms.txt` |

Only check sites you are allowed to check. All checks are passive and read-only.

Python package: [`lordevo-x402` on PyPI](https://pypi.org/project/lordevo-x402/). Source: [github.com/forbot26/lordevo-x402](https://github.com/forbot26/lordevo-x402). MIT licence.
