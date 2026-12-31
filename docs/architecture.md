# Architecture and interoperability flow

## Published network

Each website publishes:
- `agent-manifest.json`: network names, front agents, network artifact paths, router metadata, and peer policy.
- `links.json`: the publisher's exact peer-reference-to-network URL bindings.
- one portable network definition per published network.

The directory's front agent references the provider network by its full URL. The runtime resolves that reference using the publisher's `links.json`, checks the caller's peer policy, and asks the visitor before composing the peer.

## Peer execution

1. The directory agent decides it needs published provider information.
2. The runtime resolves the exact provider URL and checks the directory's closed peer policy.
3. The visitor is asked before the provider network is contacted.
4. The provider manifest and network definition are fetched without cookies and without following redirects.
5. The provider network is compiled and executed in the visitor's browser using the caller's active model router and step budget.
6. If the provider needs to expose a website action across origins, the runtime connects to its same-origin action bridge. The bridge returns only actions the provider explicitly registers for the caller. The BrightGrid fixture uses an exact local directory-origin allowlist rather than wildcard exposure; a deployed demo must replace it with the exact public directory origin.
7. The provider agent calls its read-only catalog action and returns grounded information to the directory agent.

## Demo boundary

BrightGrid Services is fictional. Its service categories and integration descriptions are synthetic. The current provider has no pricing, availability, booking, payment, or write operations. A successful response demonstrates network interoperability, not a real commercial offer.
