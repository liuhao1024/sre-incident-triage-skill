import { getChange, getIncident, getScenario, getService, loadFixtures } from "./fixtures.js";

export function listServices(filters = {}, data = loadFixtures()) {
  return data.services.filter((service) => {
    if (filters.tier && service.tier !== filters.tier) return false;
    if (filters.owner && service.owner !== filters.owner) return false;
    if (filters.environment && service.environment !== filters.environment) return false;
    return true;
  });
}

export function dependencyGraph(serviceName, direction = "downstream", data = loadFixtures()) {
  const service = getService(serviceName, data);
  if (!service) return { service: serviceName, direction, dependencies: [], dependents: [] };

  const dependents = data.services
    .filter((candidate) => candidate.dependencies.includes(service.name))
    .map((candidate) => candidate.name);

  return {
    service: service.name,
    direction,
    dependencies: direction === "upstream" ? [] : service.dependencies,
    dependents: direction === "downstream" ? [] : dependents,
    all: {
      dependencies: service.dependencies,
      dependents,
    },
  };
}

export function queryMetrics({ service, metric, limit = 20 }, data = loadFixtures()) {
  return data.metrics
    .filter((series) => series.service === service && (!metric || series.metric === metric))
    .map((series) => ({
      ...series,
      points: series.points.slice(-limit),
      summary: summarizePoints(series.points),
    }));
}

export function queryLogs({ service, level, contains, limit = 20 }, data = loadFixtures()) {
  const needle = contains?.toLowerCase();
  return data.logs
    .filter((log) => log.service === service)
    .filter((log) => !level || log.level === level)
    .filter((log) => !needle || log.message.toLowerCase().includes(needle))
    .slice(-limit);
}

export function listAlerts(filters = {}, data = loadFixtures()) {
  return data.alerts.filter((alert) => {
    if (filters.service && alert.service !== filters.service) return false;
    if (filters.status && alert.status !== filters.status) return false;
    if (filters.severity && alert.severity !== filters.severity) return false;
    return true;
  });
}

export function listChanges(filters = {}, data = loadFixtures()) {
  return data.changes.filter((change) => {
    if (filters.service && change.service !== filters.service) return false;
    if (filters.status && change.status !== filters.status) return false;
    return true;
  });
}

export function assessChangeRisk(changeId, data = loadFixtures()) {
  const change = getChange(changeId, data);
  if (!change) return undefined;
  const service = getService(change.service, data);
  const firingAlerts = data.alerts.filter(
    (alert) => alert.status === "firing" && (alert.service === change.service || change.blastRadius.includes(alert.service)),
  );
  const linkedIncidents = data.incidents.filter((incident) => change.linkedIncidents.includes(incident.id));

  const factors = [];
  if (service?.tier === "P0") factors.push("P0 revenue path service");
  if (firingAlerts.length > 0) factors.push(`${firingAlerts.length} firing alert(s) in blast radius`);
  if (linkedIncidents.some((incident) => incident.status === "active")) factors.push("linked active incident");
  if (change.status === "failed") factors.push("change already failed");
  if (change.diff?.after && Object.values(change.diff.after).some((value) => value === null)) {
    factors.push("target config contains null or missing value");
  }

  const rollbackReady = change.rollbackPlan.length >= 2 && change.validation.length >= 2;
  return {
    change,
    service,
    riskScore: Math.min(100, change.riskScore + factors.length * 4),
    riskLevel: change.riskLevel,
    factors,
    firingAlerts,
    linkedIncidents,
    rollbackReady,
    recommendation: rollbackReady
      ? "Proceed only with live SLO watch and explicit rollback trigger."
      : "Do not proceed until rollback and validation steps are complete.",
  };
}

