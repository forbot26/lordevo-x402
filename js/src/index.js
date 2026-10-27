// lordevo-x402: client for the pay-per-call checks at https://shop.lordevo.com (x402, USDC on Base).
// Paid calls need a fetch that handles HTTP 402 (wrapFetchWithPayment from @x402/fetch, or fromPrivateKey()).
// catalog(), quote() and ask() are free and need no wallet.
import TOOLS_JSON from './tools.json' with { type: 'json' };

export const BASE_URL = 'https://shop.lordevo.com';
export const TOOLS = Object.fromEntries(TOOLS_JSON.tools.map(t => [t.slug, t]));
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export class LordevoError extends Error {
  constructor(status, body) { super(body?.message || `HTTP ${status}`); this.name = 'LordevoError'; this.status = status; this.code = body?.error || null; this.charged = body?.charged ?? null; this.body = body; }
}

/** Builds the endpoint URL for a tool; throws on unknown tool or missing input (before any request). */
export function toolUrl(slug, input = {}, baseUrl = BASE_URL) {
  const t = TOOLS[slug]; if (!t) throw new TypeError(`Unknown Lordevo tool: ${slug}`);
  const v = typeof input === 'string' ? { [t.param]: input } : input || {};
  if (v[t.param] == null || v[t.param] === '') throw new TypeError(`${slug} needs "${t.param}" (${t.param_description})`);
  const qs = new URLSearchParams(); qs.set(t.param, String(v[t.param]));
  for (const o of Object.keys(t.options || {})) if (v[o] != null) qs.set(o, String(v[o]));
  return `${baseUrl}/api/quick/${slug}?${qs}`;
}

/** Free: the live catalog (tools, prices, services). */
export async function catalog({ baseUrl = BASE_URL, fetch: f = globalThis.fetch } = {}) {
  const r = await f(`${baseUrl}/catalog.json`, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new LordevoError(r.status, null);
  return r.json();
}

/** Free: the live x402 terms for one call, without paying (reads the HTTP 402). */
export async function quote(slug, input, { baseUrl = BASE_URL, fetch: f = globalThis.fetch } = {}) {
  const url = toolUrl(slug, input, baseUrl);
  const r = await f(url, { headers: { accept: 'application/json' } });
  const body = await r.json().catch(() => null);
  if (r.status !== 402) throw new LordevoError(r.status, body);
  const h = r.headers.get('payment-required');
  const pr = h ? JSON.parse(Buffer.from(h, 'base64').toString('utf8')) : null;
  const a = pr?.accepts?.[0] || body?.accepts?.[0];
  const amount = String(a?.amount ?? a?.maxAmountRequired);
  return { tool: slug, url, price_usd: Number(amount) / 1e6, amount, asset: a?.asset, network: a?.network, payTo: a?.payTo, scheme: a?.scheme, x402: pr || body };
}

/** Free: ask the shop's A2A router which check fits a request ("dns-lookup example.com"); returns endpoint, price and terms. */
export async function ask(text, { baseUrl = BASE_URL, fetch: f = globalThis.fetch } = {}) {
  const r = await f(`${baseUrl}/a2a`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'message/send', params: { message: { kind: 'message', role: 'user', messageId: `m-${Date.now()}-${Math.random().toString(36).slice(2)}`, parts: [{ kind: 'text', text: String(text) }] } } }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || j?.error) throw new LordevoError(r.status, j?.error || null);
  const parts = j.result?.parts || [];
  return { text: parts.find(p => p.kind === 'text')?.text ?? '', ...(parts.find(p => p.kind === 'data')?.data || {}) };
}

/**
 * Paid client. opts.fetch: a payment-enabled fetch. maxPriceUsd: refuse tools priced above this (default 0.05).
 * cacheMs: client-side memo of identical calls (default 0 = off).
 */
export function createLordevo({ fetch: pf, baseUrl = BASE_URL, maxPriceUsd = 0.05, cacheMs = 0 } = {}) {
  if (typeof pf !== 'function') throw new TypeError('createLordevo needs a payment-enabled fetch (see README).');
  const memo = new Map();
  async function call(slug, input = {}) {
    const t = TOOLS[slug]; if (!t) throw new TypeError(`Unknown Lordevo tool: ${slug}`);
    if (t.price_usd > maxPriceUsd) throw new RangeError(`${slug} costs $${t.price_usd}, above maxPriceUsd $${maxPriceUsd}`);
    const url = toolUrl(slug, input, baseUrl);
    const hit = cacheMs && memo.get(url); if (hit && Date.now() - hit.at < cacheMs) return hit.out;
    const r = await pf(url, { headers: { accept: 'application/json' } });
    const body = await r.json().catch(() => null);
    if (!r.ok) throw new LordevoError(r.status, body);
    if (cacheMs) { memo.set(url, { at: Date.now(), out: body }); if (memo.size > 1000) memo.delete(memo.keys().next().value); }
    return body;
  }
  const api = { call, tools: TOOLS, catalog: () => catalog({ baseUrl }), quote: (s, i) => quote(s, i, { baseUrl }), ask: t => ask(t, { baseUrl }) };
  for (const slug of Object.keys(TOOLS)) api[camel(slug)] = input => call(slug, input);

  /** Fetch a URL only if robots.txt allows it: one can-fetch call per URL+agent, remembered for 10 minutes. */
  const gate = new Map();
  api.politeFetch = async (url, init, { agent = '*' } = {}) => {
    const key = `${agent}|${url}`; let g = gate.get(key);
    if (!g || Date.now() - g.at > 600e3) { g = { at: Date.now(), v: await call('can-fetch', { url }) }; gate.set(key, g); if (gate.size > 5000) gate.delete(gate.keys().next().value); }
    const ok = agent === '*' ? g.v.allowed : (g.v.agents?.[agent] ?? g.v.allowed);
    if (!ok) throw new LordevoError(403, { error: 'robots_disallowed', message: `${url} is disallowed for ${agent} by robots.txt`, verdict: g.v });
    return globalThis.fetch(url, init);
  };
  return api;
}

/** Convenience: a paying client from a private key (USDC on Base mainnet). Needs @x402/fetch, @x402/evm and viem installed. */
export async function fromPrivateKey(privateKey, opts = {}) {
  const [{ x402Client, wrapFetchWithPayment }, { registerExactEvmScheme }, { privateKeyToAccount }] = await Promise.all([import('@x402/fetch'), import('@x402/evm/exact/client'), import('viem/accounts')]);
  const client = new x402Client();
  registerExactEvmScheme(client, { signer: privateKeyToAccount(privateKey) });
  return createLordevo({ ...opts, fetch: wrapFetchWithPayment(globalThis.fetch, client) });
}
