"""Focused regression checks for two discovered renderer timing failures.

No video-quality claim follows. Run from repository root with its environment.
"""
import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace

from manim import ValueTracker

spec = importlib.util.spec_from_file_location("heat_scene", Path(__file__).with_name("scene.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
scene = object.__new__(module.HeatFilm)
scene.fast = False
scene.fps = 15
scene.elapsed_frames = 150
scene.target_seconds = 10.0
scene.renderer = SimpleNamespace(time=10.0)
scene.timing_evidence = []
scene.clock = {"neighbor-exchange": {
    "start": 10.0, "duration": 8.0,
    "cues": [{"time": 13.0, "timing_basis": "kokoro_phoneme_durations"}],
}}
observed = []
def advance(label, seconds, **kwargs):
    observed.append((label, seconds))
    scene.renderer.time += seconds
scene.wait = lambda seconds, **kwargs: advance("wait", seconds)
scene.beat("neighbor-exchange", [(0.5, lambda seconds: advance("before", seconds)),
                                  (0.5, lambda seconds: advance("after", seconds))])
assert observed == [("before", 3.0), ("after", 5.0)], observed
assert scene.elapsed_frames == 270

# Real internal anchors and bounded actions leave a readable completed sum.
first_observed = observed.copy()
anchors = ["opening", "height", "opposite turns", "sum"]
scene.clock["shifted-waves"] = {"start":18.0,"duration":30.642,
    "cues":[{"phrase":p,"time":18.0+t,"timing_basis":"kokoro_phoneme_durations"}
            for p,t in zip(anchors,[.12,11.29,16.69,21.12])]}
scene.beat("shifted-waves", [(1,lambda seconds: advance("motion",seconds)) for _ in anchors],
           anchors=anchors,caps=[1.6,1.1,2.3,2.0])
assert scene.timing_evidence[-1]["completed_hold"] > 7.4, scene.timing_evidence
assert scene.elapsed_frames == round(scene.renderer.time*15)
assert abs(scene.renderer.time - (18+30.642)) < 1/15

# Builders must be constructed on invocation: this is the actual answer-beat
# pattern after the fix, with independent requested states from one tracker.
tracker = ValueTracker(0)
observed_targets = []
def finish_builder(builder, **kwargs):
    animation = builder.build()
    animation.begin()
    animation.finish()
    observed_targets.append(tracker.get_value())
scene.play = finish_builder
steps = [(0.5, lambda seconds: scene.play(tracker.animate.set_value(.125), run_time=seconds)),
         (0.5, lambda seconds: scene.play(tracker.animate.set_value(5), run_time=seconds))]
for _, action in steps:
    action(1)
assert observed_targets == [.125, 5.0], observed_targets
result = {"global_cue_conversion": first_observed, "lazy_tracker_targets": observed_targets,
          "bounded_final_hold": scene.timing_evidence[-1]["completed_hold"],
          "renderer_accounting_matches": scene.elapsed_frames == round(scene.renderer.time*15),
          "passed": True, "quality_certified": False}
Path(__file__).with_name("clock-check.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
print(json.dumps(result))
