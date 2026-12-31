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

The first iteration focuses on protocol artifacts, validation, peer resolution, and consent. Model orchestration and real service actions will be added in subsequent milestones.

## Repository layout

```
public/
  agent-manifest.json       Public network index
  networks/
    service_directory.json  Portable network definition
  index.html                Demo page
  app.js                    Browser demonstration
  styles.css                Presentation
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

Open http://localhost:4173.

## Status

Early development. The current milestone establishes and tests the public artifacts and peer-resolution boundary. It is not yet a complete conforming agent runtime.

## Specification

See the [Open Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The upstream specification is evolving; implementation decisions should be checked against its latest version.
