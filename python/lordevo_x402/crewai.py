"""CrewAI tools, one per Lordevo check:  Agent(..., tools=crewai_tools(LordevoSync.from_private_key(key), only=[...]))"""

import json
from typing import Any, Optional

from . import TOOLS


def crewai_tools(client: Any, only: Optional[list] = None):
    """client: a LordevoSync (CrewAI tools run synchronously)."""
    from crewai.tools import BaseTool
    from pydantic import BaseModel, Field, create_model

    def make(slug: str, t: dict):
        fields = {t["param"]: (str, Field(..., description=t.get("param_description", t["param"])))}
        for k, o in (t.get("options") or {}).items():
            fields[k] = (Optional[str], Field(None, description=o.get("description", k)))
        Args = create_model(f"{t['mcp_tool']}_args", **fields)

        class LordevoTool(BaseTool):
            name: str = t["mcp_tool"]
            description: str = f"{t['title']}. Costs ${t['price_usd']:.2f} per call (x402, USDC on Base)."
            args_schema: type[BaseModel] = Args

            def _run(self, **kw) -> str:
                return json.dumps(client.call(slug, **{k: v for k, v in kw.items() if v is not None}))

        return LordevoTool()

    return [make(s, t) for s, t in TOOLS.items() if not only or s in only]