export function diagnoseIncident(incidentId, data = loadFixtures()) {
  const incident = getIncident(incidentId, data);
  if (!incident) return undefined;
  const affectedServices = incident.affectedServices.map((serviceName) => getService(serviceName, data)).filter(Boolean);
  const relatedAlerts = data.alerts.filter((alert) => incident.affectedServices.includes(alert.service));
  const relatedChanges = data.changes.filter((change) => change.linkedIncidents.includes(incident.id));
  const relatedLogs = data.logs.filter((log) => incident.affectedServices.includes(log.service));
  const relatedMetrics = data.metrics
    .filter((series) => incident.affectedServices.includes(series.service))
    .map((series) => ({ ...series, summary: summarizePoints(series.points) }));

  return {
    incident,
    affectedServices,
    rankedCauses: incident.suspectedCauses.sort((a, b) => b.confidence - a.confidence),
    relatedAlerts,
    relatedChanges,
    relatedLogs,
    relatedMetrics,
    nextChecks: buildNextChecks(incident),
  };
}

export function createRemediationPlan(incidentId, strategy = "safe", data = loadFixtures()) {
  const diagnosis = diagnoseIncident(incidentId, data);
  if (!diagnosis) return undefined;

  const primaryCause = diagnosis.rankedCauses[0];
  const serviceSteps = diagnosis.affectedServices.map((service) => `verify ${service.name} owner=${service.owner} oncall=${service.oncall}`);
  const changeSteps = diagnosis.relatedChanges.flatMap((change) => change.rollbackPlan.map((step) => `${change.id}: ${step}`));

  return {
    incidentId,
    strategy,
    primaryCause,
    immediateActions: [
      "freeze unrelated production changes in the affected blast radius",
      ...serviceSteps,
      ...diagnosis.incident.mitigations,
    ],
    rollbackActions: changeSteps,
    validation: diagnosis.incident.verificationSignals.map((signal) => `watch ${signal} until stable for 10 minutes`),
    communication: [
      `incident commander: ${diagnosis.incident.commander}`,
      `customer impact: ${diagnosis.incident.customerImpact}`,
      "send status update every 15 minutes until mitigated",
    ],
  };
}

export function runHealthCheck(serviceName, data = loadFixtures()) {
  const service = getService(serviceName, data);
  if (!service) return undefined;
  const alerts = listAlerts({ service: service.name, status: "firing" }, data);
  const metrics = queryMetrics({ service: service.name }, data);
  const logs = queryLogs({ service: service.name, level: "error" }, data);

  return {
    service,
    status: alerts.some((alert) => alert.severity === "critical") ? "unhealthy" : alerts.length > 0 ? "degraded" : "healthy",
    alerts,
    metrics,
    errorLogs: logs,
    checks: [
      { name: "critical alerts", passed: !alerts.some((alert) => alert.severity === "critical") },
      { name: "recent error logs", passed: logs.length === 0 },
      { name: "replica count", passed: service.runtime.replicas >= 2 },
    ],
  };
}

export function runGameDayScenario(scenarioId, data = loadFixtures()) {
  const scenario = getScenario(scenarioId, data);
  if (!scenario) return undefined;
  const diagnosis = diagnoseIncident(scenario.incidentId, data);
  const plan = createRemediationPlan(scenario.incidentId, "game-day", data);
  const observedPrimaryCause = diagnosis?.rankedCauses[0]?.cause;

  return {
    scenario,
    pass: observedPrimaryCause === scenario.expectedPrimaryCause,
    expectedPrimaryCause: scenario.expectedPrimaryCause,
    observedPrimaryCause,
    requiredToolChain: scenario.expectedTools,
    diagnosis,
    plan,
  };
}

function summarizePoints(points) {
  const values = points.map(([, value]) => value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const first = values[0];
  const last = values[values.length - 1];
  return {
    min,
    max,
    first,
    last,
    delta: Number((last - first).toFixed(3)),
    trend: last > first ? "up" : last < first ? "down" : "flat",
  };
}

function buildNextChecks(incident) {
  return incident.verificationSignals.map((signal) => ({
    signal,
    action: `query observability metrics/logs for ${signal}`,
  }));
}
