// Offline tests: a fake paying fetch; nothing is paid.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLordevo, TOOLS, toolUrl, quote, ask, catalog } from '../src/index.js';

const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...headers } });

test('33 tools with prices, every tool has a camelCase method', () => {
  assert.equal(Object.keys(TOOLS).length, 33);
  const lo = createLordevo({ fetch: async () => json({}) });
  for (const [k, t] of Object.entries(TOOLS)) { assert.ok(t.price_usd >= 0.01 && t.price_usd <= 0.03, k); assert.equal(typeof lo[k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())], 'function', k); }
});

test('builds URLs, enforces the price cap and input before any request', async () => {
  const calls = []; const lo = createLordevo({ fetch: async u => { calls.push(u); return json({ ok: true }); }, maxPriceUsd: 0.02 });
  await lo.dnsLookup({ host: 'example.com', type: 'MX', junk: 'x' });
  await lo.canFetch('https://example.com/a?b=1');
  assert.deepEqual(calls, ['https://shop.lordevo.com/api/quick/dns-lookup?host=example.com&type=MX', 'https://shop.lordevo.com/api/quick/can-fetch?url=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1']);
  await assert.rejects(lo.siteCheck('example.com'), /above maxPriceUsd/);
  await assert.rejects(lo.emailValidate({}), /needs "email"/);
  assert.equal(calls.length, 2);
  assert.throws(() => toolUrl('nope', 'x'), /Unknown/);
});

test('errors carry status and charged=false; cache and politeFetch gate', async () => {
  let n = 0; const lo = createLordevo({ fetch: async () => { n++; return n === 1 ? json({ error: 'bad_host', message: 'Give a public host name', charged: false }, 400) : json({ allowed: false, agents: { '*': false } }); }, cacheMs: 60000 });
  await assert.rejects(lo.sslCert('localhost'), e => e.status === 400 && e.code === 'bad_host' && e.charged === false);
  await assert.rejects(lo.politeFetch('https://example.com/private'), e => e.code === 'robots_disallowed');
  await lo.httpPing('https://example.com'); await lo.httpPing('https://example.com');
  assert.equal(n, 3, 'second identical call served from cache');
});

test('free helpers: quote reads the 402, ask uses A2A, catalog', async () => {
  const pr = { x402Version: 2, accepts: [{ scheme: 'exact', network: 'eip155:8453', amount: '10000', asset: '0xA', payTo: '0xB' }] };
  const f = async (u, init) => {
    if (u.endsWith('/catalog.json')) return json({ quick_checks: [] });
    if (u.endsWith('/a2a')) { const b = JSON.parse(init.body); assert.equal(b.method, 'message/send'); return json({ jsonrpc: '2.0', id: 1, result: { kind: 'message', role: 'agent', parts: [{ kind: 'text', text: 'hi' }, { kind: 'data', data: { intent: 'help' } }] } }); }
    return json({}, 402, { 'payment-required': Buffer.from(JSON.stringify(pr)).toString('base64') });
  };
  const q = await quote('dns-lookup', 'example.com', { fetch: f });
  assert.equal(q.price_usd, 0.01); assert.equal(q.network, 'eip155:8453');
  assert.deepEqual(await ask('help', { fetch: f }), { text: 'hi', intent: 'help' });
  assert.deepEqual(await catalog({ fetch: f }), { quick_checks: [] });
});
