import { readFileSync } from "node:fs";

const fixtureUrl = new URL("../fixtures/sre-fixtures.json", import.meta.url);
let cachedFixture;

export function loadFixtures() {
  if (!cachedFixture) {
    cachedFixture = JSON.parse(readFileSync(fixtureUrl, "utf8"));
  }
  return cachedFixture;
}

export function getService(nameOrId, data = loadFixtures()) {
  return data.services.find(
    (service) => service.id === nameOrId || service.name === nameOrId,
  );
}

export function getIncident(id, data = loadFixtures()) {
  return data.incidents.find((incident) => incident.id === id);
}

export function getChange(id, data = loadFixtures()) {
  return data.changes.find((change) => change.id === id);
}

export function getScenario(id, data = loadFixtures()) {
  return data.scenarios.find((scenario) => scenario.id === id);
}

export function filterDefined(input) {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== null),
  );
}
