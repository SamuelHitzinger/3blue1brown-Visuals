"""Exercise actual HTTP, Responses transport and generation wiring without API calls."""
import copy
import io
import json
import unittest
import zipfile
from unittest.mock import patch

from studio.backend.client import ResponsesClient
from studio.backend.http import create_app
from studio.backend.pipeline import generate
from tests.test_backend_pipeline import plan, PASS


SOURCE = '''from manim import *
class VectorLesson(ThreeDScene):
    def construct(self):
        self.set_camera_orientation(phi=60*DEGREES, theta=-40*DEGREES)
        axes = ThreeDAxes()
        arrow = Arrow3D(ORIGIN, [2, 1, 1], color=BLUE)
        self.add(axes)
        self.play(Create(arrow), run_time=2)
        self.wait(28)
'''
DRAFT = {"animation_code": SOURCE, "scene_class": "VectorLesson", "renderer": "opengl"}


class BackendIntegrationTests(unittest.TestCase):
    def test_http_to_responses_to_self_contained_bundle(self):
        sent = []
        expected = {"planner": plan(), "writer": DRAFT, "critic": PASS}

        def transport(request, timeout):
            body = json.loads(request.data)
            sent.append(body)
            stage = body["text"]["format"]["name"].removeprefix("explanation_")
            answer = copy.deepcopy(expected[stage])
            return io.BytesIO(json.dumps({
                "status": "completed",
                "usage": {"input_tokens": 100, "output_tokens": 50, "total_tokens": 150},
                "output": [{"type": "message", "content": [{"type": "output_text", "text": json.dumps(answer)}]}],
            }).encode())

        client = ResponsesClient(api_key="fixture-only-key", model="fixture-author", review_model="fixture-critic")
        app = create_app(lambda request: generate(request, client), token="fixture-backend-token")
        payload = json.dumps({"topic": "Vectors", "target_duration_seconds": 30,
                              "source_text": "Teach direction with a spatial arrow."}).encode()
        environ = {"PATH_INFO": "/v1/animations/bundle", "REQUEST_METHOD": "POST",
                   "CONTENT_TYPE": "application/json", "CONTENT_LENGTH": str(len(payload)),
                   "HTTP_AUTHORIZATION": "Bearer fixture-backend-token", "wsgi.input": io.BytesIO(payload)}
        observed = {}

        def start_response(status, headers):
            observed.update(status=status, headers=dict(headers))

        with patch("studio.backend.client.urlopen", side_effect=transport):
            content = b"".join(app(environ, start_response))
        self.assertEqual(observed["status"], "200 OK")
        self.assertEqual(observed["headers"]["Content-Type"], "application/zip")
        self.assertEqual([b["model"] for b in sent], ["fixture-author", "fixture-author", "fixture-critic"])
        for body in sent:
            self.assertFalse(body["store"])
            self.assertNotIn("previous_response_id", body)
            self.assertTrue(body["text"]["format"]["strict"])
            self.assertIn("visual-reasoning.md", body["instructions"])
            self.assertIn("animation-workshop.md", body["instructions"])
            self.assertNotIn("fixture-only-key", json.dumps(body))
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            self.assertEqual(set(archive.namelist()), {"scene.py", "film.json", "timeline.json", "result.json", "README.md", "requirements.txt"})
            self.assertEqual(archive.read("scene.py").decode(), SOURCE)
            result = json.loads(archive.read("result.json"))
            self.assertEqual(result["status"], "source_reviewed")
            self.assertEqual(result["usage"]["total_tokens"], 450)
            self.assertFalse(result["validation"]["generated_code_executed"])
            self.assertFalse(result["validation"]["visual_quality_verified"])


if __name__ == "__main__":
    unittest.main()
