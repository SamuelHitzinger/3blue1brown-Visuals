"""Create a local review player next to film.mp4 and timeline.json."""
import argparse
import html
import json
from pathlib import Path


def create(output):
    output = Path(output).resolve()
    timeline = json.loads((output / "timeline.json").read_text(encoding="utf-8"))
    beats = timeline["beats"]
    buttons = "\n".join(
        f'<button data-time="{float(b["start"]):.3f}"><span>{float(b["start"]):.1f}s</span> '
        f'{html.escape(b["id"].replace("_", " "))}</button>' for b in beats)
    text = "\n".join(
        f'<section data-start="{float(b["start"]):.3f}" data-end="{float(b["end"]):.3f}">'
        f'<h3>{html.escape(b["id"].replace("_", " "))}</h3><p>{html.escape(b["narration"])}</p>'
        f'<p class="visual">{html.escape(b.get("visual", ""))}</p></section>' for b in beats)
    title = html.escape(timeline.get("title", "Film review"))
    status = html.escape(timeline.get("voice_review", "pending"))
    report_path = output / "render-report.json"
    report = json.loads(report_path.read_text(encoding="utf-8")) if report_path.exists() else {}
    silent = timeline.get("visual_iteration_only") or report.get("silent_visual_iteration")
    review_status = ("Silent visual draft · narration deferred" if silent
                     else f"Review draft · voice review: {status}")
    review_instruction = ("inspect motion, mathematical referents, layout and timing against the transcript."
                          if silent else
                          "inspect motion, spoken referents, prerequisite gaps and legibility.")
    # A retimed visual draft can coexist with an old speech-aligned SRT. Keep
    # the current timeline transcript visible, but never attach stale subtitles.
    caption_track = '' if silent else '<track kind="captions" src="captions.vtt" srclang="en" label="English">'
    body = f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>{title} — review</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#10141e;color:#e8edf5;font:16px/1.5 system-ui}}
header{{padding:20px 28px;border-bottom:1px solid #334055}}h1{{font-size:23px;margin:0}}
.status{{color:#aab7cc;font-size:13px}}main{{display:grid;grid-template-columns:minmax(0,3fr) minmax(270px,1fr);gap:22px;padding:24px}}
video{{width:100%;background:black}}nav{{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}}
button{{background:#202a3a;color:#e8edf5;border:1px solid #39475e;border-radius:6px;padding:7px 10px;cursor:pointer;text-align:left}}
button:hover{{border-color:#f4ca64}}button span{{color:#f4ca64;font-size:12px}}aside{{max-height:82vh;overflow:auto}}
section{{padding:12px 16px;margin-bottom:10px;border-left:3px solid transparent;background:#171e2b}}
section.active{{border-color:#f4ca64}}h3{{margin:0 0 6px;font-size:15px}}p{{margin:0 0 9px}}.visual{{font-size:13px;color:#9eacc2}}
@media(max-width:900px){{main{{grid-template-columns:1fr}}aside{{max-height:none}}}}
</style><header><h1>{title}</h1><div class="status">{review_status} · no reference-similarity certification</div></header>
<main><div><video id="film" controls preload="metadata" src="film.mp4">{caption_track}</video>
<div class="status">Time <span id="clock">0.00</span>s · {review_instruction}</div><nav>{buttons}</nav></div><aside>{text}</aside></main>
<script>const v=document.querySelector('video');document.querySelectorAll('button').forEach(b=>b.onclick=()=>{{v.currentTime=+b.dataset.time;}});
v.ontimeupdate=()=>{{document.querySelector('#clock').textContent=v.currentTime.toFixed(2);document.querySelectorAll('section').forEach(s=>s.classList.toggle('active',v.currentTime>=+s.dataset.start&&v.currentTime<+s.dataset.end));}};</script></html>'''
    (output / "review.html").write_text(body, encoding="utf-8")
    srt = output / "captions.srt"
    if srt.exists() and not silent:
        import re
        captions = re.sub(r"(\d{2}:\d{2}:\d{2}),(\d{3})", r"\1.\2", srt.read_text(encoding="utf-8"))
        (output / "captions.vtt").write_text("WEBVTT\n\n" + captions, encoding="utf-8")
    print(output / "review.html")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output")
    create(parser.parse_args().output)
