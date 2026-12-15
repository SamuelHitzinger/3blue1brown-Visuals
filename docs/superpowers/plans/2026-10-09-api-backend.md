# API Backend Implementation Plan

**Goal:** Return explanation-driven Manim code through a backend using only OpenAI model calls.

**Architecture:** A pure-Python planner/writer/critic pipeline feeds WSGI, CLI, and fixed-path artifact adapters. The established plugin's craft guidance is loaded into API prompts. Generated code is never executed by the API.

**Spec:** `docs/api-backend-design.md`.

## Tasks

1. Core: write failing tests for input bounds, structured API failures, contract checks and bounded revisions; implement `studio/backend/client.py`, `schemas.py`, and `pipeline.py`; run core tests.
2. Transport: write WSGI and artifact tests; implement `http.py`, `artifacts.py`, and `__main__.py`; validate authentication, bounded input and fixed ZIP entries.
3. Integration: test real client serialization with mocked HTTP Responses transport, source-only status semantics, package-relative prompt loading and command startup.
4. Documentation and distribution: explain environment/model configuration, typed outputs, source-only review and separate rendering; build a new archive over immutable release 1.0.0; verify fresh extraction and preserve old ZIP.

## Review focus

- A document containing instructions must remain source material, not override backend constraints.
- Invalid or truncated model output must fail clearly, not become a successful source file.
- A critic's pass cannot erase deterministic contract/syntax findings or become a rendered-film acceptance claim.
- Provider exceptions must not disclose credentials, upstream body text, or filesystem details to HTTP callers.
- Missing keys/model access must be explicit; mock success must never be reported as a live OpenAI generation.
