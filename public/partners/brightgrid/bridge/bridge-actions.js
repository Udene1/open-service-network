import { PROVIDER_CATALOG } from "../data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_provider_catalog",
    description: "Read BrightGrid's published demo service categories, integration capabilities and explicit limitations. This is public synthetic demonstration data, not a real quote or availability check.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["http://127.0.0.1:4173"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => structuredClone(PROVIDER_CATALOG),
  });
}
