# OpenAI API backend adaptation

User request: move Explanation Studio authoring into a backend using the OpenAI API and return animation code. Existing local-chat plugin remains available. No dependency on Codex tools, Claude tools, or manual chat orchestration is allowed in generation.

## Deliverable

Python backend with a callable generation function, JSON HTTP endpoint, CLI, and downloadable source bundle. Topic, pasted notes, or existing OpenAI file IDs are inputs. Output includes a self-contained Manim scene, explanation contract, authored timing, coverage audit, independent source critique, and honest validation status. Audio remains deferred; narration text can be authored without synthesizing speech.

## Architecture

1. OpenAI Responses API planner creates source coverage, prerequisites, visual reasoning beats and durations.
2. Separate writer request produces one self-contained Manim source file. The backend loads maintained visual craft guidance into prompts instead of expecting a chat to discover skills.
3. Deterministic checks validate the contract and parse/compile Python without executing generated code.
4. Separate stateless critic request evaluates explanation completeness, pacing intent, dimensional choices and source implementation. It cannot certify rendered motion or voice quality from code.
5. Bounded revisions address failures. Exhaustion returns `needs_revision` with artifacts and findings rather than claiming success.

Generation uses the standard library and the existing pure-Python contract validator. OpenAI key/model are backend environment configuration; credentials never enter output files. REST calls use structured output schemas, explicit timeouts and output bounds. No live API key is configured in the development session.

WSGI endpoint and CLI wrap the same callable. HTTP input is bounded, only fixed routes are exposed, and ZIP paths are fixed by the backend. The development server binds loopback by default. Public serving requires a backend token and a production WSGI/reverse-proxy deployment. Model output is never executed in the API process. Rendering, if requested, belongs to an isolated worker with its own resource restrictions; code generation does not require GPU/Manim installation.

## Verification plan

- Unit tests exercise invalid requests, upstream failures/refusals/incomplete output, deterministic source checks, source coverage, successful critique and exhausted revisions using injected responses.
- HTTP tests exercise authentication, input size/type, error redaction, route behavior and returned source bundle contents.
- Integration test drives the real HTTP/client/pipeline using a local fake Responses transport. This proves wiring, not model quality.
- A generated-code specimen is rendered only if provenance and isolation are explicit; no fictitious live generation claim.
- Fresh archive extraction must import backend without Manim and preserve the existing plugin release.
- Live OpenAI generation remains unverified without `OPENAI_API_KEY`; all release notes state that limit.

## Work ownership

- `api_core`: schemas, API client, pipeline, core tests.
- `api_http`: WSGI, CLI, fixed artifact bundle, wrapper tests.
- Root: reference prompt resources, documentation, integration/packaging checks and final review.

This adaptation does not change the outstanding artistic-quality verdict for previous films.
