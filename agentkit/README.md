# Coinbase AgentKit action provider (draft, not upstream yet)

`lordevoActionProvider.ts` and `schemas.ts` add seven AgentKit actions. Each one is a pre-flight check (from under a cent per call) paid with x402 from the agent's own wallet: `lordevo_can_fetch`, `lordevo_link_check`, `lordevo_url_trust`, `lordevo_dns_lookup`, `lordevo_email_validate`, `lordevo_ssl_cert`, `lordevo_domain_age`.

It is written for `typescript/agentkit/src/action-providers/lordevo/` in [coinbase/agentkit](https://github.com/coinbase/agentkit). It has not been submitted there yet: AgentKit needs signed commits and chatbot test transcripts in the PR.

You don't need to change any code to use these checks from AgentKit today. Give the built-in x402 action provider this setting:

```ts
x402ActionProvider({ registeredServices: ["https://shop.lordevo.com"] })
```
