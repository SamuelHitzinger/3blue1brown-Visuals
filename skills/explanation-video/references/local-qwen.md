# Experimental local Qwen narration and forced alignment

Use this optional backend only after auditioning the chosen stock voice. Local execution does not establish naturalness, correct pronunciation, explanatory pacing, or complete spoken content. Qwen's pace instructions are preferences: the tested 101-word proof produced about 153 WPM with Ryan and 159 WPM with Aiden despite requesting 170–185 WPM. Do not silently replace a user's selected voice.

The backend runs the official Qwen3-TTS 1.7B CustomVoice model in an isolated Python process. The optional Qwen3-ForcedAligner 0.6B runs in a second environment because their Transformers pins differ. Narration text and audio remain local. Inference sets offline mode and never downloads missing dependencies or models. Missing setup fails with an error; there is no fallback voice or proportional-word timing.

## Provision explicitly

The installed plugin may be read-only. Set `$pluginRoot` to its absolute directory and `$workRoot` to your writable project directory; all environments, models, caches, film contracts and output belong under `$workRoot`. The commands use absolute helper paths and import the plugin through `PYTHONPATH`, so they do not require a writable installation or a particular current directory. Python 3.12 must be available. Check free disk on the workspace volume before installing: the CUDA runtime, two environments, and model/cache copies require several gigabytes beyond the roughly 1.84 GB aligner checkpoint. The tested host had an RTX 5080 with 16 GB VRAM; smaller hardware is not certified. CUDA 12.8 PyTorch includes Blackwell support. Other hardware may need an appropriate official PyTorch build.

```powershell
$pluginRoot = (Resolve-Path 'C:/path/to/installed/explanation-video').Path
$workRoot = 'C:/path/to/writable/video-project'
New-Item -ItemType Directory -Force -Path $workRoot | Out-Null
$workRoot = (Resolve-Path $workRoot).Path
Get-PSDrive -PSProvider FileSystem
$env:PYTHONPATH = $pluginRoot
$env:PYTHONDONTWRITEBYTECODE = '1'
$env:PIP_CACHE_DIR = Join-Path $workRoot '.runtime/pip-cache'
$ttsPython = Join-Path $workRoot '.runtime/qwen-venv/Scripts/python.exe'
$ttsRuntime = Join-Path $workRoot '.runtime/qwen'
$alignPython = Join-Path $workRoot '.runtime/qwen-aligner-venv/Scripts/python.exe'
$alignRuntime = Join-Path $workRoot '.runtime/qwen-aligner'

py -3.12 -m venv (Join-Path $workRoot '.runtime/qwen-venv')
& $ttsPython -m pip install torch==2.10.0 torchaudio==2.10.0 --index-url https://download.pytorch.org/whl/cu128
& $ttsPython -m pip install qwen-tts==0.1.1 --index-url https://pypi.org/simple
& $ttsPython (Join-Path $pluginRoot 'scripts/qwen_audition.py') --runtime $ttsRuntime --download

py -3.12 -m venv (Join-Path $workRoot '.runtime/qwen-aligner-venv')
& $alignPython -m pip install torch==2.10.0 torchaudio==2.10.0 --index-url https://download.pytorch.org/whl/cu128
& $alignPython -m pip install qwen-asr==0.0.6 --index-url https://pypi.org/simple
& $alignPython (Join-Path $pluginRoot 'scripts/qwen_align.py') --runtime $alignRuntime --download
```

On POSIX systems, create environments with `python3.12 -m venv` and use their `bin/python` executables. Windows was tested; other platforms need a local smoke test. Installation is a separate explicit network operation. Both download scripts use official Qwen repositories, check disk headroom, pin the resolved revision and save file hashes in `model-provenance.json`. Retain these manifests with the model directories. The backend verifies every model file against its manifest before accepting cached identity or generating speech; unexpected extra files fail validation. Moving models is supported by explicit directory settings; preserve the associated runtime manifest.

Tested model revisions:

- `Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice`: `0c0e3051f131929182e2c023b9537f8b1c68adfe`
- `Qwen/Qwen3-TTS-Tokenizer-12Hz`: `7dd38ad4e9bad454aae9cd937d0cd577604fe229`
- `Qwen/Qwen3-ForcedAligner-0.6B`: `c7cbfc2048c462b0d63a45797104fc9db3ad62b7`

Download scripts resolve current official revisions when invoked. Reconstruct the listed versions with `huggingface_hub.snapshot_download(..., revision=...)` and preserve/rebuild a matching manifest rather than claiming a later download is byte-identical. Official model cards and packages report Apache-2.0; keep their license material when redistributing.

## Narrate using explicit runtimes

