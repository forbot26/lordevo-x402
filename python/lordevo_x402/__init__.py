"""lordevo-x402: client for the pay-per-call checks at https://shop.lordevo.com (x402, USDC on Base).

Free (no wallet):   catalog(), quote(slug, value), ask(text)
Paid, async:        async with Lordevo.from_private_key(key) as lo: await lo.dns_lookup("example.com", type="MX")
Paid, sync:         lo = LordevoSync.from_private_key(key); lo.can_fetch("https://example.com/page")
"""
from __future__ import annotations

import base64
import json
import time
import uuid
from importlib import resources
from typing import Any
from urllib.parse import urlencode

import httpx

__version__ = "0.1.0"
__all__ = ["BASE_URL", "TOOLS", "Lordevo", "LordevoSync", "LordevoError", "tool_url", "catalog", "quote", "ask"]

BASE_URL = "https://shop.lordevo.com"
TOOLS: dict[str, dict] = {t["slug"]: t for t in json.loads(resources.files(__package__).joinpath("tools.json").read_text())["tools"]}


class LordevoError(Exception):
    def __init__(self, status: int, body: Any):
        msg = body.get("message") if isinstance(body, dict) and body.get("message") else f"HTTP {status}"
        super().__init__(msg)
        self.status, self.body = status, body
        self.code = body.get("error") if isinstance(body, dict) else None
        self.charged = body.get("charged") if isinstance(body, dict) else None


def _query(slug: str, value: str | None, params: dict) -> dict:
    t = TOOLS.get(slug)
    if not t:
        raise ValueError(f"Unknown Lordevo tool: {slug}")
    if value is not None:
        params = {**params, t["param"]: value}
    if not params.get(t["param"]):
        raise ValueError(f'{slug} needs "{t["param"]}" ({t.get("param_description", "")})')
    return {t["param"]: str(params[t["param"]]), **{k: str(v) for k, v in params.items() if k in (t.get("options") or {}) and v is not None}}


def tool_url(slug: str, value: str | None = None, base_url: str = BASE_URL, **params: Any) -> str:
    """Endpoint URL for one call (raises before any request on unknown tool or missing input)."""
    return f"{base_url}/api/quick/{slug}?{urlencode(_query(slug, value, params))}"


# ---------- free helpers (no wallet) ----------
def catalog(base_url: str = BASE_URL, client: httpx.Client | None = None) -> dict:
    c = client or httpx.Client(timeout=30)
    try:
        r = c.get(f"{base_url}/catalog.json", headers={"accept": "application/json"})
        if r.status_code >= 400:
            raise LordevoError(r.status_code, None)
        return r.json()
    finally:
        if client is None:
            c.close()


def quote(slug: str, value: str | None = None, base_url: str = BASE_URL, client: httpx.Client | None = None, **params: Any) -> dict:
    """Live x402 terms for one call, read from the HTTP 402. Nothing is paid."""
    url = tool_url(slug, value, base_url, **params)
    c = client or httpx.Client(timeout=30)
    try:
        r = c.get(url, headers={"accept": "application/json"})
    finally:
        if client is None:
            c.close()
    try:
        body = r.json()
    except ValueError:
        body = None
    if r.status_code != 402:
        raise LordevoError(r.status_code, body)
    h = r.headers.get("payment-required")
    pr = json.loads(base64.b64decode(h)) if h else body
    a = (pr or {}).get("accepts", [{}])[0]
    amount = str(a.get("amount") or a.get("maxAmountRequired"))
    return {"tool": slug, "url": url, "price_usd": int(amount) / 1e6, "amount": amount, "asset": a.get("asset"), "network": a.get("network"), "payTo": a.get("payTo"), "scheme": a.get("scheme"), "x402": pr}


