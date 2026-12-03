# ADR-0008: OpenAI Primary Model Provider Behind Adapter

**Status:** Accepted

## Context
MVP development needs reliable tool calling and embeddings while avoiding vendor lock-in.

## Decision
Implement a provider-agnostic model adapter interface in `packages/ai-core`, configured initially with **OpenAI** (`gpt-4o-mini` / `gpt-4o` for chat & tool calling, `text-embedding-3-small` with 1536 dimensions for embeddings).

## Consequences
- Model providers can be swapped or benchmarked via the evaluation harness without changing orchestrator or gateway logic.
