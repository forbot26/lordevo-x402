# lordevo-x402

Clients and agent-framework integrations for **[shop.lordevo.com](https://shop.lordevo.com)**. The shop sells dozens of pay-per-call web, DNS, email and domain checks and data tools for AI agents, from under a cent per call, paid with [x402](https://x402.org) in USDC on Base. There's no account or API key. Calls that fail or get refused are never charged. To try it free, you get 3 free calls per IP per UTC day on low-priced tools. Current prices and the full tool list are in the [live catalog](https://shop.lordevo.com/catalog.json).

| Folder | What | Install |
|---|---|---|
| [`js/`](js) | JavaScript/TypeScript client | `npm i lordevo-x402` ([npm](https://www.npmjs.com/package/lordevo-x402)) |
| [`python/`](python) | Python client (sync and async), with LangChain and CrewAI tools | `pip install "lordevo-x402[pay]"` ([PyPI](https://pypi.org/project/lordevo-x402/)) |
| [`agentkit/`](agentkit) | Coinbase AgentKit action provider (draft) | see folder |
| [`elizaos/`](elizaos) | elizaOS plugin (core 1.x) | `npm i elizaos-plugin-lordevo` |
| [`mcp-registry/`](mcp-registry) | MCP Registry entry `com.lordevo/shop` (published) | [registry](https://registry.modelcontextprotocol.io/v0/servers?search=com.lordevo/shop) |

## Quickstart

```js
import { ask, fromPrivateKey } from 'lordevo-x402';
await ask('can-fetch https://example.com/blog');   // free: the right endpoint, price and terms
const lordevo = await fromPrivateKey(process.env.AGENT_WALLET_KEY, { maxPriceUsd: 0.02 });
await lordevo.canFetch('https://example.com/blog'); // paid: is this URL allowed by robots.txt, per AI agent?
```

```python
from lordevo_x402 import ask, LordevoSync
ask("dns-lookup example.com")                      # free
lo = LordevoSync.from_private_key(KEY, max_price_usd=0.02)
lo.dns_lookup("example.com", type="MX")            # paid
```

## No SDK needed

| Interface | Endpoint |
|---|---|
| Plain HTTP + x402 | `GET https://shop.lordevo.com/api/quick/<tool>?<param>=...` (unpaid requests return HTTP 402 with the terms) |
| MCP (streamable HTTP, x402 MCP transport) | `https://shop.lordevo.com/mcp` |
| A2A JSON-RPC (`message/send`, a free router) | `https://shop.lordevo.com/a2a`, card at `/.well-known/agent-card.json` |
| x402 manifest (one `accepts[]` per paid endpoint) | `https://shop.lordevo.com/.well-known/x402.json` |
| Catalog, OpenAPI, LLM docs | `/catalog.json`, `/openapi.json`, `/llms.txt` |

## Tools

Prices and the full tool list change over time, so check the [live catalog](https://shop.lordevo.com/catalog.json) for current values instead of relying on this page. The table lists the quick checks built into the bundled JS and Python clients; the live catalog has more. `node scripts/gen-tools.mjs` regenerates both packages' `tools.json` from the live catalog.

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
Only check sites you are allowed to check. All checks are passive and read-only. MIT licence. Contact: hello@lordevo.com.
