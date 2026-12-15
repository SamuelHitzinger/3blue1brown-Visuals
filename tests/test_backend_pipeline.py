"""Offline tests for the API-only code generation boundary."""
import copy
import io
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from studio.backend.pipeline import BackendError, generate
from studio.backend.client import ResponsesClient


def plan():
    return {
        "film": {"title": "Vectors", "audience": "Beginners", "assumed": [],
                 "sources": [{"id": "user", "coverage": ["vector"]}],
                 "concepts": [{"id": "vector", "requires": []}],
                 "beats": [{"id": "vector", "narration": "A vector has direction.",
                            "visual": "Grow an arrow in genuine 3D coordinates.",
                            "objects": ["arrow"], "teaches": ["vector"], "requires": [],
                            "dimension": "3d", "delivery": "Clear", "pause_after": 0,
                            "duration_seconds": 30,
                            "cues": [{"action": "Grow arrow", "phrase": "direction", "fraction": .5}]}]},
        "explanation_audit": {"coverage": ["vector"], "prerequisites": [],
                              "scope_limits": [], "pacing_rationale": "One inference"}}


GOOD = {"animation_code": "from manim import *\nclass VectorScene(ThreeDScene):\n    def construct(self):\n        self.wait(30)\n",
        "scene_class": "VectorScene", "renderer": "opengl"}
PASS = {"verdict": "pass", "issues": [], "strengths": ["Explicit geometry"]}
FAIL = {"verdict": "revise", "issues": [{"severity": "major", "location": "construct", "problem": "No visual evidence", "fix": "Show arrow"}], "strengths": []}


class FakeClient:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.call_records = []

    def complete(self, stage, instructions, payload, schema):
        self.call_records.append({"stage": stage, "usage": {"input_tokens": 1, "output_tokens": 2}})
        return copy.deepcopy(next(self.responses))


class PipelineTests(unittest.TestCase):
    def test_request_bounds(self):
        for request in ({}, {"topic": "x", "max_revisions": 4}, {"topic": "x", "target_duration_seconds": True},
                        {"topic": "x", "source_file_ids": ["https://bad"]}, {"topic": "x", "execute": True}):
            with self.subTest(request=request), self.assertRaises(BackendError):
                generate(request, FakeClient([]))

    def test_returns_authored_global_clock_and_no_render_claim(self):
        result = generate({"topic": "vectors", "target_duration_seconds": 30}, FakeClient([plan(), GOOD, PASS]))
        self.assertEqual(result["status"], "source_reviewed")
        self.assertEqual(result["timeline"][0]["cues"][0]["time"], 15)
        self.assertFalse(result["validation"]["rendered"])
        self.assertEqual(result["usage"]["input_tokens"], 3)

    def test_invalid_prerequisite_stops_writer(self):
        bad = plan()
        bad["film"]["concepts"][0]["requires"] = ["missing"]
        fake = FakeClient([bad])
        result = generate({"topic": "vectors", "max_revisions": 0}, fake)
        self.assertEqual(result["status"], "needs_revision")
        self.assertFalse(result["validation"]["film_contract_valid"])
        self.assertEqual(result["animation_code"], "")
        self.assertEqual(result["timeline"], [])
        self.assertTrue(result["plan_attempts"][0]["errors"])
        self.assertEqual(len(fake.call_records), 1)

    def test_plan_exhaustion_preserves_attempts_and_budget(self):
        bad = plan()
        bad["film"]["concepts"][0]["requires"] = ["missing"]
        fake = FakeClient([bad, bad, bad])
        result = generate({"topic": "vectors", "max_revisions": 2}, fake)
        self.assertEqual(result["status"], "needs_revision")
        self.assertEqual(len(result["plan_attempts"]), 3)
        self.assertEqual(result["usage"]["input_tokens"], 3)
        self.assertEqual([c["stage"] for c in fake.call_records], ["planner"] * 3)
        self.assertEqual(result["drafts"], [])

    def test_invalid_revised_plan_preserves_draft_but_returns_no_stale_code(self):
        bad = plan()
        bad["film"]["concepts"][0]["requires"] = ["missing"]
        fake = FakeClient([plan(), GOOD, FAIL, bad])
        result = generate({"topic": "vectors"}, fake)
        self.assertEqual(result["status"], "needs_revision")
        self.assertEqual(result["animation_code"], "")
        self.assertEqual(result["scene_class"], "")
        self.assertEqual(result["timeline"], [])
        self.assertFalse(result["validation"]["film_contract_valid"])
        self.assertFalse(result["validation"]["python_compiled"])
        self.assertEqual(result["drafts"][0]["animation_code"], GOOD["animation_code"])
        self.assertEqual(result["reviews"], [FAIL])
        self.assertEqual(len(result["plan_attempts"]), 2)
        self.assertEqual(len(fake.call_records), 4)

    def test_revision_and_exhaustion(self):
        for final_review, status in ((PASS, "source_reviewed"), (FAIL, "needs_revision")):
            fake = FakeClient([plan(), GOOD, FAIL, plan(), GOOD, final_review])
            result = generate({"topic": "vectors"}, fake)
            self.assertEqual(result["status"], status)
            self.assertEqual(len(result["drafts"]), 2)
            self.assertEqual(len(result["reviews"]), 2)

    def test_critic_revision_can_repair_plan_and_timeline(self):
        revised = plan()
        revised["film"]["beats"][0]["duration_seconds"] = 45
        revised["film"]["beats"][0]["narration"] = "First locate the origin. A vector has direction."
        revised["film"]["assumed"] = ["origin"]
        revised["explanation_audit"]["prerequisites"] = ["origin"]
        fake = FakeClient([plan(), GOOD, FAIL, revised, GOOD, PASS])
        result = generate({"topic": "vectors"}, fake)
        self.assertEqual(result["film"], revised["film"])
        self.assertEqual(result["timeline"][0]["end"], 45)
        self.assertEqual(result["drafts"][0]["timeline"][0]["end"], 30)
        self.assertEqual(result["drafts"][1]["plan"], revised)
        self.assertEqual([c["stage"] for c in fake.call_records], ["planner", "writer", "critic", "planner", "writer", "critic"])

    def test_planner_repairs_with_prior_validation_feedback(self):
        bad = plan()
        bad["film"]["concepts"][0]["requires"] = ["missing"]
        fake = FakeClient([bad, plan(), GOOD, PASS])
        result = generate({"topic": "vectors"}, fake)
        self.assertEqual(len(result["plan_attempts"]), 2)
        self.assertTrue(result["plan_attempts"][0]["errors"])
        self.assertFalse(result["plan_attempts"][1]["errors"])

    def test_contradictory_review_is_not_accepted(self):
        result = generate({"topic": "vectors", "max_revisions": 0}, FakeClient([plan(), GOOD, dict(FAIL, verdict="pass")]))
        self.assertEqual(result["status"], "needs_revision")

    def test_static_check_never_executes_source(self):
        draft = dict(GOOD, animation_code="raise RuntimeError('must never execute')\n" + GOOD["animation_code"])
        result = generate({"topic": "vectors", "max_revisions": 0}, FakeClient([plan(), draft, PASS]))
        self.assertFalse(result["validation"]["generated_code_executed"])

    def test_syntax_and_scene_class_fail_even_if_critic_passes(self):
        for code in ("```python\nbad\n```", "class Wrong: pass", "class VectorScene(Scene):\n bad(",
                     "from manim import *\nclass VectorScene(Scene): pass",
                     "from manim import *\nclass VectorScene(Scene):\n def construct(self): ..."):
            result = generate({"topic": "vectors", "max_revisions": 0}, FakeClient([plan(), dict(GOOD, animation_code=code), PASS]))
            self.assertEqual(result["status"], "needs_revision")
            self.assertTrue(result["validation"]["errors"])


