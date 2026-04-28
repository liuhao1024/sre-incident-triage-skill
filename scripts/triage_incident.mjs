#!/usr/bin/env node
import { createRemediationPlan, diagnoseIncident } from "../lib/analysis.js";
import { callMcpTool, parseArgs, printResult } from "../lib/mcp-client.js";

const args = parseArgs(process.argv.slice(2));
const incidentId = args.incident ?? "inc-checkout-redis-pool";

if (args["mcp-url"]) {
  const diagnosis = await callMcpTool(args["mcp-url"], "diagnose_incident", { incidentId });
  const plan = await callMcpTool(args["mcp-url"], "create_remediation_plan", {
    incidentId,
    strategy: args.strategy ?? "safe",
  });
  printResult({ diagnosis, plan }, Boolean(args.json));
  process.exit(0);
}

const diagnosis = diagnoseIncident(incidentId);
const plan = createRemediationPlan(incidentId, args.strategy ?? "safe");

if (!diagnosis || !plan) {
  console.error(`Incident not found: ${incidentId}`);
  process.exit(1);
}

printResult(
  {
    incidentId,
    primaryCause: diagnosis.rankedCauses[0],
    affectedServices: diagnosis.affectedServices.map((service) => ({
      name: service.name,
      tier: service.tier,
      owner: service.owner,
      oncall: service.oncall,
    })),
    alerts: diagnosis.relatedAlerts,
    changes: diagnosis.relatedChanges,
    keyLogs: diagnosis.relatedLogs,
    metrics: diagnosis.relatedMetrics,
    plan,
  },
  Boolean(args.json),
);