def ask(text: str, base_url: str = BASE_URL, client: httpx.Client | None = None) -> dict:
    """Ask the shop's free A2A router which check fits (e.g. "dns-lookup example.com")."""
    msg = {"kind": "message", "role": "user", "messageId": str(uuid.uuid4()), "parts": [{"kind": "text", "text": str(text)}]}
    c = client or httpx.Client(timeout=30)
    try:
        r = c.post(f"{base_url}/a2a", json={"jsonrpc": "2.0", "id": 1, "method": "message/send", "params": {"message": msg}})
    finally:
        if client is None:
            c.close()
    j = r.json()
    if r.status_code >= 400 or "error" in j:
        raise LordevoError(r.status_code, j.get("error"))
    parts = j["result"]["parts"]
    out = {"text": next((p["text"] for p in parts if p.get("kind") == "text"), "")}
    out.update(next((p["data"] for p in parts if p.get("kind") == "data"), {}))
    return out


# ---------- paid clients ----------
class _Base:
    def __init__(self, client: Any, base_url: str = BASE_URL, max_price_usd: float = 0.05, cache_seconds: float = 0):
        self.client, self.base_url, self.max_price_usd, self.cache_seconds = client, base_url, max_price_usd, cache_seconds
        self._memo: dict[str, tuple[float, Any]] = {}
        self.tools = TOOLS

    def _prep(self, slug: str, value: str | None, params: dict) -> tuple[str, dict, str]:
        t = TOOLS.get(slug)
        if not t:
            raise ValueError(f"Unknown Lordevo tool: {slug}")
        if t["price_usd"] > self.max_price_usd:
            raise ValueError(f"{slug} costs ${t['price_usd']}, above max_price_usd ${self.max_price_usd}")
        q = _query(slug, value, params)
        return f"{self.base_url}/api/quick/{slug}", q, f"{slug}?{sorted(q.items())}"

    def _cached(self, key: str):
        if self.cache_seconds and key in self._memo and time.time() - self._memo[key][0] < self.cache_seconds:
            return True, self._memo[key][1]
        return False, None

    def _done(self, key: str, status: int, body: Any):
        if status >= 400:
            raise LordevoError(status, body)
        if self.cache_seconds:
            self._memo[key] = (time.time(), body)
            if len(self._memo) > 1000:
                self._memo.pop(next(iter(self._memo)))
        return body

    def __getattr__(self, name: str):
        slug = name.replace("_", "-")
        if slug in TOOLS:
            return lambda value=None, **p: self.call(slug, value, **p)
        raise AttributeError(name)


def _json(r):
    try:
        return r.json()
    except ValueError:
        return None


class Lordevo(_Base):
    """Async client. Pass any httpx.AsyncClient that pays x402 (e.g. x402.http.clients.x402HttpxClient)."""

    @classmethod
    def from_private_key(cls, private_key: str, **kw) -> "Lordevo":
        from eth_account import Account
        from x402 import x402Client
        from x402.http.clients import x402HttpxClient
        from x402.mechanisms.evm.exact import register_exact_evm_client

        x = x402Client()
        register_exact_evm_client(x, Account.from_key(private_key), networks="eip155:8453")
        return cls(x402HttpxClient(x, timeout=60), **kw)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        await self.client.aclose()

    async def call(self, slug: str, value: str | None = None, **params: Any) -> dict:
        url, q, key = self._prep(slug, value, params)
        hit, out = self._cached(key)
        if hit:
            return out
        r = await self.client.get(url, params=q, headers={"accept": "application/json"})
        return self._done(key, r.status_code, _json(r))


class LordevoSync(_Base):
    """Sync client. Pass a paying requests.Session (x402.http.clients.x402_requests) or httpx.Client."""

    @classmethod
    def from_private_key(cls, private_key: str, **kw) -> "LordevoSync":
        from eth_account import Account
        from x402 import x402ClientSync
        from x402.http.clients import x402_requests
        from x402.mechanisms.evm.exact import register_exact_evm_client

        x = x402ClientSync()
        register_exact_evm_client(x, Account.from_key(private_key), networks="eip155:8453")
        return cls(x402_requests(x), **kw)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.client.close()

    def call(self, slug: str, value: str | None = None, **params: Any) -> dict:
        url, q, key = self._prep(slug, value, params)
        hit, out = self._cached(key)
        if hit:
            return out
        r = self.client.get(url, params=q, headers={"accept": "application/json"})
        return self._done(key, r.status_code, _json(r))
