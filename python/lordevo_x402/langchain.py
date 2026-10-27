"""LangChain tools, one per Lordevo check:  tools = langchain_tools(sync_client=LordevoSync..., async_client=Lordevo..., only=[...])"""
from __future__ import annotations

import json
from typing import Any

from . import TOOLS


def _schema(t: dict) -> dict:
    props = {t["param"]: {"type": "string", "description": t.get("param_description", t["param"])}}
    for k, o in (t.get("options") or {}).items():
        props[k] = {"type": "string", "description": o.get("description", k), **({"enum": o["enum"]} if "enum" in o else {})}
    return {"type": "object", "properties": props, "required": [t["param"]]}


def langchain_tools(sync_client: Any = None, async_client: Any = None, only: list[str] | None = None):
    """sync_client: a LordevoSync; async_client: a Lordevo. Give at least one."""
    from langchain_core.tools import StructuredTool

    if sync_client is None and async_client is None:
        raise ValueError("give sync_client (LordevoSync) and/or async_client (Lordevo)")

    def make(slug: str, t: dict):
        def run(**kw):
            if sync_client is None:
                raise RuntimeError("this tool was built with an async client only; use ainvoke")
            return json.dumps(sync_client.call(slug, **kw))

        async def arun(**kw):
            if async_client is None:
                return run(**kw)
            return json.dumps(await async_client.call(slug, **kw))

        return StructuredTool.from_function(func=run, coroutine=arun, name=t["mcp_tool"], args_schema=_schema(t),
                                            description=f"{t['title']}. Costs ${t['price_usd']:.2f} per call (x402, USDC on Base); failed calls are not charged.")

    return [make(s, t) for s, t in TOOLS.items() if not only or s in only]
