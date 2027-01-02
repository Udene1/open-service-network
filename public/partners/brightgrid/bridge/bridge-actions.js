import { PROVIDER_CATALOG } from "../data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_provider_catalog",
    description: "Read BrightGrid's published demo service categories, integration capabilities and explicit limitations. This is public synthetic demonstration data, not a real quote or availability check.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["https://open-service-network-udenes-projects-8089646b.vercel.app"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => structuredClone(PROVIDER_CATALOG),
  });
}
