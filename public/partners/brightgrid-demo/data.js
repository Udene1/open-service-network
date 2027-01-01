// Fictional demonstration data. This is not a real provider or commercial offer.
export const PROVIDER_CATALOG = Object.freeze({
  provider: { id: "brightgrid-demo", name: "BrightGrid Services Demo" },
  services: [
    {
      id: "payment-integration",
      name: "Payment integration",
      description: "Demonstration capability for connecting checkout flows to payment APIs.",
      availability: "Not checked",
      pricing: "Not published",
    },
    {
      id: "backend-api",
      name: "Backend API development",
      description: "Demonstration capability for API design and third-party service integration.",
      availability: "Not checked",
      pricing: "Not published",
    },
    {
      id: "systems-integration",
      name: "Systems integration",
      description: "Demonstration capability for connecting business software through documented interfaces.",
      availability: "Not checked",
      pricing: "Not published",
    },
  ],
  constraints: {
    serviceArea: "Not published",
    deliveryTimes: "Not published",
    qualifications: "Not verified",
    customerReviews: "Not available",
    booking: "Not supported",
    payment: "Not supported",
  },
});
