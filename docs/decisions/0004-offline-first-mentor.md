# ADR 0004 — Offline-first mentor with an optional OpenAI-compatible LLM

**Status:** accepted

## Context

A children's mentor that calls a cloud model by default breaks the "nothing leaves the
house" promise, costs money per hint, and fails when the network is down. But a purely
rule-based mentor is less flexible for open questions.

## Decision

`POST /api/mentor` always produces an answer. If `LLM_API_KEY` and `LLM_MODEL` are set,
it first tries `POST ${LLM_BASE_URL}/chat/completions` with a strict system prompt
(never the full solution; explain → one question → optional 2–4 line snippet);
on any failure it silently falls back to `offlineMentor()`, a deterministic rule engine
that detects common bugs (assignment in `if`, off-by-one, missing id, console errors)
and emits a glossary. Only a *successful* LLM reply counts against the daily cap.

## Consequences

- The product is 100% functional with no external service; the LLM is an enhancement.
- Deterministic hints are testable and free; LLM hints are capped per profile per day
  (`daily_ai_limit`, default 50) and rate limited (30/min).
- Two answer qualities exist; the UI labels the provider (`AI mentor` vs `Local hints`).
- Operator controls egress through `.env` or the parent-only `runtime_config`
  (INV-19); a misconfigured LLM degrades to
  offline rather than erroring, which can hide a bad key — `/api/config.llmConfigured`
  exposes the state.
