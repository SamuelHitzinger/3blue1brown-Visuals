# One field, three local questions

A 26-second silent example of a moving measurement query in a stationary field. A fixed-size cube visits centers −2, −1 and 1 along x, revealing negative, zero and positive outward flux per unit volume. It assumes familiarity with vector fields, signed face flux and division by volume; it is not a complete introduction to divergence.

## Run

Use the plugin's Python environment. Put the plugin root on `PYTHONPATH` and set `PYTHONDONTWRITEBYTECODE=1` so a read-only installation remains untouched. From the plugin root:

```text
python examples/local-query/check.py
python examples/local-query/build_timeline.py --output output/local-query
python -m studio render examples/local-query/scene.py LocalQuery --output output/local-query --quality h --renderer opengl --supersample 2 --silent
```

For an installed plugin, replace the relative example paths with their installed paths and choose a writable workspace output directory. The builder writes only to `--output`; the checker prints to stdout unless given `--output FILE`. The render command keeps generated timing, mathematical glyph caches and media in the workspace output. It renders a 4K master and downsamples to 1080p60; omit `--supersample 2` for a direct native 1080p60 review.

The scene supports its complete 26-second authored clock. The builder does not offer arbitrary clip ranges. Contract `narration` strings describe intended meaning and are not measured speech. The silent command generates no audio.

## Scope and evidence

The cube is a moving measuring region, not a fluid parcel. For F=(1+x²,y,z), the six exact face products divided by cube volume equal 2c+2. Equality to divergence at the center for this finite cube is specific to this field. Zero net flux at c=−1 is cancellation, not zero field. Coordinates and field values are normalized.

`scene.py`, `model.py` and `film.json` preserve the accepted native-v4 source bytes. The reviewed scene SHA-256 is `b0b9eb4e2ce70bcc0adfa8c07a23d03f7cf461880dd68420a126d2f329a51f4f`. The accepted 4K-derived 1080p60 delivery SHA-256 is `a96b9be5b6b340f8fbd9c007ebc4eb5c9f707581b257e19106364e9d84c537f5`; both its 4K master and delivery were fully decoded to 1,560 regular frames without audio. Independent visual review inspected 14 delivery samples and two native details. See the [visual review](../../evaluations/divergence-local-query-visual-review.md) and [source review](../../evaluations/divergence-local-query-source-review.md) for findings and limits.

The portable `studio render` command was also exercised at direct native 1080p60. Its film is byte-identical to the separately accepted native-v4 proof, SHA-256 `1bc131cfdfa82c939db1e9f89b3453b8ed32c8947c0c27c5b08273a13cbd305a`. The full 1,560-frame decode and all 24 independently reviewed sample-frame comparisons pass, with no candidate-source writes. See the [portability report](../../evaluations/divergence-local-query-portability-review.md).

Mathematical checks and CPU annotation probes do not certify rendered visual quality or integration into a longer film. Acceptance is limited to silent sampled review; continuous playback and creator-level similarity remain unverified. This example's centered query cube is distinct from the B cell in the divergence-notes example.

Only the scene, model, film contract, builder, checker and two Markdown notes belong to the portable example. The generated timeline and private development runners are excluded. Package-level `studio` helpers and the adjacent model are required. `PLAN.md` records the original explanation and exact authored event times without depending on local frozen helper copies.
