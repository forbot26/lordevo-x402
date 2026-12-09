# lordevo-x402 (Python)

Python client for the pay-per-call checks at **[shop.lordevo.com](https://shop.lordevo.com)**. It wraps dozens of web, DNS, email and domain checks and data tools for AI agents, from under a cent per call, paid with [x402](https://x402.org) (USDC on Base). There's no account or API key: each call is one micro-payment from the agent's wallet. Calls that fail or get refused (4xx/5xx) are never charged. LangChain and CrewAI tools are included. To try it free, you get 3 free calls per IP per UTC day on low-priced tools. Current prices and the full tool list are in the [live catalog](https://shop.lordevo.com/catalog.json).

```bash
pip install lordevo-x402            # free helpers
pip install "lordevo-x402[pay]"     # paid calls (x402 + eth-account)
pip install "lordevo-x402[pay,langchain]"   # or [pay,crewai]
```

## Quickstart

Free calls need no wallet:

```python
from lordevo_x402 import ask, quote, catalog

ask("dns-lookup example.com")            # A2A router: the endpoint, price and payment terms
quote("can-fetch", "https://example.com/blog")   # live x402 terms from the HTTP 402, nothing is paid
len(catalog()["quick_checks"])           # number of quick checks in the live catalog
```

Paid calls need a Base wallet holding a little USDC:

```python
import os
from lordevo_x402 import LordevoSync, Lordevo

lo = LordevoSync.from_private_key(os.environ["AGENT_WALLET_KEY"], max_price_usd=0.02)
lo.can_fetch("https://example.com/blog/post")    # robots.txt + AI-crawler gate
lo.dns_lookup("example.com", type="MX")          # paid
lo.email_validate("jane@gmial.com")              # syntax + MX + disposable + typo hint, no SMTP

# async
async with Lordevo.from_private_key(os.environ["AGENT_WALLET_KEY"]) as alo:
    await alo.link_check("https://bit.ly/xyz")
```

- `max_price_usd` (default 0.05): tools priced above it are refused before any request.
- `cache_seconds`: identical calls within the window are answered locally and not paid again.
- Errors raise `LordevoError` with `status`, `code` and `charged`.
- You can also pass your own paying client: `Lordevo(x402HttpxClient(...))` or `LordevoSync(x402_requests(...))`.

## LangChain and CrewAI

```python
from lordevo_x402.langchain import langchain_tools
tools = langchain_tools(sync_client=lo, only=["can-fetch", "link-check", "dns-lookup"])

from lordevo_x402.crewai import crewai_tools
agent = Agent(role="Researcher", goal="...", backstory="...", tools=crewai_tools(lo, only=["can-fetch", "link-check"]))
```

## Tools

For current prices and the full list, see the [live catalog](https://shop.lordevo.com/catalog.json). Call any of them with `lo.call(slug, value, **options)` or as a method (`lo.dns_lookup`).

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
| A2A JSON-RPC (`message/send`, a free router) | `https://shop.lordevo.com/a2a` |
| x402 manifest | `https://shop.lordevo.com/.well-known/x402.json` |
| OpenAPI 3.1 | `https://shop.lordevo.com/openapi.json` |

Only check sites you are allowed to check. All checks are passive and read-only.

JavaScript package: [`lordevo-x402` on npm](https://www.npmjs.com/package/lordevo-x402). Source: [github.com/forbot26/lordevo-x402](https://github.com/forbot26/lordevo-x402). MIT licence.
