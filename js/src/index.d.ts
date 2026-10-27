export declare const BASE_URL: string;
export interface LordevoTool { slug: string; mcp_tool: string; param: string; param_description: string; options: Record<string, { enum?: string[]; default?: string; pattern?: string; description?: string }>; price_usd: number; title: string; ai: boolean; category?: string }
export declare const TOOLS: Record<string, LordevoTool>;
export declare class LordevoError extends Error { status: number; code: string | null; charged: boolean | null; body: unknown }
export interface Quote { tool: string; url: string; price_usd: number; amount: string; asset?: string; network?: string; payTo?: string; scheme?: string; x402: unknown }
export interface FreeOpts { baseUrl?: string; fetch?: typeof fetch }
export declare function toolUrl(slug: string, input: string | Record<string, string>, baseUrl?: string): string;
export declare function catalog(opts?: FreeOpts): Promise<any>;
export declare function quote(slug: string, input: string | Record<string, string>, opts?: FreeOpts): Promise<Quote>;
export declare function ask(text: string, opts?: FreeOpts): Promise<{ text: string; intent?: string; tool?: string; price_usd?: number; http?: { method: string; url: string }; [k: string]: any }>;
export interface LordevoClient {
  call(slug: string, input: string | Record<string, string>): Promise<any>;
  politeFetch(url: string, init?: RequestInit, opts?: { agent?: string }): Promise<Response>;
  catalog(): Promise<any>; quote(slug: string, input: string | Record<string, string>): Promise<Quote>; ask(text: string): Promise<any>;
  tools: Record<string, LordevoTool>;
  [method: string]: any;
}
export interface ClientOpts { baseUrl?: string; maxPriceUsd?: number; cacheMs?: number }
export declare function createLordevo(opts: ClientOpts & { fetch: typeof fetch }): LordevoClient;
export declare function fromPrivateKey(privateKey: `0x${string}`, opts?: ClientOpts): Promise<LordevoClient>;