```powershell
# Main studio environment provisioned with bootstrap.ps1 -Workspace $workRoot.
$studioPython = Join-Path $workRoot '.venv/Scripts/python.exe'
$filmPath = Join-Path $workRoot 'film.json'
$outputPath = Join-Path $workRoot 'output/qwen-preview'
& $studioPython -m studio narrate $filmPath --output $outputPath --provider qwen --voice Ryan --qwen-python $ttsPython --qwen-runtime $ttsRuntime --qwen-aligner-python $alignPython --qwen-aligner-runtime $alignRuntime --instructions "Speak conversationally and briskly, with thoughtful emphasis and brief natural pauses."
```

Choose `Ryan` or `Aiden`; these are stock synthetic voices. Omit both aligner arguments to generate speech without measured word alignment. The film still requires its normal pacing, explanation, visual and listening reviews before final rendering.

Settings:

| Setting | Meaning |
| --- | --- |
| `qwen_python`, `qwen_runtime` | Isolated TTS executable and writable runtime; alternatively `QWEN_PYTHON`, `QWEN_RUNTIME`. |
| `model` | Local CustomVoice directory; defaults to `<runtime>/models/customvoice`. |
| `voice`, `instructions` | Stock Ryan/Aiden and natural-language delivery direction. Beat delivery instructions are appended by the narration pipeline. |
| `seed` | Integer seed, default 23. It does not guarantee identical audio across hardware/software. |
| `max_new_tokens` | 256–8192, default 4096. Per-beat input is restricted to 1–350 words. |
| `attention` | `sdpa` (default) or `eager`; no FlashAttention compilation is required. |
| `qwen_aligner_python`, `qwen_aligner_runtime` | Optional isolated aligner executable/runtime; corresponding `QWEN_ALIGNER_PYTHON`/`QWEN_ALIGNER_RUNTIME` are supported. Supply both when alignment is wanted. |
| `aligner_model` | Optional local aligner directory, default `<aligner-runtime>/model`. |

`rate`, `speed`, and `voice_data` are not applied to this backend and must be disclosed as unsupported. The current implementation is English-only, CUDA/BF16, single-beat worker execution. It loads models per beat and favors isolation over throughput. Batch/model-persistent execution remains future work.

## Evidence and cache contract

The resolved settings include effective generation controls, pinned model revision and verified file hashes, isolated package/Python/platform versions, and adapter/worker/source hashes. These participate in the narration cache key along with exact text. The output is actual mono 24 kHz PCM16 WAV, regardless of a provider-staging filename suffix.

For the tested `qwen-tts==0.1.1`, CustomVoice loads its audio tokenizer from **`<model>/speech_tokenizer`**, as implemented by `Qwen3TTSForConditionalGeneration.from_pretrained`; the text processor also loads from the configured CustomVoice model directory. The identity recursively includes these nested tokenizer weights/configuration and the top-level vocabulary/tokenizer files. The separately downloaded `<runtime>/models/tokenizer` snapshot is not loaded by this CustomVoice path and does not affect its cache identity. Do not redirect the tokenizer outside the checked model tree without extending the identity contract and retesting it.

The worker reuses `scripts/qwen_audition.py` and `scripts/qwen_align.py`. Subprocess arguments use a list with `shell=False`. Outputs are staged and validated before publishing audio. Nonzero exit, timeout, missing response, invalid PCM, hash/duration mismatch, changed runtime identity, or missing observed codec EOS causes failure. Existing audio is not replaced by an inference failure.

The TTS observer records the final generated token and compares it with the model's codec EOS. Missing EOS is treated as possible token-cap truncation and rejected. Observed EOS is termination evidence, **not proof that all words were spoken correctly**. Forced alignment conditions on supplied text and cannot supply that proof either. Listening remains required.

Preserve `.qwen.json` speech provenance, `.alignment.json` full alignment provenance, and `.words.json` integration records with the WAV. The pipeline binds sidecars to the imported audio/text and checks their hashes on cache reuse. Do not attach an old sidecar to newly generated or time-stretched audio.

## Alignment precision and repairs

The aligner's model configuration uses **80 ms timestamp bins**. Three decimal places in its API do not imply millisecond precision. Its official `fix_timestamp` may copy neighboring times or interpolate nonmonotonic predictions. A temporary observer captures raw and repaired values without changing installed package code. Each word retains `repaired`, endpoint flags, raw bins/times, original display-token mapping, `zero_duration`, and `usable_for_cue`.

Repaired and zero-duration words must not silently become animation cue evidence. Match consecutive phrase words, disambiguate repeated occurrences, and hold uncertain cues for review. The tested Ryan proof had four repaired words; Aiden had one. Successful structural checks establish finite, monotonic, in-range timestamps and text-token correspondence; they do not certify acoustic accuracy or explanation/animation cohesion.

Primary sources: [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS), [Qwen3-ASR/ForcedAligner](https://github.com/QwenLM/Qwen3-ASR), [PyTorch Blackwell support](https://pytorch.org/blog/pytorch-2-7/). Source/API inspection and Windows smoke tests performed 2026-10-06.
