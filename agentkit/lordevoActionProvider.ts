// DRAFT for coinbase/agentkit: typescript/agentkit/src/action-providers/lordevo/lordevoActionProvider.ts
// Mirrors the x402 action provider's client setup (x402ActionProvider.createX402Client) so the agent's own wallet pays.
import { z } from "zod";
import { ActionProvider } from "../actionProvider";
import { CreateAction } from "../actionDecorator";
import { Network } from "../../network";
import { EvmWalletProvider } from "../../wallet-providers";
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { registerExactEvmScheme } from "@x402/evm/exact/client";
import { UrlSchema, HostSchema, DnsSchema, EmailSchema } from "./schemas";

const BASE = "https://shop.lordevo.com/api/quick";

export interface LordevoConfig { maxPaymentUsdc?: number }

/** Lordevo: $0.01 pre-flight checks agents run before fetching, clicking, emailing or paying. */
export class LordevoActionProvider extends ActionProvider<EvmWalletProvider> {
  private readonly maxPaymentUsdc: number;
  constructor(config: LordevoConfig = {}) { super("lordevo", []); this.maxPaymentUsdc = config.maxPaymentUsdc ?? 0.02; }

  private async call(wallet: EvmWalletProvider, slug: string, params: Record<string, string | undefined>, priceUsd: number): Promise<string> {
    if (priceUsd > this.maxPaymentUsdc) return JSON.stringify({ error: true, message: `${slug} costs $${priceUsd}, above maxPaymentUsdc` });
    const client = new x402Client();
    const account = wallet.toSigner();
    registerExactEvmScheme(client, { signer: { ...account, readContract: (a: any) => wallet.readContract(a) } as any });
    const pay = wrapFetchWithPayment(fetch, client);
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null) as [string, string][]);
    const r = await pay(`${BASE}/${slug}?${qs}`, { headers: { accept: "application/json" } });
    const body = await r.text();
    return r.ok ? body : JSON.stringify({ error: true, status: r.status, body: body.slice(0, 500) });
  }

  @CreateAction({ name: "lordevo_can_fetch", description: "Check robots.txt, Content-Signal and X-Robots-Tag for a URL before fetching it: allowed / disallowed / allowed_but_no_ai_use, per AI agent. Costs $0.01 USDC.", schema: UrlSchema })
  async canFetch(w: EvmWalletProvider, a: z.infer<typeof UrlSchema>) { return this.call(w, "can-fetch", { url: a.url }, 0.01); }

  @CreateAction({ name: "lordevo_link_check", description: "Is a link alive and where does it really go (redirect chain, shorteners, HTTPS downgrade). Costs $0.01 USDC.", schema: UrlSchema })
  async linkCheck(w: EvmWalletProvider, a: z.infer<typeof UrlSchema>) { return this.call(w, "link-check", { url: a.url }, 0.01); }

  @CreateAction({ name: "lordevo_url_trust", description: "Trust verdict for a URL before clicking or paying (safe / caution / risky), incl. lookalike domains, TLS, domain age, threat lists. Costs $0.01 USDC.", schema: UrlSchema })
  async urlTrust(w: EvmWalletProvider, a: z.infer<typeof UrlSchema>) { return this.call(w, "url-trust", { url: a.url }, 0.01); }

  @CreateAction({ name: "lordevo_dns_lookup", description: "Live DNS records (A, AAAA, CNAME, MX, TXT, NS, SOA, CAA). Costs $0.01 USDC.", schema: DnsSchema })
  async dnsLookup(w: EvmWalletProvider, a: z.infer<typeof DnsSchema>) { return this.call(w, "dns-lookup", { host: a.host, type: a.type }, 0.01); }

  @CreateAction({ name: "lordevo_email_validate", description: "Validate an email address (syntax, MX, disposable, role, typo) without contacting the mailbox. Costs $0.01 USDC.", schema: EmailSchema })
  async emailValidate(w: EvmWalletProvider, a: z.infer<typeof EmailSchema>) { return this.call(w, "email-validate", { email: a.email }, 0.01); }

  @CreateAction({ name: "lordevo_ssl_cert", description: "TLS certificate of a host: trusted, expiry, days left, issuer, SANs. Costs $0.01 USDC.", schema: HostSchema })
  async sslCert(w: EvmWalletProvider, a: z.infer<typeof HostSchema>) { return this.call(w, "ssl-cert", { host: a.host }, 0.01); }

  @CreateAction({ name: "lordevo_domain_age", description: "Domain registration date, age, registrar and expiry from registry RDAP. Costs $0.01 USDC.", schema: HostSchema })
  async domainAge(w: EvmWalletProvider, a: z.infer<typeof HostSchema>) { return this.call(w, "domain-rdap", { domain: a.host }, 0.01); }

  supportsNetwork = (network: Network) => network.networkId === "base-mainnet";
}

export const lordevoActionProvider = (config?: LordevoConfig) => new LordevoActionProvider(config);
