# Project map: repositories, branches and the local package

Consolidated on 2026-12-15 (about 60 GB of scattered copies reduced to a 10 GB package). This repository is the single home for the video, animation and visual-creation work.
Notes V2 (`StudiesV2`) is a separate repository and is not covered here.

## GitHub

| Repository | What it is | Status |
| --- | --- | --- |
| [SamuelHitzinger/3blue1brown-Visuals](https://github.com/SamuelHitzinger/3blue1brown-Visuals) | This repository. Continues the hackathon `main` (through PR #113) and holds all later work | **Canonical** |
| [justmycode37/3yellow3white](https://github.com/justmycode37/3yellow3white) | The VIScon hackathon team repository (5 contributors, 107 merged PRs) | Frozen since 2026-10-16. Nothing in it is missing here except PR discussions and Actions secrets |

What was carried over from the team repository:
- `archive/hackathon/main`: its `main`, which adds only PR #114 (removes the automatic VM deploy job). It was not
  ported to this `main` because the README and deploy scripts were rewritten afterwards. The job is harmless here:
  this repository has no deploy secrets, so CI skips the deploy step and still passes.
- `archive/hackathon/*`: the 8 branches that were never merged (closed PRs #7, #19, #21, #25, #36 and the `crawler` branch).
- Every other team branch was squash-merged into `main`, so its content is already in this history.

## Branches

| Branch | Contents |
| --- | --- |
| `film-pipeline` | **Current work.** Director (topic in, film out), animlib engine, molecular kit, WEHI reference film. The Aha! web app was removed here |
| `main` | The Aha! learning app (web app, lesson generation, narration) and the animlib it shipped with |
| `molecular-animations` | Molecular-film branch (Drew Berry homologous recombination reconstruction); 54 commits not in `film-pipeline` |
| `feature/cinematic-molecular`, `overhaul/repo-revision` | Intermediate states, fully contained in the branches above |
| `codex/*` | Earlier feature branches (animlib studio, lecture visual catalog, authoring efficiency) |
| `archive/explanation-studio` | The first, Manim-based pipeline ("Explanation Video Skill", 2026-10-06 to 10-10), an unrelated history |
| `archive/desmos-studio` | Desmos-based visual studio experiment (2026-10-19 to 10-20), an unrelated history |
| `archive/backup-2026-10-21/*` | WIP commits that existed only in the 2026-10-21 branch-backup bundles |
| `archive/icloud-amilibsam` | A merge commit that existed only in an old iCloud Desktop clone |

## Local layout (`C:\Users\samue\Stuff\3yellow3white`)

Git-tracked source is described in the README. Local-only folders (git-ignored, not on GitHub):

| Folder | Contents |
| --- | --- |
| `media/showcases/` | Showcase cuts (through DNA, with film intro) |
| `media/aha-compare/` | Before/after and multiscale renders (HR, kinesin) from the engine comparison runs |
| `media/explanation-studio/` | Final films and release zips of the Manim pipeline (PCA, divergence, heat, matrix, Euler...) |
| `media/reference/wehi-hr/` | The WEHI reference film and its analysis grids |
| `legacy/aha-compare/` | Run folders of those comparisons: plans, scene source, reviews (frames dropped) |
| `legacy/film-work/` | Molecular-film plan, reference analysis, research, patches and gates |
| `legacy/branch-backups-2026-10-21/` | Uncommitted patches and eval data saved on 2026-10-21 (the bundles' commits are on `archive/`) |
| `legacy/DELETION-MANIFEST.md` | What was removed during consolidation and why |
| `data/production/` | The Docker deployments of the Aha! site (:8080 / :8081 / :8082) and the GitHub Pages demo build |
| `data/*` | Evaluation and proof runs (text, scene source and videos kept; frames and binaries dropped) |
| `films/`, `film/out/` | Director run directories and renders |
| `dist/aha-video-local-v3`, `dist/animlib-studio-local` | Builds that Codex installs plugins from (`~/.codex/config.toml`) |

Kept outside the package because tools expect them there: `~/.aha` (video plugin data), `~/.molfilm` (structure
cache), `~/.codex/plugins/cache/{aha-local,animlib-local}` and `Documents/Codex/AnimlibStudio` (plugin runtime and exports).
The OneDrive folder `Documents/ChatGPT/Explanation Video Skill` keeps only its git-tracked source (also on
`archive/explanation-studio`). A few of its folders were created by a sandbox with an ACL that denies access;
they need an elevated `takeown /f <dir> /r /d y` and `icacls <dir> /grant %USERNAME%:F /t` before they can be read or deleted.
