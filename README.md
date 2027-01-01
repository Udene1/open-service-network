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

## First demonstration

The initial demonstration models a service directory and independent provider network. BrightGrid is fictional and its catalog is synthetic. It exposes only public read-only information; no real bookings, pricing, payments, or service requests are available.

The browser runtime is vendored from the upstream Open Agentic Web project. Project-specific behavior lives in the network definitions, manifests, action adapters, and website shell.

## Create an independent provider

The repository now includes a provider starter generator. It creates a complete provider publication with a network manifest, portable network definition, read-only catalog action, cross-origin bridge, exact caller-origin allowlist, and setup guide.

```sh
npm run create:provider -- --slug northstar-services --name "Northstar Services" --caller-origin https://directory.example
```

For local development, an exact loopback origin is accepted:

```sh
npm run create:provider -- --slug northstar-services --name "Northstar Services" --caller-origin http://127.0.0.1:4173
```

The generator refuses unsafe slugs, wildcard callers, non-loopback HTTP origins, and existing provider directories. It never overwrites a provider. Review the generated `public/partners/<slug>/PROVIDER.md`, replace the starter catalog with verified public facts, and update the caller directory's `links.json` and `allowed_peers` to the provider's actual HTTPS origin before deployment.

The starter bridge exposes only a read-only catalog action. Do not add writes, personal-data exchange, or broad caller access without a separate security design and review.\n\n## Register a provider in the directory\n\nAfter deploying the generated provider, register its exact public network URL in the directory:\n\n```sh\nnpm run register:provider -- --slug northstar-services --provider-url https://provider.example/partners/northstar-services/provider_profile --directory-origin https://directory.example\n```\n\nRegistration checks that the generated provider bridge trusts the directory origin, then updates the directory network tool reference, provider label, exact `links.json` binding, and closed peer-origin allowlist. It is safe to run more than once for the same provider URL. Review the changes and run `npm run validate:publication` before publishing. It changes local publication files only; it does not deploy anything.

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

Open http://127.0.0.1:4173. The directory demo is configured to call the fictional provider at http://127.0.0.1:4174/partners/brightgrid/provider_profile. Both servers serve the same repository files on different origins, exercising browser CORS and the provider bridge path.

## Repository layout

- `public/agent-manifest.json`: public directory network index.
- `public/networks/`: portable directory network definition.
- `public/partners/brightgrid/`: fictional provider fixture.
- `public/runtime/`: vendored reference browser runtime.
- `src/`: protocol, peer resolution, and publication validation.
- `scripts/create-provider.mjs`: provider starter generator.\n- `scripts/register-provider.mjs`: exact-origin provider registration.
- `scripts/validate-publication.mjs`: publication validator.
- `tests/`: protocol, peer, server, bridge-policy, publication, and generator tests.

## Publication validation

Run `npm run validate:publication` before publishing. The validator walks `public/`, validates each site manifest and network definition, checks front-agent references, verifies every remote network reference has an exact `links.json` binding, enforces closed peer allowlists against resolved target origins, and confirms declared action modules and bridge assets exist. It also recognises the reference runtime's smaller action-bridge manifest.

## Status and remaining verification

The repository has automated tests for protocol artifacts, peer consent and URL validation, bounded artifact loading, local HTTP/CORS behavior, bridge caller-origin filtering, publication validation, and provider generation.

A full browser-driven model turn and cross-origin MessageChannel handshake still need an end-to-end run with a configured model key. Do not treat passing Node tests as proof that the complete browser conversation works.

## Specification

See the [Open Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The upstream specification is evolving; implementation decisions should be checked against its latest version.

## Third-party runtime

The browser runtime under `public/runtime/` is vendored from the Open Agentic Web project's `skills/agentify-website/runtime/` directory. Its upstream README identifies the Apache-2.0 license and upstream source commit. The corresponding license is included at `public/runtime/LICENSE.txt`.

The local `action-transport.js` hardens bridge exposure by filtering action catalogs against exact caller origins. The BrightGrid fixture allowlists only `http://127.0.0.1:4173`. A generated provider receives the exact origin supplied to the generator; verify it before publishing.
