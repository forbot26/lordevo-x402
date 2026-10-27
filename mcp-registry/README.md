# MCP Registry entry

`server.json` is the [official MCP Registry](https://registry.modelcontextprotocol.io) entry for the remote MCP server at `https://shop.lordevo.com/mcp` (streamable HTTP). It's published as **`com.lordevo/shop`** and verified through the lordevo.com domain, using HTTP auth at `https://lordevo.com/.well-known/mcp-registry-auth`.

- Registry API: https://registry.modelcontextprotocol.io/v0/servers?search=com.lordevo/shop
- Tools: 33 paid quick checks, $0.01–$0.03 per call in USDC on Base via x402, plus 2 free tools (`list_services` and `get_sample_output`).

Each time you republish, raise `version`, then run `mcp-publisher login http --domain lordevo.com ...` and `mcp-publisher publish`.
