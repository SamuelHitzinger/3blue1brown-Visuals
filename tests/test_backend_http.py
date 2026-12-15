import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile


def sample_result():
    return {"status": "source_reviewed", "animation_code": "raise RuntimeError('must never execute')\n",
            "scene_class": "ExplanationScene", "renderer": "opengl",
            "film": {"title": "Projection"}, "timeline": []}


class BackendHTTPTests(unittest.TestCase):
    def test_factory_requires_token_unless_explicit_local_opt_out(self):
        from studio.backend.http import create_app
        with patch.dict(os.environ, {"EXPLANATION_BACKEND_TOKEN": ""}):
            with self.assertRaises(ValueError):
                create_app(lambda request: sample_result())
            with self.assertRaises(ValueError):
                create_app(lambda request: sample_result(), token="")
            self.assertTrue(callable(create_app(lambda request: sample_result(), token="", allow_unauthenticated=True)))

    def request(self, app, body=b'{"topic":"vectors"}', path="/v1/animations", method="POST", **headers):
        env = {"REQUEST_METHOD": method, "PATH_INFO": path, "CONTENT_TYPE": "application/json",
               "CONTENT_LENGTH": str(len(body)), "wsgi.input": io.BytesIO(body), **headers}
        captured = {}
        def start_response(status, response_headers):
            captured.update(status=status, headers=dict(response_headers))
        captured["body"] = b"".join(app(env, start_response))
        return captured

    def test_health_and_routes(self):
        from studio.backend.http import create_app
        app = create_app(lambda request: sample_result(), token="secret")
        self.assertEqual(self.request(app, method="GET", path="/health")["status"], "200 OK")
        self.assertEqual(self.request(app, path="/unknown")["status"], "404 Not Found")
        self.assertEqual(self.request(app, method="GET")["status"], "405 Method Not Allowed")

    def test_auth_and_success(self):
        from studio.backend.http import create_app
        calls = []
        app = create_app(lambda request: calls.append(request) or sample_result(), token="secret")
        for auth in ["", "Bearer wrong", "Basic secret", "Bearer sécret"]:
            self.assertEqual(self.request(app, HTTP_AUTHORIZATION=auth)["status"], "401 Unauthorized")
        self.assertEqual(calls, [])
        response = self.request(app, HTTP_AUTHORIZATION="Bearer secret")
        self.assertEqual(response["status"], "200 OK")
        self.assertEqual(calls, [{"topic": "vectors"}])
        self.assertEqual(json.loads(response["body"]), sample_result())

    def test_bad_inputs_never_reach_generator(self):
        from studio.backend.http import create_app, MAX_REQUEST_BYTES
        calls = []
        app = create_app(lambda request: calls.append(request), token="", allow_unauthenticated=True)
        for body in [b"not json", b"\xff", b"[]", b"null", b'{"x":NaN}']:
            self.assertEqual(self.request(app, body=body)["status"], "400 Bad Request")
        self.assertEqual(self.request(app, CONTENT_TYPE="text/plain")["status"], "415 Unsupported Media Type")
        self.assertEqual(self.request(app, CONTENT_LENGTH=str(MAX_REQUEST_BYTES + 1))["status"], "413 Payload Too Large")
        self.assertEqual(self.request(app, CONTENT_LENGTH="invalid")["status"], "400 Bad Request")
        self.assertEqual(self.request(app, CONTENT_LENGTH="")["status"], "411 Length Required")
        self.assertEqual(calls, [])

    def test_errors_are_redacted(self):
        from studio.backend.http import create_app
        def fail(request):
            raise RuntimeError("sk-private provider internal failure")
        response = self.request(create_app(fail, token="", allow_unauthenticated=True))
        self.assertEqual(response["status"], "500 Internal Server Error")
        self.assertNotIn(b"sk-private", response["body"])
        self.assertEqual(json.loads(response["body"])["error"]["code"], "internal_error")

    def test_deep_or_truncated_json_is_bad_request(self):
        from studio.backend.http import create_app
        app = create_app(lambda request: self.fail("Invalid JSON reached generator"), token="", allow_unauthenticated=True)
        self.assertEqual(self.request(app, body=b'{"x":' + b"[" * 2000 + b"0" + b"]" * 2000 + b"}")["status"], "400 Bad Request")
        self.assertEqual(self.request(app, CONTENT_LENGTH="999")["status"], "400 Bad Request")

    def test_provider_errors_use_safe_codes_without_exception_message(self):
        from studio.backend.http import create_app
        class ProviderFailure(RuntimeError):
            code = "api_http_error"
        def fail(request):
            raise ProviderFailure("sk-private provider message")
        response = self.request(create_app(fail, token="", allow_unauthenticated=True))
        self.assertEqual(response["status"], "502 Bad Gateway")
        self.assertEqual(json.loads(response["body"])["error"]["code"], "api_http_error")
        self.assertNotIn(b"sk-private", response["body"])

    def test_oversized_result_is_not_returned(self):
        from studio.backend.http import create_app
        from studio.backend.artifacts import MAX_RESULT_BYTES
        app = create_app(lambda request: {"data": "x" * MAX_RESULT_BYTES}, token="", allow_unauthenticated=True)
        response = self.request(app)
        self.assertEqual(response["status"], "500 Internal Server Error")
        self.assertLess(len(response["body"]), 500)

    def test_token_environment_and_bundle(self):
        from studio.backend.http import create_app
        with patch.dict(os.environ, {"EXPLANATION_BACKEND_TOKEN": "env-token"}):
            app = create_app(lambda request: sample_result())
        response = self.request(app, path="/v1/animations/bundle", HTTP_AUTHORIZATION="Bearer env-token")
        self.assertEqual(response["status"], "200 OK")
        self.assertEqual(response["headers"]["Content-Type"], "application/zip")
        with zipfile.ZipFile(io.BytesIO(response["body"])) as archive:
            self.assertEqual(set(archive.namelist()), {"scene.py", "film.json", "timeline.json", "result.json", "README.md", "requirements.txt"})
            self.assertEqual(archive.read("scene.py").decode(), sample_result()["animation_code"])

    def test_bundle_refuses_command_injection(self):
        from studio.backend.artifacts import build_bundle
        for key, value in [("scene_class", "X; curl bad"), ("renderer", "opengl && bad")]:
            result = sample_result()
            result[key] = value
            with self.assertRaises(ValueError):
                build_bundle(result)

    def test_failed_draft_bundle_preserves_diagnostics_without_render_command(self):
        from studio.backend.http import create_app
        for code in ["", None, "class Broken(:\n"]:
            result = {**sample_result(), "status": "needs_revision", "animation_code": code,
                      "scene_class": "X; curl bad", "validation": {"errors": ["Invalid source syntax"]}}
            response = self.request(create_app(lambda request: result, token="", allow_unauthenticated=True), path="/v1/animations/bundle")
            self.assertEqual(response["status"], "200 OK")
            with zipfile.ZipFile(io.BytesIO(response["body"])) as archive:
                self.assertEqual(json.loads(archive.read("result.json")), result)
                readme = archive.read("README.md").decode()
                self.assertIn("Invalid source syntax", readme)
                self.assertIn("not runnable", readme)
                self.assertNotIn("python -m manim", readme)
                self.assertEqual("scene.py" in archive.namelist(), isinstance(code, str) and bool(code))

    def test_failed_draft_cli_still_saves_diagnostics(self):
        from studio.backend.__main__ import main
        result = {**sample_result(), "status": "needs_revision", "animation_code": "",
                  "scene_class": "", "validation": {"errors": ["Missing animation code"]}}
        with tempfile.TemporaryDirectory() as temp:
            request = Path(temp) / "request.json"
            request.write_text('{"topic":"vectors"}', encoding="utf-8")
            output = Path(temp) / "output"
            with patch("studio.backend.__main__._generate", return_value=result):
                self.assertEqual(main(["generate", "--request", str(request), "--output", str(output)]), 2)
            self.assertEqual(json.loads((output / "result.json").read_text()), result)
            self.assertFalse((output / "scene.py").exists())
            self.assertTrue((output / "animation.zip").is_file())

    def test_cli_refuses_nonempty_output_before_generation(self):
        from studio.backend.__main__ import main
        with tempfile.TemporaryDirectory() as temp:
            request = Path(temp) / "request.json"
            request.write_text('{"topic":"vectors"}', encoding="utf-8")
            output = Path(temp) / "output"
            output.mkdir()
            existing = output / "scene.py"
            existing.write_text("old source", encoding="utf-8")
            with patch("studio.backend.__main__._generate") as generate:
                self.assertEqual(main(["generate", "--request", str(request), "--output", str(output)]), 1)
            generate.assert_not_called()
            self.assertEqual(existing.read_text(encoding="utf-8"), "old source")

    def test_cli_accepts_existing_empty_output(self):
        from studio.backend.__main__ import main
        with tempfile.TemporaryDirectory() as temp:
            request = Path(temp) / "request.json"
            request.write_text('{"topic":"vectors"}', encoding="utf-8")
            output = Path(temp) / "output"
            output.mkdir()
            with patch("studio.backend.__main__._generate", return_value=sample_result()):
                self.assertEqual(main(["generate", "--request", str(request), "--output", str(output)]), 0)
            self.assertTrue((output / "scene.py").is_file())

    def test_cli_saves_revision_and_does_not_execute_source(self):
        from studio.backend.__main__ import main
        result = {**sample_result(), "status": "needs_revision"}
        with tempfile.TemporaryDirectory() as temp:
            request = Path(temp) / "request.json"
            request.write_text('{"topic":"vectors"}', encoding="utf-8")
            output = Path(temp) / "output"
            with patch("studio.backend.__main__._generate", return_value=result):
                self.assertEqual(main(["generate", "--request", str(request), "--output", str(output)]), 2)
            self.assertEqual((output / "scene.py").read_text(), result["animation_code"])
            self.assertTrue((output / "animation.zip").is_file())

    def test_cli_help_and_public_server_guard(self):
        from studio.backend.__main__ import main
        with patch.dict(os.environ, {"EXPLANATION_BACKEND_TOKEN": ""}):
            self.assertEqual(main(["serve", "--host", "0.0.0.0"]), 1)
        result = subprocess.run([sys.executable, "-m", "studio.backend", "--help"], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("generate", result.stdout)

    def test_cli_loopback_explicitly_allows_development_without_token(self):
        from studio.backend.__main__ import main
        with patch.dict(os.environ, {"EXPLANATION_BACKEND_TOKEN": ""}), \
             patch("studio.backend.__main__.create_app") as app, \
             patch("studio.backend.__main__.make_server") as server:
            self.assertEqual(main(["serve", "--host", "127.0.0.1"]), 0)
        app.assert_called_once_with(token="", allow_unauthenticated=True)
        server.return_value.__enter__.return_value.serve_forever.assert_called_once()


if __name__ == "__main__":
    unittest.main()

