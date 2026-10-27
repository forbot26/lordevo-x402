// DRAFT ElizaOS plugin. Action shapes follow @elizaos/core 1.x (name, similes, description, validate, handler).
import type { Action, IAgentRuntime, Memory, Plugin, HandlerCallback, State } from "@elizaos/core";
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { registerExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";

const BASE = "https://shop.lordevo.com/api/quick";
const URL_RE = /https?:\/\/[^\s<>"')]+|\b[a-z0-9-]+(\.[a-z0-9-]+)+\.[a-z]{2,}\b/i;
const EMAIL_RE = /[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}/i;

function payingFetch(runtime: IAgentRuntime) {
  const key = runtime.getSetting("LORDEVO_WALLET_PRIVATE_KEY") as `0x${string}`;
  const client = new x402Client(); registerExactEvmScheme(client, { signer: privateKeyToAccount(key) });
  return wrapFetchWithPayment(fetch, client);
}

function makeAction(name: string, slug: string, param: string, re: RegExp, description: string, similes: string[]): Action {
  return {
    name, similes, description,
    validate: async (runtime, message) => !!runtime.getSetting("LORDEVO_WALLET_PRIVATE_KEY") && re.test(message.content?.text || ""),
    handler: async (runtime: IAgentRuntime, message: Memory, _s?: State, _o?: unknown, callback?: HandlerCallback) => {
      const target = (message.content?.text || "").match(re)?.[0];
      if (!target) return false;
      const r = await payingFetch(runtime)(`${BASE}/${slug}?${param}=${encodeURIComponent(target)}`, { headers: { accept: "application/json" } });
      const j = await r.json().catch(() => ({}));
      await callback?.({ text: r.ok ? `${slug} for ${target}: ${j.summary || j.verdict || j.reason || "done"}` : `Check failed (${r.status}, not charged): ${j.message || ""}`, content: j });
      return r.ok;
    },
    examples: [],
  };
}

export const lordevoPlugin: Plugin = {
  name: "lordevo",
  description: "Pre-flight web checks for agents, $0.01 each via x402 (USDC on Base).",
  actions: [
    makeAction("LORDEVO_CAN_FETCH", "can-fetch", "url", URL_RE, "Check robots.txt / AI-crawler permission for a URL before fetching it ($0.01).", ["CAN_I_CRAWL", "ROBOTS_CHECK"]),
    makeAction("LORDEVO_URL_TRUST", "url-trust", "url", URL_RE, "Is this link safe to click or pay? safe / caution / risky ($0.01).", ["IS_THIS_LINK_SAFE", "PHISHING_CHECK"]),
    makeAction("LORDEVO_LINK_CHECK", "link-check", "url", URL_RE, "Is a link alive and where does it really go ($0.01).", ["UNSHORTEN", "DEAD_LINK_CHECK"]),
    makeAction("LORDEVO_EMAIL_VALIDATE", "email-validate", "email", EMAIL_RE, "Validate an email address without sending mail ($0.01).", ["VERIFY_EMAIL"]),
  ],
};
export default lordevoPlugin;
