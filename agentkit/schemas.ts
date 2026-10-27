import { z } from "zod";
export const UrlSchema = z.object({ url: z.string().describe("Public http(s) URL or bare domain") }).strip();
export const HostSchema = z.object({ host: z.string().describe("Public host name, e.g. example.com") }).strip();
export const DnsSchema = z.object({ host: z.string().describe("Public host name"), type: z.enum(["ALL", "A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "CAA"]).optional() }).strip();
export const EmailSchema = z.object({ email: z.string().describe("Email address to validate") }).strip();
