// Regenerates js/src/tools.json and python/lordevo_x402/tools.json from the live catalog (prices, params, options).
import fs from 'node:fs';
const src = process.argv[2] || 'https://shop.lordevo.com/catalog.json';
const cat = src.startsWith('http') ? await (await fetch(src)).json() : JSON.parse(fs.readFileSync(src, 'utf8'));
const tools = cat.quick_checks.map(q => {
  const props = q.input_schema?.properties || {};
  const options = Object.fromEntries(Object.entries(props).filter(([k]) => k !== q.param).map(([k, v]) => [k, Object.fromEntries(['enum', 'pattern', 'default', 'description'].filter(f => v[f] !== undefined).map(f => [f, v[f]]))]));
  return { slug: q.slug, mcp_tool: q.mcp_tool, param: q.param, param_description: props[q.param]?.description || q.param, options, price_usd: q.price_usd, title: q.title, ai: !!q.ai, category: q.category };
});
const out = JSON.stringify({ source: 'https://shop.lordevo.com/catalog.json', generated: new Date().toISOString().slice(0, 10), tools }, null, 1) + '\n';
for (const f of ['js/src/tools.json', 'python/lordevo_x402/tools.json']) fs.writeFileSync(new URL(`../${f}`, import.meta.url), out);
console.log(`${tools.length} tools written`);
