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

The initial demonstration will model a small service marketplace:
- a directory agent helps visitors find a service;
- independent provider websites publish their own agent networks;
- the directory can ask a provider network for public service information;
- the visitor sees and approves the external contact before the peer is fetched;
- the provider network runs in the visitor's browser using the visitor's active inference configuration.

The first implementation includes protocol artifacts, a consent-gated peer resolver, the reference browser runtime, and a directory/provider network pair. The provider fixture is deliberately fictional and publishes only synthetic read-only information. The browser runtime is copied from the upstream project without local modifications; project-specific behavior is implemented in the network definitions, manifests, action adapters, and website shell.

## Repository layout

```
public/
  agent-manifest.json       Public network index
  networks/
    service_directory.json  Portable network definition
  index.html                Demo page
  app.js                    Artifact inspector
  site.js                   Browser runtime bootstrap
  runtime/                  Vendored reference runtime (unchanged)
  partners/brightgrid/      Fictional provider with a public action bridge
  styles.css                Presentation
  assistant.css             Runtime theme
src/
  protocol.js               Manifest and network validation
  peer.js                   Consent-gated peer resolution
tests/
  protocol.test.js
  peer.test.js
  network.test.js
  provider.test.js
  server.test.js
```

## Development

Requires Node.js 22 or newer.

```sh
npm test
npm run check
npm run verify
npm run serve
```

Run two local origins in separate terminals to exercise cross-origin peer loading:

```sh
PORT=4173 npm run serve
PORT=4174 npm run serve
```

Open http://localhost:4173. The directory is configured to call the fictional provider at `http://127.0.0.1:4174/partners/brightgrid/provider_profile`. Both servers serve the same repository files on different origins, which exercises browser CORS and the provider bridge path. BrightGrid is fictional and its catalog is synthetic.

## Status

Early development. The repository includes a local peer fixture and integration tests for manifests, action registration, CORS headers, peer consent, URL validation, and bounded artifact loading. A full browser-driven model turn and cross-origin bridge handshake still require an end-to-end run with a configured model key.

## Specification

See the [Open Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The upstream specification is evolving; implementation decisions should be checked against its latest version.

## Third-party runtime

The browser runtime under `public/runtime/` is vendored from the Open Agentic Web project's `skills/agentify-website/runtime/` directory. Its upstream README identifies the Apache-2.0 license and upstream source commit. The corresponding license is included at `public/runtime/LICENSE.txt`. The `action-transport.js` file contains one documented local hardening change: bridge action catalogs are filtered against exact caller origins before exposure. Keep other runtime changes isolated and reviewable against upstream.

Upstream: https://github.com/cognizant-ai-labs/agentic-web

Local bridge security: the BrightGrid fixture allowlists only `http://127.0.0.1:4173`. If the directory origin changes, update `callerOrigins` in `public/partners/brightgrid/bridge/bridge-actions.js` to the exact origin. Do not use `*` for a deployed provider unless its public actions are intentionally open to every caller.

## Validate a provider publication

Run `npm run validate:publication` before publishing. The validator walks `public/`, validates each site manifest and network definition, checks the front-agent references, verifies every remote network reference has an exact `links.json` binding, enforces closed peer allowlists against the resolved target origin, and confirms declared action modules and bridges exist. It also recognises the reference runtime's smaller action-bridge manifest.

Use `npm run verify` to run the full test suite, syntax checks, and publication validation together.
