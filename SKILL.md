---
name: sre-incident-triage
description: Use this skill for SRE incident triage, active alerts, latency spikes, elevated 5xx, queue lag, dependency failures, root-cause ranking, mitigation planning, and evidence-first runtime debugging. Prefer running the bundled triage script and querying SRE MCP endpoints before answering.
---

# SRE Incident Triage

Use this for active or simulated SRE incidents. Work from evidence, not intuition.

## Required workflow

1. Identify incident id, affected service, severity and customer impact.
2. Query CMDB for owner, tier, runtime and dependencies.
3. Query observability for firing alerts, metrics and error logs.
4. Query change MCP for linked or recent changes in the blast radius.
5. Rank root-cause hypotheses with explicit evidence and confidence.
6. Return mitigation, rollback, validation and communication plan.

## Script first

Run the bundled script when local execution is available:

```bash
node skills/sre-incident-triage/scripts/triage_incident.mjs --incident inc-checkout-redis-pool
```

If the Streamable HTTP MCP server is running, use MCP-backed mode:

```bash
node skills/sre-incident-triage/scripts/triage_incident.mjs \
  --incident inc-checkout-redis-pool \
  --mcp-url http://127.0.0.1:8787/mcp/incident
```

## Output contract

Answer in Chinese by default:

- 影响面
- 当前证据
- 根因排序
- 止血动作
- 回滚条件
- 验证指标
- 剩余风险
