# Security model

## Scope

Open Service Network is an early browser-native interoperability demonstration. It currently exposes public, synthetic provider information only. It does not create bookings, submit orders, accept payments, or connect to real customer systems.

## Trust boundaries

- A peer manifest, network definition, peer response, and provider description are untrusted input.
- The visitor's browser executes peer network definitions. A peer is not given a server-side execution environment by this project.
- The caller's active model router is used for peer execution. A peer manifest must not redirect the visitor's model key to a different router.
- Public peer artifact requests omit cookies, reject redirects, and are bounded to 2 MiB per artifact in the standalone resolver.
- The standalone resolver requires HTTPS for non-local peers and exact network-name matching.
- Cross-origin artifact URLs require a separate consent decision.
- The directory manifest declares a closed peer policy and one exact local demo origin. The browser runtime also presents its peer-consent UI before a remote agent call.
- The provider action bridge exposes only the synthetic read-only provider catalog to the exact local directory origin `http://127.0.0.1:4173`. It has no write action and does not accept personal data. A deployed directory must replace this with its exact public HTTPS origin.

## Local development

The two-origin fixture uses loopback-only HTTP because it is local development. Do not publish the loopback URL as a production provider address. Production peers must use HTTPS and publish their own network URL.

## Before production use

This repository is not a production security certification. Before connecting real providers or customer data, add and independently review:
- strict provider identity and domain-ownership verification;
- production domain-ownership verification and origin-specific bridge caller allowlists;
- rate limits and per-peer execution budgets;
- browser-level tests for popup, MessageChannel, iframe, CORS and consent behavior;
- a complete policy for redirects, DNS rebinding, private-network access and content-type validation;
- audit events that do not capture personal or secret data;
- provider-specific terms, privacy disclosures and abuse reporting.

Never send passwords, API keys, payment data, customer identifiers, or other personal information to an untrusted peer.
