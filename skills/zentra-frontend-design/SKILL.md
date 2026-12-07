---
name: zentra-frontend-design
description: Design and refine production-grade UI/UX across ZENTRA Widget (Lit Shadow DOM), ZENTRA Studio (Next.js), and reference host apps (React/Vite) following Anthropic frontend-design principles. Use when building or polishing user interfaces, components, dashboards, or interactive flows.
---

# ZENTRA Frontend Design Skill

Create distinctive, cohesive, high-craft interfaces with clear operational hierarchy and zero generic boilerplate. Instruction-only skill (no external scripts or unreviewed packages).

## Design Principles (Anthropic Frontend Design Baseline)

1. **Purposeful Aesthetic & Visual Hierarchy**
   - Pick an intentional identity per surface:
     - **ZENTRA Studio**: Crisp technical control-plane aesthetic (structured cards, clear status pills, tabular data, monospace IDs/schemas, restrained slate + cobalt accent).
     - **ZENTRA Widget**: Calm, trustworthy assistant surface encapsulated inside Shadow DOM with themeable CSS custom properties (`--zentra-accent`, `--zentra-bg`, `--zentra-surface`, `--zentra-text`).
     - **Host Demo Apps (`demo-crm`, `demo-hrms`)**: Realistic SaaS operational workspaces (KPI summary strip, filterable tables, inline actions, explicit role/permission visibility) rather than placeholder boxes.
   - Establish strong typographic contrast (clear headings, tabular numbers for metrics/amounts, readable `13px–14px` body copy, muted secondary metadata).

2. **Tactile Feedback & Smooth Motion**
   - Provide immediate visual feedback for every state: hover/focus rings, loading skeletons or typing indicators, disabled states while requests are in flight, optimistic/refreshed data after confirmed writes, and explicit error/permission-denied banners.
   - Use subtle CSS transitions (`150ms–220ms cubic-bezier`) for panel open/close, button states, and card reveals without jarring layout shifts.

3. **Security & Accessibility Guardrails**
   - **Never use `innerHTML` or unescaped HTML injection** when rendering LLM responses, citations, or retrieved documents inside Lit or React; render structured text/spans via declarative templates only.
   - Preserve keyboard accessibility (`Escape` closes widget, logical tab order, visible `:focus-visible` outlines, descriptive `aria-label` and `role="dialog"`).
   - Surface authorization boundaries clearly in UI (e.g., disabled/annotated restricted actions and explicit `R0–R3` risk badges on confirmation previews) without relying on UI hiding as security.

## Required Workflow
1. Inspect existing design tokens, Shadow DOM boundaries (`packages/widget`), or host app routes before editing.
2. Design real, interactive state transitions (empty, loading, populated, confirmation-pending, permission-denied, error).
3. Verify keyboard navigation, responsive layout (`calc(100vw - 32px)` on mobile), `tsc`, `eslint`, and Playwright E2E checks after UI changes.
