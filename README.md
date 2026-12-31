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

The first iteration includes protocol artifacts, validation, consent-gated peer resolution, and the upstream browser runtime. The runtime is vendored unchanged so the project can execute portable agent graphs instead of inventing a second orchestration engine. The service-provider bridge and a genuinely independent peer deployment are the next milestones.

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
  networks/                 Portable network definitions
  partners/brightgrid/      Fictional provider with a public action bridge
  styles.css                Presentation
  assistant.css             Runtime theme
src/
  protocol.js               Manifest and network validation
  peer.js                   Consent-gated peer resolution
tests/
  protocol.test.js
  peer.test.js
```

## Development

Requires Node.js 22 or newer.

```sh
npm test
npm run check
npm run serve
```

Open http://localhost:4173. The assistant can ask for the demo provider network URL; enter `http://localhost:4173/partners/brightgrid/provider_profile` when prompted. BrightGrid is fictional and its catalog is synthetic.

## Status

Early development. The current milestone establishes and tests the public artifacts and peer-resolution boundary. It is not yet a complete conforming agent runtime.

## Specification

See the [Open Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The upstream specification is evolving; implementation decisions should be checked against its latest version.

## Third-party runtime

The browser runtime under `public/runtime/` is copied unchanged from the Open Agentic Web project's `skills/agentify-website/runtime/` directory. Its upstream README identifies the Apache-2.0 license and upstream source commit. The corresponding license is included at `public/runtime/LICENSE.txt`. Runtime files are not modified locally; project-specific behavior belongs in the published network, manifest, and site integration.

Upstream: https://github.com/cognizant-ai-labs/agentic-web
