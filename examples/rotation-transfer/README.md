# Rotation order: an original silent transfer example

A 60-second explanation for a beginner: two identical asymmetric brackets receive the same fixed-world x and y quarter turns in opposite orders. Their gold tips land on different axes. During each second turn, the highlighted world axis stays fixed, the gold tip remains on it, and a blue arm moves along its real circular path. Matched final views show why the order matters.

The example was authored as a fresh consumer of the packaged skill, without reading or copying the package's previous PCA, heat or volume scene layouts. The visible geometry is driven by exact active rotation matrices acting on column vectors. Fixed-world composition premultiplies the second matrix. The analytic checks cover both endpoint products, orthogonality, determinant and invariant gold tips at 101 angles. Quaternions, body-axis conventions and a general classification of commuting rotations are outside this counterexample's scope.

## Run

From the plugin root, using the existing Python environment and with that root on `PYTHONPATH`:

```text
python examples/rotation-transfer/check.py
python examples/rotation-transfer/build_timeline.py --output output/rotation-proof --start 14 --end 32
python -m studio render examples/rotation-transfer/scene.py RotationFilm --output output/rotation-proof --quality h --renderer opengl --silent
python examples/rotation-transfer/build_timeline.py --output output/rotation
python -m studio render examples/rotation-transfer/scene.py RotationFilm --output output/rotation --quality h --renderer opengl --silent
```

For a read-only installation, replace the output arguments with a writable workspace directory. Generated timelines are written only to the requested output directory. All timing is explicitly authored for silent visuals. The nonempty `narration` contract fields describe intended meaning for validation; no audio is synthesized or loaded. Proof clips preserve source-relative beat/cue clocks and supply a separate source-time offset.

The scene depends only on the adjacent `model.py`, Manim/NumPy and the package's `studio.spatial` and `studio.spatial_meshes` helpers. It contains no user-specific absolute paths or dependency on another example.

## Review evidence and limits

The current full reviewed movie SHA256 is `c985d9cb85991e7a8d7a321df4d41972632c5933acf88ac47f5911d7fa02dd7b`. It decoded as exactly 3600 frames at native 1920×1080/60 fps, 60.000 seconds, with no audio. The hierarchy revision was independently reviewed in a 34-second focus at 47 timestamps, then in the full film at 41 timestamps including the opening, left first turn and ending. It improves geometric emphasis with a compact header and equally enlarged trial views. Essential causal captions, mathematical states and the sixty-second action clock remain unchanged. See `evaluations/rotation-hierarchy-visual-review.md` and the independent source review for evidence and limits.

`scene.py` is byte-identical to the accepted hierarchy render input (SHA256 `696a6da69b3e83c95aa9fd7b9a25e13e2474d2e27108198379e6d90bb96eed77`). Model, film contract, timeline builder and analytic check remain unchanged from the original accepted example. The original movie and its 54-timestamp review remain archived; its SHA256 is `a8d54026d4a1f82ac515836d6e33822c7cfb8935530ffd9a01b5926f3ddf6239`.

The common 1.30 display scale applies to both complete geometric worlds from the start. Axis-label anchors share that scale while glyph size and curve stroke width remain presentation choices. Optional gold radius tubes lie inside opaque arms and are not claimed as visible evidence. These reviews support sampled correctness and legibility; continuous normal-speed playback, voice quality and creator-level parity remain unverified.

## Lessons retained from actual failures

- Use one clock domain in caption predicates. A local 18-second proof beginning at source second 14 briefly displayed an unrelated final caption when global source time was compared with local duration. Removing that terminal exception fixed the exact affected native frame and its neighbors.
- Change curve stroke opacity separately from fill opacity. A generic opacity update re-enabled fills and produced wedges; stroke-only updates preserved clean circular paths.
- Opposing mesh faces need opposite winding. The bracket now asserts outward normals on every face at construction.
- This installed OpenGL camera returned its inverse rotation as a list. Convert to an array before transposing.
- The installed surface shader applies perspective despite the camera's orthographic property. A long focal distance gives effectively parallel matched views to subpixel accuracy while preserving actual 3D geometry and depth.
- Freeze source hashes and review native encoded frames. Source correctness alone did not catch the caption or fill defects.

Subject reference: [Modern Robotics, Rotation Matrices, Part 2](https://modernrobotics.northwestern.edu/nu-gm-book-resource/3-2-1-rotation-matrices-part-2-of-2/). Creator research came from the packaged research notes; this author makes no claim of direct creator-video playback.