class ClientTests(unittest.TestCase):
    def client(self):
        return ResponsesClient(api_key="secret-test-key", model="test-model")

    def call(self, body):
        response = io.BytesIO(json.dumps(body).encode())
        with patch("studio.backend.client.urlopen", return_value=response):
            return self.client().complete("writer", "instructions", {}, {"type": "object"})

    def test_completed_json(self):
        self.assertEqual(self.call({"status": "completed", "output": [{"type": "message", "content": [{"type": "output_text", "text": "{\"ok\":true}"}]}]}), {"ok": True})

    def test_request_uses_stateless_strict_schema_and_attached_files(self):
        body = {"status": "completed", "usage": {"input_tokens": 10, "output_tokens": 2},
                "output": [{"type": "message", "content": [{"type": "output_text", "text": "{}"}]}]}
        client = ResponsesClient(api_key="secret-test-key", model="writer-model", review_model="critic-model")
        with patch("studio.backend.client.urlopen", return_value=io.BytesIO(json.dumps(body).encode())) as mocked:
            client.complete("critic", "review independently", {"request": {"source_file_ids": ["file-abc"]}}, {"type": "object"})
        sent = json.loads(mocked.call_args.args[0].data)
        self.assertEqual(sent["model"], "critic-model")
        self.assertFalse(sent["store"])
        self.assertTrue(sent["text"]["format"]["strict"])
        self.assertNotIn("previous_response_id", sent)
        self.assertEqual(sent["input"][0]["content"][1], {"type": "input_file", "file_id": "file-abc"})
        self.assertNotIn("secret-test-key", json.dumps(client.call_records))
        self.assertEqual(client.call_records[0]["usage"]["input_tokens"], 10)

    def test_refusal_incomplete_malformed(self):
        for body in ({"status": "incomplete", "output": []},
                     {"status": "completed", "output": [{"type": "message", "content": [{"type": "refusal", "refusal": "secret-test-key"}]}]},
                     {"status": "completed", "output": [{"type": "message", "content": [{"type": "output_text", "text": "not json"}]}]}):
            with self.subTest(body=body), self.assertRaises(BackendError) as cm:
                self.call(body)
            self.assertNotIn("secret-test-key", str(cm.exception))

    def test_http_error_redacts_body_and_no_retry(self):
        error = HTTPError("https://api.openai.com", 401, "secret-test-key", {}, io.BytesIO(b"secret-test-key"))
        with patch("studio.backend.client.urlopen", side_effect=error) as mocked:
            with self.assertRaises(BackendError) as cm:
                self.client().complete("writer", "x", {}, {})
            self.assertNotIn("secret-test-key", str(cm.exception))
            self.assertEqual(mocked.call_count, 1)


if __name__ == "__main__":
    unittest.main()
