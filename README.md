# lordevo-x402

Clients and agent-framework integrations for **[shop.lordevo.com](https://shop.lordevo.com)**. The shop sells 33 pay-per-call web, DNS, email and domain checks for AI agents, priced $0.01–$0.03 per call and paid with [x402](https://x402.org) in USDC on Base. There's no account or API key. Calls that fail or get refused are never charged.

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
await lordevo.canFetch('https://example.com/blog'); // $0.01: is this URL allowed by robots.txt, per AI agent?
```

```python
from lordevo_x402 import ask, LordevoSync
ask("dns-lookup example.com")                      # free
lo = LordevoSync.from_private_key(KEY, max_price_usd=0.02)
lo.dns_lookup("example.com", type="MX")            # $0.01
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

These are the live prices from [catalog.json](https://shop.lordevo.com/catalog.json). Run `node scripts/gen-tools.mjs` to regenerate both packages' `tools.json`.

| Tool | Input | Price | What it does |
|---|---|---|---|
| `site-check` | `url` | $0.03 | Site check: trust + AI readiness + security headers (recommended start) |
| `agent-readiness` | `url` | $0.03 | Agent readiness / AI visibility score (GEO) |
| `url-trust` | `url` | $0.01 | URL trust check before you click or pay (safe / caution / risky) |
| `can-fetch` | `url` | $0.01 | Can I fetch this URL? robots.txt + AI-crawler permission gate |
| `link-check` | `url` | $0.01 | Link check: is it alive, where does it really go (redirects resolved) |
| `dns-lookup` | `host` (+ type) | $0.01 | DNS lookup (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA) |
| `email-validate` | `email` | $0.01 | Email address validation (syntax + domain + MX, no SMTP probing) |
| `ssl-cert` | `host` | $0.01 | SSL/TLS certificate check (expiry, issuer, SANs, chain) |
| `domain-rdap` | `domain` | $0.01 | Domain age, registrar and expiry (RDAP) |
| `ip-info` | `ip` | $0.01 | IP address owner and network (RDAP + reverse DNS) |
| `links-batch` | `urls` | $0.02 | Batch link check (up to 10 URLs per call) |
| `broken-links` | `url` | $0.02 | Broken links on a page (up to 40 links checked) |
| `sitemap-urls` | `url` | $0.01 | Sitemap URL extractor (robots.txt + sitemap index) |
| `link-preview` | `url` | $0.01 | Link preview / unfurl (title, description, image, favicon, logo) |
| `readability` | `url` | $0.01 | Readability and word count (Flesch, reading time, top terms) |
| `structured-data` | `url` | $0.01 | Structured data extractor (JSON-LD, microdata, RDFa) |
| `canonical-check` | `url` | $0.01 | Canonical, hreflang and indexability check |
| `cors-check` | `url` (+ origin, method) | $0.01 | CORS check (preflight + allowed origins) |
| `http-ping` | `url` | $0.01 | HTTP ping: up or down, status and timings (DNS, TCP, TLS, TTFB) |
| `domain-lookalike` | `host` | $0.01 | Lookalike / homograph domain check (punycode, mixed scripts, brand typos) |
| `myr-rates` | `currency` | $0.01 | Malaysian ringgit exchange rates + OPR (Bank Negara Malaysia data) |
| `verdict-card` | `url` | $0.02 | Shareable site verdict card (grade + one-liner, SVG) |
| `page-markdown` | `url` | $0.01 | Page to Markdown (main content) |
| `page-meta` | `url` | $0.01 | Page metadata + Markdown |
| `email-auth` | `domain` | $0.01 | Email authentication check (SPF, DKIM, DMARC) |
| `security-headers` | `url` | $0.01 | Security headers + TLS quick grade |
| `tech-stack` | `url` | $0.02 | Tech stack detection |
| `seo-page` | `url` | $0.02 | On-page SEO check (one page) |
| `site-snapshot` | `url` | $0.03 | Site snapshot (SEO + security + tech + email) |
| `page-quality` | `url` | $0.01 | Page quality verdict (AI) |
| `site-verdict` | `url` | $0.02 | Is this a legit business site? (AI trust verdict) |
| `seo-audit-lite` | `url` | $0.03 | SEO Audit LITE (top 10 issues, one page) |
| `security-scan-lite` | `url` | $0.03 | Website Security Scan LITE (passive summary) |
Only check sites you are allowed to check. All checks are passive and read-only. MIT licence. Contact: hello@lordevo.com.
