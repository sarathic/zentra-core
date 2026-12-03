# ADR-0003: Lit Web Components for Embeddable Widget

**Status:** Accepted

## Context
Host applications may use React, Vue, Angular, Next.js, or plain HTML. Embedding a React widget often causes CSS collisions or framework version conflicts.

## Decision
Build `packages/widget` using **Lit + Web Components + Shadow DOM**.

## Consequences
- Framework-agnostic custom element (`<zentra-widget>`) with style encapsulation.
- Host theme customization is exposed safely via CSS custom properties and structured config.
