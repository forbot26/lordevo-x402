// Loads the plugin into a real elizaOS AgentRuntime (no LLM, no database) and runs both action handlers:
// mocked router + mocked paying client, then one free live call through https://shop.lordevo.com/a2a.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AgentRuntime } from '@elizaos/core';
import lordevoPlugin, { createLordevoPlugin } from '../dist/index.js';

const memory = text => ({ entityId: '00000000-0000-0000-0000-000000000001', roomId: '00000000-0000-0000-0000-000000000002', content: { text, source: 'test' } });
const a2a = data => async (url, init) => {
  assert.ok(String(url).endsWith('/a2a')); assert.equal(JSON.parse(init.body).method, 'message/send');
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { kind: 'message', role: 'agent', parts: [{ kind: 'text', text: data.text }, { kind: 'data', data }] } }), { status: 200, headers: { 'content-type': 'application/json' } });
};
async function runtimeWith(plugin, settings = {}) {
  const rt = new AgentRuntime({ character: { name: 'Tester', bio: ['test agent'], settings: { secrets: settings } }, plugins: [] });
  await rt.registerPlugin(plugin);
  return rt;
}

test('registers in an elizaOS AgentRuntime with both actions', async () => {
  const rt = await runtimeWith(lordevoPlugin);
  const names = rt.actions.map(a => a.name);
  assert.ok(names.includes('LORDEVO_ASK') && names.includes('LORDEVO_CHECK'), names.join(','));
  const check = rt.actions.find(a => a.name === 'LORDEVO_CHECK');
  assert.equal(await check.validate(rt, memory('dns-lookup example.com')), false, 'paid action is off without a wallet key');
  assert.equal(await rt.actions.find(a => a.name === 'LORDEVO_ASK').validate(rt, memory('hi')), true);
});

test('handlers with mocks: router answer, paid call, price cap, no-wallet message', async () => {
  const paid = { tool: 'dns-lookup', price_usd: 0.01, intent: 'paid_tool', text: 'dns-lookup: $0.01', mcp: { arguments: { host: 'example.com', type: 'MX' } } };
  const calls = [];
  const plugin = createLordevoPlugin({ fetch: a2a(paid), client: { call: async (slug, input) => { calls.push([slug, input]); return { tool: slug, summary: 'MX: mail.example.com' }; } } });
  const rt = await runtimeWith(plugin);
  const said = []; const cb = async c => { said.push(c); return []; };
  const askR = await rt.actions.find(a => a.name === 'LORDEVO_ASK').handler(rt, memory('dns-lookup example.com MX'), undefined, undefined, cb);
  assert.equal(askR.success, true); assert.equal(askR.data.tool, 'dns-lookup');
  const checkR = await rt.actions.find(a => a.name === 'LORDEVO_CHECK').handler(rt, memory('dns-lookup example.com MX'), undefined, undefined, cb);
  assert.equal(checkR.success, true); assert.deepEqual(calls, [['dns-lookup', { host: 'example.com', type: 'MX' }]]);
  assert.match(said.at(-1).text, /MX: mail\.example\.com/);
  const dear = createLordevoPlugin({ fetch: a2a({ ...paid, tool: 'site-check', price_usd: 0.03 }), client: { call: async () => assert.fail('must not pay') } });
  const rt2 = await runtimeWith(dear);
  const capped = await rt2.actions.find(a => a.name === 'LORDEVO_CHECK').handler(rt2, memory('site-check example.com'), undefined, undefined, cb);
  assert.equal(capped.success, false); assert.match(capped.text, /above LORDEVO_MAX_PRICE_USD/);
  const nowallet = createLordevoPlugin({ fetch: a2a(paid) });
  const rt3 = await runtimeWith(nowallet);
  const r3 = await rt3.actions.find(a => a.name === 'LORDEVO_CHECK').handler(rt3, memory('dns-lookup example.com'), undefined, undefined, cb);
  assert.equal(r3.success, false); assert.match(r3.text, /LORDEVO_WALLET_PRIVATE_KEY/);
});

test('live: one free LORDEVO_ASK through https://shop.lordevo.com/a2a', { skip: process.env.OFFLINE === '1' }, async () => {
  const rt = await runtimeWith(lordevoPlugin);
  const r = await rt.actions.find(a => a.name === 'LORDEVO_ASK').handler(rt, memory('can-fetch https://example.com/blog'), undefined, undefined, async () => []);
  assert.equal(r.success, true); assert.equal(r.data.tool, 'can-fetch'); assert.equal(r.data.charged, false);
  assert.equal(r.data.http.url, 'https://shop.lordevo.com/api/quick/can-fetch?url=https%3A%2F%2Fexample.com%2Fblog');
});
