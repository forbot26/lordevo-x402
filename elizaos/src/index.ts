// elizaos-plugin-lordevo: website and domain checks for elizaOS agents from https://shop.lordevo.com.
// LORDEVO_ASK is free (no wallet): it routes a request through the shop's A2A endpoint and returns the right
// check, its endpoint and price. LORDEVO_CHECK runs the check and pays for it with x402 (USDC on Base) from
// LORDEVO_WALLET_PRIVATE_KEY, refusing anything above LORDEVO_MAX_PRICE_USD (default 0.02).
import type { Action, ActionResult, HandlerCallback, IAgentRuntime, Memory, Plugin, State } from "@elizaos/core";
import { ask, createLordevo, fromPrivateKey, TOOLS, BASE_URL } from "lordevo-x402";

type Paying = { call(slug: string, input: Record<string, string>): Promise<unknown> };
export interface LordevoPluginOptions {
  /** Inject a paying client (tests, custom wallets). Default: built from LORDEVO_WALLET_PRIVATE_KEY. */
  client?: Paying;
  /** fetch used for the free A2A router (tests). */
  fetch?: typeof fetch;
}

const setting = (rt: IAgentRuntime, k: string): string | undefined => {
  const v = rt.getSetting(k);
  return v === null || v === undefined || v === "" ? undefined : String(v);
};
const textOf = (m: Memory) => String(m?.content?.text ?? "").slice(0, 2000);
const maxPrice = (rt: IAgentRuntime) => Number(setting(rt, "LORDEVO_MAX_PRICE_USD") ?? "0.02");
const baseUrl = (rt: IAgentRuntime) => setting(rt, "LORDEVO_BASE_URL") ?? BASE_URL;
const TOOL_NAMES = Object.keys(TOOLS);

export function createLordevoPlugin(opts: LordevoPluginOptions = {}): Plugin {
  const clients = new WeakMap<object, Paying>();
  async function payingClient(rt: IAgentRuntime): Promise<Paying | null> {
    if (opts.client) return opts.client;
    const hit = clients.get(rt); if (hit) return hit;
    const key = setting(rt, "LORDEVO_WALLET_PRIVATE_KEY");
    if (!key) return null;
    const c = await fromPrivateKey(key as `0x${string}`, { baseUrl: baseUrl(rt), maxPriceUsd: maxPrice(rt) });
    clients.set(rt, c);
    return c;
  }
  const route = (rt: IAgentRuntime, text: string) => ask(text, { baseUrl: baseUrl(rt), ...(opts.fetch ? { fetch: opts.fetch } : {}) });

  const askAction: Action = {
    name: "LORDEVO_ASK",
    similes: ["WHICH_WEBSITE_CHECK", "LORDEVO_PRICE", "LORDEVO_HELP"],
    description: `Free. Finds the right Lordevo website/domain check for a request (tool name and/or URL, domain, email or IP) and returns its endpoint, price and x402 payment terms. Nothing is paid. Tools: ${TOOL_NAMES.join(", ")}.`,
    validate: async (_rt, m) => textOf(m).trim().length > 0,
    handler: async (rt: IAgentRuntime, m: Memory, _s?: State, _o?: unknown, cb?: HandlerCallback): Promise<ActionResult> => {
      try {
        const r = await route(rt, textOf(m));
        await cb?.({ text: r.text, actions: ["LORDEVO_ASK"], source: m.content?.source });
        return { success: true, text: r.text, data: r as Record<string, unknown> };
      } catch (e) {
        const msg = `Lordevo router unavailable: ${(e as Error).message}`;
        await cb?.({ text: msg, actions: ["LORDEVO_ASK"] });
        return { success: false, text: msg, error: msg };
      }
    },
    examples: [[
      { name: "{{user}}", content: { text: "Which check tells me if I may crawl https://example.com/blog?" } },
      { name: "{{agent}}", content: { text: "can-fetch: $0.01 per call. GET https://shop.lordevo.com/api/quick/can-fetch?url=…", actions: ["LORDEVO_ASK"] } },
    ]],
  };

  const checkAction: Action = {
    name: "LORDEVO_CHECK",
    similes: ["CHECK_WEBSITE", "CAN_FETCH", "LINK_CHECK", "DNS_LOOKUP", "EMAIL_VALIDATE", "SSL_CERT"],
    description: `Runs one paid Lordevo check ($0.01-$0.03, x402 USDC on Base) such as can-fetch (robots.txt gate), link-check, dns-lookup, email-validate or ssl-cert, and returns the JSON result. Needs LORDEVO_WALLET_PRIVATE_KEY; refuses prices above LORDEVO_MAX_PRICE_USD. Failed calls are not charged.`,
    validate: async (rt, m) => textOf(m).trim().length > 0 && (!!opts.client || !!setting(rt, "LORDEVO_WALLET_PRIVATE_KEY")),
    handler: async (rt: IAgentRuntime, m: Memory, _s?: State, _o?: unknown, cb?: HandlerCallback): Promise<ActionResult> => {
      const say = async (text: string, ok: boolean, data?: Record<string, unknown>): Promise<ActionResult> => {
        await cb?.({ text, actions: ["LORDEVO_CHECK"], source: m.content?.source });
        return ok ? { success: true, text, data } : { success: false, text, error: text, data };
      };
      try {
        const r = await route(rt, textOf(m));
        if (r.intent !== "paid_tool" || !r.tool || !r.mcp?.arguments) return say(r.text || "Name a check and a target, e.g. \"dns-lookup example.com\".", false, r as Record<string, unknown>);
        if (Number(r.price_usd) > maxPrice(rt)) return say(`${r.tool} costs $${r.price_usd}, above LORDEVO_MAX_PRICE_USD ($${maxPrice(rt)}). Not run.`, false);
        const client = await payingClient(rt);
        if (!client) return say("Set LORDEVO_WALLET_PRIVATE_KEY (a Base wallet with a little USDC) to run paid checks. LORDEVO_ASK is free.", false);
        const out = (await client.call(r.tool, r.mcp.arguments)) as Record<string, unknown>;
        const summary = typeof out?.summary === "string" ? out.summary : JSON.stringify(out).slice(0, 600);
        return say(`${r.tool} ($${r.price_usd}): ${summary}`, true, { tool: r.tool, price_usd: r.price_usd, result: out });
      } catch (e) {
        const err = e as { message?: string; charged?: boolean };
        return say(`Lordevo check failed: ${err.message}${err.charged === false ? " (not charged)" : ""}`, false);
      }
    },
    examples: [[
      { name: "{{user}}", content: { text: "dns-lookup example.com MX" } },
      { name: "{{agent}}", content: { text: "dns-lookup ($0.01): …", actions: ["LORDEVO_CHECK"] } },
    ]],
  };

  return {
    name: "lordevo",
    description: "Pay-per-call website and domain checks from shop.lordevo.com (robots.txt gate, link check, DNS, email, SSL, RDAP, SEO/security), paid with x402 in USDC on Base. LORDEVO_ASK is free.",
    config: { LORDEVO_WALLET_PRIVATE_KEY: undefined, LORDEVO_MAX_PRICE_USD: "0.02", LORDEVO_BASE_URL: BASE_URL },
    actions: [askAction, checkAction],
  };
}

export const lordevoPlugin: Plugin = createLordevoPlugin();
export { createLordevo, TOOLS };
export default lordevoPlugin;
