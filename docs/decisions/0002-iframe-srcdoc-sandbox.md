# ADR 0002 — Preview child code in a `srcdoc` iframe with `allow-scripts`

**Status:** accepted

## Context

Kids type HTML/CSS/JS and must see it run instantly. Options were: a server-side
renderer, a Web Worker + canvas shim, or an iframe. The preview must not be able to
read the parent app, its storage, or the network, and console output must reach the
editor.

## Decision

Build one HTML document string (`buildSrcdoc`), inject a console bridge before the
user's script, and load it into `<iframe sandbox="allow-scripts" srcDoc={...}>` with a
strict CSP meta (`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:`).
Console and `window.onerror` are forwarded with `parent.postMessage`; the parent only
accepts messages whose `event.source` is that iframe's `contentWindow`.

## Consequences

- No `allow-same-origin` means an opaque origin: the frame cannot touch parent DOM,
  cookies, or localStorage — the core safety property.
- `srcdoc` gives a fresh document per run, so there is no stale state to clear.
- The CSP blocks every external asset, including fonts and images; lessons must inline
  or use `data:` URIs. That is intentional.
- `parent.postMessage(..., "*")` is required because an opaque origin has no usable
  target origin; the source check, not the target, is the guard.
- Not a hard security boundary against a browser engine bug; treat it as strong
  defence-in-depth.
