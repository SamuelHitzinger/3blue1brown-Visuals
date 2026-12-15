# Frame

Open `index.html` in a modern browser, then click **Open video** or drop one MP4 anywhere on the page. No installation, build, internet connection, or upload is required. Reloading clears the selected file.

Controls: play/pause, volume/mute, seek slider, and fullscreen. Scroll over the timeline to seek one second per wheel event. Keyboard shortcuts outside controls: Space plays/pauses, Left/Right seek five seconds, M mutes, F toggles fullscreen. Focused sliders use standard arrow-key controls.

MP4 codec support depends on your browser. H.264 video with AAC audio is recommended. The player reports unsupported or damaged files so you can select another.

Optional local server from the repository root:

```powershell
.venv/Scripts/python.exe -m http.server 8765 --bind 127.0.0.1 --directory web-player
```

Then visit http://127.0.0.1:8765. The server only serves the app; selected videos remain browser-local object URLs.

Visual direction inspired by the immersive black video stage at https://eater.net/quaternions/video/intro. No reference media or illustrations are included.

The two matrix-multiplication comparisons are also available at http://127.0.0.1:8766/ through the restricted local server:

```powershell
.venv/Scripts/python.exe output/matrix-multiplication-sol-high/serve-player.py
```

At that address, labeled Sol/Astra **Geometry** buttons load the new 60-second silent graph-transformation films. The earlier numerical versions remain available through their labeled buttons. Sol Geometry loads by default; `?video=astra-geometry` selects Astra Geometry initially. `?video=sol` and `?video=astra` still select the earlier numerical films. The server supports byte-range seeking and exposes only player assets and the four named videos. File-open/drop playback remains available when opening the player file directly or serving it on another port.
