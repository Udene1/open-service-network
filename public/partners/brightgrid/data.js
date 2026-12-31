// Synthetic, public demonstration data. This is not a real business or service offer.
export const PROVIDER_CATALOG = Object.freeze({
  provider: {
    id: "brightgrid-demo",
    name: "BrightGrid Services",
    status: "fictional demonstration provider",
    serviceArea: "Not specified in this demonstration",
  },
  capabilities: [
    {
      id: "payment-integration",
      name: "Payment integration",
      description: "Connect an application to a payment provider and reconcile payment events.",
    },
    {
      id: "utility-vending-integration",
      name: "Utility vending integration",
      description: "Integrate an application with a utility vending provider's documented API.",
    },
    {
      id: "backend-integration",
      name: "Backend systems integration",
      description: "Design and connect backend APIs, webhooks, and operational data flows.",
    },
  ],
  constraints: {
    pricing: "Not published",
    availability: "Not checked",
    serviceArea: "Not specified",
    booking: "Not supported by this demonstration",
    payment: "Not supported by this demonstration",
  },
  contact: {
    method: "Use the provider website's contact channel",
    url: "./index.html",
  },
});
