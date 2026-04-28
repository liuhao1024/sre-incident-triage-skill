# SRE Incident Triage Skill

Evidence-first SRE incident triage skill with MCP-backed scripts.

## Skill Import

Use the GitHub repository root as the skill address:

```text
https://github.com/liuhao1024/sre-incident-triage-skill
```

## Local Script Smoke

```bash
npm install
npm run demo
```

Direct command:

```bash
node scripts/triage_incident.mjs --incident inc-checkout-redis-pool --json
```

MCP-backed command:

```bash
node scripts/triage_incident.mjs --incident inc-checkout-redis-pool --mcp-url http://127.0.0.1:8787/mcp/incident --json
```

## Files

- `SKILL.md`: skill instructions.
- `agents/openai.yaml`: UI metadata.
- `scripts/`: executable SRE simulation helper.
- `fixtures/` and `lib/`: deterministic demo data and shared analysis helpers.
