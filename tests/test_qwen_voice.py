import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import wave

from studio import qwen_voice as q


class QwenVoiceTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.python = self.root / "python.exe"
        self.python.write_bytes(b"isolated-python")
        self.runtime = self.root / "runtime"
        self.model = self.runtime / "models/customvoice"
        self.model.mkdir(parents=True)
        (self.model / "config.json").write_text("{}")
        (self.model / "model.safetensors").write_bytes(b"weights-one")
        self.pin()
        self.versions = {"python": "3.12", "versions": {"qwen-tts": "0.1.1"}}
        self.input = {"qwen_python": str(self.python), "qwen_runtime": str(self.runtime)}

    def pin(self, revision="revision-one"):
        files = [{"path": str(p.relative_to(self.model)), "sha256": q.file_hash(p)}
                 for p in sorted(self.model.rglob("*")) if p.is_file()]
        (self.runtime / "model-provenance.json").write_text(json.dumps({"models": [{
            "repository": "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", "revision": revision, "files": files}]}))

    def resolve(self, **extra):
        with patch.dict("os.environ", {}, clear=True), patch.object(q, "_run_worker", return_value=self.versions):
            return q.resolve_qwen_settings(dict(self.input, **extra))[0]

    def audio(self, path):
        with wave.open(str(path), "wb") as wav:
            wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(24000)
            wav.writeframes(b"\x01\x00" * 24000)

    def worker(self, python, request, folder, timeout=1800):
        path = Path(folder) / "generated.wav"
        self.audio(path)
        return {"runtime_identity": self.versions, "text": request["text"], "inference_offline": True,
                "records": [{"file": str(path), "sha256": q.file_hash(path), "duration": 1,
                             "termination": [{"ended_with_eos": True}]}]}

    def test_resolution_defaults_and_explicit_numeric_strings(self):
        settings = self.resolve(seed="7", max_new_tokens="2048", voice="aiden")
        self.assertEqual((settings["voice"], settings["seed"], settings["max_new_tokens"]), ("Aiden", 7, 2048))
        self.assertEqual(settings["runtime_identity"], self.versions)
        self.assertTrue(settings["implementation"])

    def test_environment_paths_supported(self):
        with patch.dict("os.environ", {"QWEN_PYTHON": str(self.python), "QWEN_RUNTIME": str(self.runtime)}, clear=True), patch.object(q, "_run_worker", return_value=self.versions):
            resolved, _ = q.resolve_qwen_settings({})
        self.assertEqual(resolved["qwen_python"], str(self.python))

    def test_missing_runtime_fails_without_worker(self):
        with patch.dict("os.environ", {}, clear=True), patch.object(q, "_run_worker") as worker:
            with self.assertRaisesRegex(ValueError, "qwen_python"):
                q.resolve_qwen_settings({})
            worker.assert_not_called()

    def test_invalid_settings(self):
        for extra in ({"voice": "cloned"}, {"attention": "flash"}, {"seed": "1.2"}, {"max_new_tokens": "1"}):
            with self.subTest(extra=extra), self.assertRaises(ValueError):
                self.resolve(**extra)

    def test_model_changes_require_repinning_and_change_cache_identity(self):
        first = self.resolve()
        (self.model / "model.safetensors").write_bytes(b"weights-two")
        with self.assertRaisesRegex(ValueError, "differs"):
            self.resolve()
        self.pin("revision-two")
        second = self.resolve()
        self.assertNotEqual(first["model_identity"], second["model_identity"])

    def test_runtime_and_settings_change_cache_identity(self):
        first = self.resolve()
        self.assertNotEqual(first, self.resolve(instructions="More brisk."))
        self.versions = {"python": "3.12", "versions": {"qwen-tts": "new"}}
        self.assertNotEqual(first["runtime_identity"], self.resolve()["runtime_identity"])

    def test_nested_speech_tokenizer_weights_are_checked_and_change_identity(self):
        tokenizer = self.model / "speech_tokenizer"
        tokenizer.mkdir()
        weight = tokenizer / "model.safetensors"
        weight.write_bytes(b"tokenizer-one")
        self.pin()
        first = self.resolve()
        self.assertIn(str(weight.relative_to(self.model)), {f["path"] for f in first["model_identity"]["files"]})
        weight.write_bytes(b"tokenizer-two")
        with self.assertRaisesRegex(ValueError, "differs"):
            self.resolve()
        self.pin()
        second = self.resolve()
        self.assertNotEqual(first["model_identity"], second["model_identity"])

    def test_untracked_model_file_rejected(self):
        (self.model / "generation_config.json").write_text("{}")
        with self.assertRaisesRegex(ValueError, "inventory"):
            self.resolve()

    def test_success_is_real_pcm_with_provenance(self):
        settings = self.resolve()
        output = self.root / "speech.mp3"
        with patch.object(q, "_run_worker", side_effect=self.worker):
            q.synthesize_qwen("Hello", output, settings)
        self.assertEqual(q._validate_pcm(output), 1)
        provenance = json.loads(output.with_suffix(".qwen.json").read_text())
        self.assertEqual(provenance["audio_sha256"], q.file_hash(output))
        self.assertFalse(provenance["spoken_text_completeness_verified"])
        self.assertFalse(output.with_suffix(".words.json").exists())

    def test_process_failure_preserves_existing_output_and_sidecar(self):
        output = self.root / "speech.wav"
        output.write_bytes(b"previous")
        sidecar = output.with_suffix(".qwen.json")
        sidecar.write_text("previous provenance")
        with patch.object(q, "_run_worker", side_effect=RuntimeError("worker failed")):
            with self.assertRaisesRegex(RuntimeError, "worker failed"):
                q.synthesize_qwen("Hello", output, self.resolve())
        self.assertEqual(output.read_bytes(), b"previous")
        self.assertEqual(sidecar.read_text(), "previous provenance")

    def test_invalid_hash_eos_and_runtime_do_not_publish(self):
        settings = self.resolve()
        for fault in ("hash", "eos", "runtime", "wave"):
            output = self.root / (fault + ".wav")
            def worker(*args):
                value = self.worker(*args)
                if fault == "hash": value["records"][0]["sha256"] = "wrong"
                if fault == "eos": value["records"][0]["termination"] = []
                if fault == "runtime": value["runtime_identity"] = {}
                if fault == "wave": Path(value["records"][0]["file"]).write_bytes(b"not wave")
                return value
            with self.subTest(fault=fault), patch.object(q, "_run_worker", side_effect=worker), self.assertRaises(ValueError):
                q.synthesize_qwen("Hello", output, settings)
            self.assertFalse(output.exists())
            self.assertFalse(output.with_suffix(".qwen.json").exists())

    def test_subprocess_is_shell_free_offline_and_nonzero_is_failure(self):
        with patch.object(q.subprocess, "run", return_value=SimpleNamespace(returncode=2, stderr="failure", stdout="")) as run:
            with self.assertRaisesRegex(RuntimeError, "failure"):
                q._run_worker(self.python, {"operation": "probe"}, self.root)
        args, kwargs = run.call_args
        self.assertIsInstance(args[0], list)
        self.assertFalse(kwargs["shell"])
        self.assertEqual(kwargs["env"]["HF_HUB_OFFLINE"], "1")

    def test_missing_response_and_timeout_fail(self):
        with patch.object(q.subprocess, "run", return_value=SimpleNamespace(returncode=0, stderr="", stdout="")):
            with self.assertRaisesRegex(RuntimeError, "without a response"):
                q._run_worker(self.python, {"operation": "probe"}, self.root)
        with patch.object(q.subprocess, "run", side_effect=subprocess.TimeoutExpired("worker", 1)):
            with self.assertRaisesRegex(RuntimeError, "could not complete"):
                q._run_worker(self.python, {"operation": "probe"}, self.root)

    def test_text_limit_fails_before_inference(self):
        for text in ("", "word " * 351):
            with self.assertRaises(ValueError):
                q.synthesize_qwen(text, self.root / "out.wav", {})

    def test_optional_alignment_preserves_repair_evidence(self):
        settings = self.resolve()
        settings.update(qwen_aligner_python=str(self.python), qwen_aligner_runtime=str(self.runtime),
                        aligner_model=str(self.model), aligner_identity={"revision": "align"},
                        aligner_runtime_identity=self.versions)
        original_identity = q._model_identity
        def model_identity(runtime, model, package):
            return {"revision": "align"} if package == "qwen-asr" else original_identity(runtime, model, package)
        def worker(python, request, folder, timeout=1800):
            if request["operation"] == "synthesize":
                return self.worker(python, request, folder, timeout)
            target = Path(folder) / "alignment.json"
            target.write_text(json.dumps({"text": "Hello", "audio_sha256": q.file_hash(request["audio"]),
                "words": [{"text": "Hello", "start": .08, "end": .8, "raw_start": 0,
                           "repaired": True, "usable_for_cue": False}],
                "validation": {k: True for k in ["token_coverage", "finite", "in_audio_bounds", "monotonic"]}}))
            return {"alignment": str(target), "runtime_identity": self.versions}
        output = self.root / "aligned.wav"
        with patch.object(q, "_model_identity", side_effect=model_identity), patch.object(q, "_run_worker", side_effect=worker):
            q.synthesize_qwen("Hello", output, settings)
        word = json.loads(output.with_suffix(".words.json").read_text())[0]
        self.assertTrue(word["repaired"])
        self.assertFalse(word["usable_for_cue"])
        self.assertEqual(word["raw_start"], 0)


if __name__ == "__main__":
    unittest.main()
