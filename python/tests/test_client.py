"""Offline tests with httpx.MockTransport; nothing is paid."""
import asyncio
import base64
import json

import httpx
import pytest

import lordevo_x402 as L


def test_tools_and_urls():
    assert len(L.TOOLS) == 33
    assert all(0.01 <= t["price_usd"] <= 0.03 for t in L.TOOLS.values())
    assert L.tool_url("dns-lookup", "example.com", type="MX", junk="x") == "https://shop.lordevo.com/api/quick/dns-lookup?host=example.com&type=MX"
    with pytest.raises(ValueError):
        L.tool_url("email-validate")


def test_sync_client_cap_cache_errors():
    seen = []

    def h(req):
        seen.append(str(req.url))
        if "ssl-cert" in str(req.url):
            return httpx.Response(400, json={"error": "bad_host", "message": "Give a public host name", "charged": False})
        return httpx.Response(200, json={"ok": True})

    lo = L.LordevoSync(httpx.Client(transport=httpx.MockTransport(h)), max_price_usd=0.02, cache_seconds=60)
    assert lo.can_fetch("https://example.com/a") == {"ok": True}
    lo.can_fetch("https://example.com/a")
    assert len(seen) == 1
    with pytest.raises(ValueError, match="above max_price_usd"):
        lo.site_check("example.com")
    with pytest.raises(L.LordevoError) as e:
        lo.ssl_cert("localhost")
    assert e.value.status == 400 and e.value.charged is False


def test_async_client():
    async def go():
        async def h(req):
            return httpx.Response(200, json={"url": str(req.url)})
        async with L.Lordevo(httpx.AsyncClient(transport=httpx.MockTransport(h))) as lo:
            return await lo.dns_lookup("example.com", type="mx")
    assert asyncio.run(go())["url"].endswith("dns-lookup?host=example.com&type=mx")


def test_free_helpers():
    pr = {"x402Version": 2, "accepts": [{"scheme": "exact", "network": "eip155:8453", "amount": "10000", "asset": "0xA", "payTo": "0xB"}]}

    def h(req):
        if req.url.path == "/a2a":
            assert json.loads(req.content)["method"] == "message/send"
            return httpx.Response(200, json={"jsonrpc": "2.0", "id": 1, "result": {"kind": "message", "role": "agent", "parts": [{"kind": "text", "text": "hi"}, {"kind": "data", "data": {"intent": "help"}}]}})
        if req.url.path == "/catalog.json":
            return httpx.Response(200, json={"quick_checks": []})
        return httpx.Response(402, json={}, headers={"payment-required": base64.b64encode(json.dumps(pr).encode()).decode()})

    c = httpx.Client(transport=httpx.MockTransport(h))
    q = L.quote("dns-lookup", "example.com", client=c)
    assert q["price_usd"] == 0.01 and q["network"] == "eip155:8453"
    assert L.ask("help", client=c) == {"text": "hi", "intent": "help"}
    assert L.catalog(client=c) == {"quick_checks": []}


def test_langchain_tools_build():
    pytest.importorskip("langchain_core")
    from lordevo_x402.langchain import langchain_tools
    lo = L.LordevoSync(httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={"u": str(r.url)}))))
    tools = langchain_tools(sync_client=lo, only=["dns-lookup", "can-fetch"])
    assert [t.name for t in tools] == ["can_fetch", "dns_lookup"] or sorted(t.name for t in tools) == ["can_fetch", "dns_lookup"]
    out = json.loads(next(t for t in tools if t.name == "dns_lookup").invoke({"host": "example.com", "type": "MX"}))
    assert out["u"].endswith("host=example.com&type=MX")


def test_crewai_tools_build():
    pytest.importorskip("crewai")
    from lordevo_x402.crewai import crewai_tools
    lo = L.LordevoSync(httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={"u": str(r.url)}))))
    t = next(x for x in crewai_tools(lo, only=["dns-lookup"]) if x.name == "dns_lookup")
    assert json.loads(t.run(host="example.com", type="MX"))["u"].endswith("host=example.com&type=MX")
