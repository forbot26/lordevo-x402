# MCP Registry entry

`server.json` is the [official MCP Registry](https://registry.modelcontextprotocol.io) entry for the remote MCP server at `https://shop.lordevo.com/mcp` (streamable HTTP). It's published as **`com.lordevo/shop`** and verified through the lordevo.com domain, using HTTP auth at `https://lordevo.com/.well-known/mcp-registry-auth`.

- Registry API: https://registry.modelcontextprotocol.io/v0/servers?search=com.lordevo/shop
- Tools: dozens of paid quick checks and data tools, from under a cent per call in USDC on Base via x402, plus free tools (`list_services`, `get_sample_output`, `preflight` and `try_free`). To try it free, you get 3 free calls per IP per UTC day on low-priced tools. Current prices: [live catalog](https://shop.lordevo.com/catalog.json).

Each time you republish, raise `version`, then run `mcp-publisher login http --domain lordevo.com ...` and `mcp-publisher publish`.
