# Open Service Network

An open, browser-native network of interoperable agentic websites.

Open Service Network explores how independent websites can publish portable agent networks that visitors and other agentic websites can discover, inspect, and run using the visitor's chosen model provider.

## Project direction

This project targets the [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) minimum viable specification. It is not a competing protocol.

Core principles:

- **Portable definitions:** publish declarative JSON network definitions compatible with the Neuro SAN agent-network data model.
- **Browser execution:** peer networks are loaded and executed in the caller's browser, not remotely executed by the peer.
- **Visitor-controlled inference:** the visitor chooses the model router and supplies any required credential.
- **Explicit peer consent:** identify a peer and obtain consent before contacting its origin.
- **Origin isolation:** rely on HTTPS, CORS, and browser security; never bypass them.
- **Bounded execution:** impose limits on peer depth, calls, steps, concurrency, and elapsed time.
- **Honest outcomes:** never turn a timeout into a claim that a business operation succeeded.

## Current demonstration

The first hosted demonstration has two independently deployed origins:

- **Directory:** https://open-service-network-udenes-projects-8089646b.vercel.app
- **BrightGrid Services Demo provider:** https://open-service-network-provider-udenes-projects-8089646b.vercel.app

BrightGrid Services Demo is fictional and its catalog is synthetic. It exposes public read-only demonstration data only. It is not a real business and does not accept bookings, payments, or service requests. Do not use its sample catalog as a source of real-world prices or availability.

The directory publishes a peer reference to the provider's network definition. The provider separately publishes its own manifest, network definition, catalog action, and cross-origin action bridge. The browser must obtain peer consent and then communicate with the provider through the declared bridge. The directory does not proxy provider actions.

These are public staging deployments, not a production launch. The hosted browser proof has now passed against both deployed origins: consent decline made zero provider fetches, consented resolution loaded the provider network, the cross-origin MessageChannel returned the provider catalog, an unrelated origin received zero actions, and the browser console reported zero errors. The machine-readable evidence, execution log, and screenshot are committed under `artifacts/`. A full natural-language model turn using a visitor-configured model key remains a separate release gate.

## Create an independent provider

The repository includes a provider starter generator. It creates a provider publication with a network manifest, portable network definition, read-only catalog action, cross-origin bridge, exact caller-origin allowlist, and setup guide.

```sh
npm run create:provider -- --slug northstar-services --name "Northstar Services" --caller-origin https://directory.example
```

For local development, an exact loopback origin is accepted:

```sh
npm run create:provider -- --slug northstar-services --name "Northstar Services" --caller-origin http://127.0.0.1:4173
```

The generator refuses unsafe slugs, wildcard callers, non-loopback HTTP origins, and existing provider directories. It never overwrites a provider. Review the generated `public/partners/<slug>/PROVIDER.md`, replace the starter catalog with verified public facts, and use the actual directory HTTPS origin as the caller origin before publishing.

The starter bridge exposes only a read-only catalog action. Do not add writes, personal-data exchange, or broad caller access without a separate security design and review.

## Register a provider in the directory

After deploying the generated provider, register its exact public network URL in the directory:

```sh
npm run register:provider -- --slug northstar-services --provider-url https://provider.example/partners/northstar-services/provider_profile --directory-origin https://directory.example
```

Registration checks that the generated provider bridge trusts the directory origin, then updates the directory network tool reference, provider label, exact `links.json` binding, and closed peer-origin allowlist. It is safe to run more than once for the same provider URL. Review the changes and run `npm run validate:publication` before publishing. It changes local publication files only; it does not deploy anything.

## Development and verification

Requires Node.js 22 or newer.

```sh
npm test
npm run check
npm run validate:publication
npm run verify
npm run serve
```

Run two local origins in separate terminals to exercise cross-origin peer loading:

```sh
PORT=4173 npm run serve
PORT=4174 npm run serve
```

