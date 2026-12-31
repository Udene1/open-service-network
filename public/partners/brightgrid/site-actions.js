import { PROVIDER_CATALOG } from "./data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_provider_catalog",
    description: "Read BrightGrid's published demo service categories, integration capabilities and explicit limitations. Call this before answering any question about what this provider offers. The result is synthetic demonstration data, not a real quote or availability check.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => structuredClone(PROVIDER_CATALOG),
  });
}
