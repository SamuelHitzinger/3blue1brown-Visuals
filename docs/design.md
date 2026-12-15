# Explanation Studio: design and acceptance

Build a portable skills plugin that lets a capable AI chat turn a topic or supplied notes into an original, complete, narrated explanatory film. The chat authors topic-specific reasoning and Manim code; deterministic helpers validate contracts, synthesize/cache narration, assemble timing, render, and gather review evidence. This is not a fixed collection of slide templates or an automatic claim of creator-level quality.

## Decisions

- Use Manim Community for explicit mathematical geometry, transformations, tracking, 3D and camera choreography. Preserve objects across explanatory beats. Use other renderers when their simulation/volume strengths matter.
- Prefer a skills plus Python CLI package over a hosted service: works in local agent chats without operating a server or requiring another text-model subscription. A plain chat without file execution cannot render locally; document that boundary.
- Narration providers: original stock neural voice through OpenAI or ElevenLabs when credentials exist; Edge neural speech for accessible previews; recorded audio import for final human narration. No creator voice cloning. Never silently downgrade narration quality.
- A film contract records source coverage, prerequisites, concept dependencies, narration beats, visual evidence, semantic object identities, cue timestamps, dimensionality decisions, and unresolved limitations.
- Audio is generated first, measured, and used as the scene clock. Every beat carries a reusable clip; visuals interpolate across spoken clauses. Text-only symbolic inserts support geometry instead of replacing it.
- Quality is judged on the rendered moving film and actual voice, with timecoded comparison against accessible reference clips. A contact sheet cannot establish motion/pacing/audio quality.

## Completion criteria

Installable package; documented setup and one command per production stage; meaningful tests for validation/timing/cache/media failure modes; full rendered narrated demonstration with 3D and truthful high-dimensional bridge; separate transfer task from lecture notes; independent critical comparison and recorded iteration history. The user further requires an independent critic to judge generated films extremely similar to 3Blue1Brown. Until that judgment is supported by observed evidence, the goal remains active and quality claims remain qualified.

## Critical failures

Unexplained prerequisite; false source coverage; camera movement used as substitute for reasoning; frequent arbitrary scene resets; claims about unseen high-dimensional geometry; mismatched spoken/visual referents; robotic or unreviewed voice; arbitrary time stretching; fabricated watching or quality scores; missing narration represented as a finished film.

## Runtime and permission boundaries

Keep caches, environments and renders task-local. Store no credentials in artifacts. Network providers receive narration text only when selected. Package code, instructions and original analysis, not reference video downloads/transcripts. The empty repository is the isolated task workspace; no extra worktree needed.