The directory and provider must be served from distinct origins to exercise browser CORS and the bridge path. Use the exact directory origin in the provider bridge allowlist; do not use wildcard origins.

## Deployment

The static directory and provider are separate Vercel projects. Each build runs the repository verification suite and builds its own output directory. The directory deployment additionally runs a live smoke test against both hosted origins, checking manifests, network references, provider bridge assets, CORS, exact caller-origin configuration, and the directory worker CSP.

Current deployment branches:

- `deploy/vercel-static-production`: directory deployment.
- `deploy/brightgrid-provider-preview`: independently hosted demo provider.

The branch names are historical; the current deployments are staging. The Vercel projects are not yet connected to automatic GitHub deployments, so pushing a commit does not currently imply that Vercel has deployed it. Verify the deployment's commit SHA and READY state before relying on a change.

## Repository layout

- `public/agent-manifest.json`: public directory network index.
- `public/networks/`: portable directory network definition.
- `public/partners/`: provider publications and demo fixture.
- `public/runtime/`: vendored reference browser runtime.
- `src/`: protocol, peer resolution, and publication validation.
- `scripts/create-provider.mjs`: provider starter generator.
- `scripts/register-provider.mjs`: exact-origin provider registration.
- `scripts/validate-publication.mjs`: publication validator.
- `scripts/smoke-deployment.mjs`: hosted directory/provider integration smoke test.
- `tests/`: protocol, peer, server, bridge-policy, publication, build, and generator tests.

## Publication validation

Run `npm run validate:publication` before publishing. The validator walks `public/`, validates each site manifest and network definition, checks front-agent references, verifies every remote network reference has an exact `links.json` binding, enforces closed peer allowlists against resolved target origins, and confirms declared action modules and bridge assets exist. It also recognises the reference runtime's smaller action-bridge manifest.

## Security model

- Remote peer URLs must use HTTPS. HTTP is accepted only for loopback development.
- Provider bridges allow only exact caller origins.
- Registration compares the generated bridge against the expected generated output; it does not execute provider-supplied JavaScript.
- The browser sandbox accepts only same-origin worker URLs.
- The directory's worker response has a restrictive Content Security Policy.
- The first provider exposes read-only synthetic catalog data. Real-world mutations require a separate threat model, authentication design, consent flow, and tests.

## Status and remaining verification

Automated verification covers protocol artifacts, peer consent and URL validation, bounded artifact loading, local HTTP/CORS behavior, bridge caller-origin filtering, publication validation, provider generation, static builds, a hosted HTTP smoke test, and the hosted Chromium proof against the actual Vercel staging origins.

The remaining end-to-end release gate is a natural-language model turn using a visitor-configured model key. The hosted browser proof establishes the browser runtime's peer-resolution and action-bridge path; it does not claim to prove model quality or a complete AI conversation.

## Specification

See the [Open Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The upstream specification is evolving; implementation decisions should be checked against its latest version.

## Third-party runtime

The browser runtime under `public/runtime/` is vendored from the Open Agentic Web project's `skills/agentify-website/runtime/` directory. Its upstream README identifies the Apache-2.0 license and upstream source commit. The corresponding license is included at `public/runtime/LICENSE.txt`.


## Hosted browser proof

Install the Playwright Chromium browser once, then run the browser proof against the public staging deployments:

```sh
npx playwright install chromium
npm run test:hosted-browser
```

The script verifies that declining peer consent causes zero provider fetches, accepting consent resolves the published provider network, the directory origin completes the real cross-origin MessageChannel handshake and reads the provider catalog, and an unrelated loopback origin receives no exposed actions. It writes a screenshot to `artifacts/osn-hosted-browser-proof.png` and prints machine-readable JSON evidence. Override `OSN_DIRECTORY_URL` and `OSN_PROVIDER_URL` to test other deployments.

This is a technical integration proof, not a model-quality test. A separate manual conversation with a visitor-controlled OpenRouter key is still required to prove the complete natural-language model turn.
