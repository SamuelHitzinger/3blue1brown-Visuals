"""Package generated source as data. This module never imports or executes it."""

import io
import json
import re
import zipfile


MAX_RESULT_BYTES = 4 * 1024 * 1024


def json_bytes(value):
    data = (json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + "\n").encode("utf-8")
    if len(data) > MAX_RESULT_BYTES:
        raise ValueError("Generated result exceeds the artifact size limit")
    return data


def artifact_files(result):
    """Return fixed names only; model-generated paths are never used."""
    code = result.get("animation_code")
    scene_class = result.get("scene_class")
    renderer = result.get("renderer")
    has_code = isinstance(code, str) and bool(code.strip())
    valid_class = isinstance(scene_class, str) and bool(re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]{0,127}", scene_class))
    valid_renderer = renderer in ("opengl", "cairo")
    needs_revision = result.get("status") == "needs_revision"
    if needs_revision:
        validation = result.get("validation", {})
        errors = validation.get("errors", []) if isinstance(validation, dict) else ["Invalid validation metadata"]
        invalid_source = not (has_code and valid_class and valid_renderer) or bool(errors)
        note = ("The draft is not runnable: source or scene metadata failed validation.\n\n" if invalid_source else
                "The draft requires revision. No render command is provided for an unapproved draft.\n\n")
        readme = ("# Animation generation diagnostics\n\n" + note +
                  "Generation exhausted its bounded revision budget. result.json preserves the response, "
                  "draft history, reviews, and validation findings. Any scene.py file is an unapproved "
                  "draft retained for repair, not an executable deliverable. Generated code has not been run.\n\n"
                  "Validation findings:\n\n```json\n" + json.dumps(errors, ensure_ascii=False, indent=2) + "\n```\n")
        files = {"result.json": json_bytes(result), "README.md": readme.encode("utf-8"),
                 "requirements.txt": b"manim==0.21.0\n"}
        for field in ("film", "timeline"):
            if field in result:
                files[field + ".json"] = json_bytes(result[field])
        if has_code:
            files["scene.py"] = code.encode("utf-8")
        return files
    if not has_code:
        raise ValueError("Missing animation_code")
    if not valid_class:
        raise ValueError("Invalid scene_class")
    if not valid_renderer:
        raise ValueError("Invalid renderer")
    readme = (
        "# Generated explanation animation\n\n"
        "This bundle contains generated Python source, not a rendered or visually verified video. "
        "Read result.json for review status, validation findings, and remaining limitations.\n\n"
        "Inspect scene.py before running it. Render in an isolated environment without API keys, "
        "credentials, or access to private files. Source review is not a security sandbox.\n\n"
        "Install requirements.txt in that environment (Manim Community 0.21.0, including NumPy). "
        "An OpenGL scene also requires a working graphics context. Tex or MathTex objects require "
        "a working LaTeX installation. Generated scene compatibility is not runtime-verified.\n\n"
        "Render command (run from this bundle directory):\n\n"
        f"```text\npython -m manim --renderer {renderer} -qh --fps 60 scene.py {scene_class}\n```\n\n"
        "film.json records the teaching plan; timeline.json records intended animation timing. "
        "The backend has not executed scene.py or verified rendered frames.\n"
    )
    return {"scene.py": code.encode("utf-8"), "film.json": json_bytes(result.get("film", {})),
            "timeline.json": json_bytes(result.get("timeline", [])), "result.json": json_bytes(result),
            "README.md": readme.encode("utf-8"), "requirements.txt": b"manim==0.21.0\n"}


def build_bundle(result):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name, data in artifact_files(result).items():
            archive.writestr(name, data)
    return buffer.getvalue()
