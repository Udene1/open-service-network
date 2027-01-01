import { PROVIDER_CATALOG } from "../data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_provider_catalog",
    description: "Read the published public service catalog for BrightGrid Services Demo. This does not quote, book, or accept payment.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["https://open-service-network-udenes-projects-8089646b.vercel.app"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => structuredClone(PROVIDER_CATALOG),
  });
}
