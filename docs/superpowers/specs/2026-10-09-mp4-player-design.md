# Lightweight animation video player

## Intent and approved direction

Build a standalone browser UI for opening and watching local MP4 animation videos. The user approved the proposed standalone HTML/CSS/JavaScript design on 2026-10-09. The visual reference is https://eater.net/quaternions/video/intro: a nearly full-window black stage with restrained charcoal playback controls. Reproduce that viewing emphasis, without copying its illustrations, branding, or mathematical interactions.

Success means a user can open the page, select or drop an MP4, watch it, adjust volume, and seek by dragging or scrolling without installing dependencies or sending the video to a server.

## Files and architecture

Create `web-player/index.html`, `web-player/styles.css`, `web-player/player.js`, and `web-player/README.md`. Use a native HTML video element with a small custom control layer. Use a classic deferred script so the page works when opened directly from disk as well as through a static server. No framework, package installation, build step, backend, or network request is needed.

The HTML owns semantic controls and status messages; CSS owns layout and focus states; JavaScript owns video selection, media events, and user input. Keep the existing generated transcript review player unchanged. This deliverable is a local application; hosting is outside this design.

## Layout and visual treatment

A black video stage occupies the available viewport and preserves the video's aspect ratio with `object-fit: contain`. A compact header shows the application name, the current filename, and an Open video button. The initial empty state offers a prominent Open MP4 button and a drag-and-drop hint.

A charcoal control strip sits below the stage with a seek slider, elapsed and total time, play/pause, mute, volume, and fullscreen. Use off-white text, subdued secondary labels, and a restrained cyan accent for progress and keyboard focus. Controls remain visible for discoverability. The layout wraps controls on narrow screens without horizontal overflow; vertical page scrolling remains available when needed.

## Video loading and lifecycle

Both file selection and drag-and-drop call the same loader. Accept one local file with an `.mp4` extension or `video/mp4` MIME type, including files whose MIME type is empty but whose extension is valid. Reject an invalid selection with a readable inline message; retain the current video. For a multi-file drop, ask for one MP4 instead of silently choosing a file.

Use an object URL as the video source. Pause before replacing the source and revoke the previous object URL once detached. Release the remaining URL on page teardown. Display filenames using text content. Videos are not uploaded, copied, or persisted. Reloading the page clears the selection.

After metadata loads, show the duration and enable playback and seeking. Do not autoplay. MP4 is a container: if its codecs cannot be decoded or the file is corrupt, show an actionable message suggesting a browser-compatible H.264/AAC MP4 and allow another selection. Do not treat a valid extension as proof of playable content.

## Playback and seeking

- Play/pause reflects actual media events, including playback ending. Playback failures produce an inline error.
- The seek slider maps to seconds, updates during playback, and clamps input to the finite duration. Disable it before metadata is ready.
- Mouse-wheel movement over the seek slider seeks backward or forward by one second per wheel event. Prevent normal scrolling only over this enabled slider; elsewhere the page scrolls normally. Ignore modified wheel gestures to preserve browser zoom.
- A mute toggle and volume slider control the native media element. Setting positive volume unmutes. Labels and values reflect native volume and mute events.
- Fullscreen applies to the player container so controls remain available. Handle rejected fullscreen requests and hide or disable the control when the API is unavailable.
- Time labels support videos longer than an hour. Replacing a video resets its progress while retaining volume preference for the current page session.

## Accessibility and keyboard behavior

Use native buttons and range inputs with accessible labels, visible focus indicators, and readable contrast. Loading and error messages use a live region. Slider keyboard behavior stays native. Outside form controls, Space toggles playback, Left/Right seek five seconds, M toggles mute, and F toggles fullscreen. Do not intercept typing, modified shortcuts, or button activation. Disable media-dependent controls before a usable video is loaded. Include a short visible shortcut hint.

## Verification and acceptance

Validate HTML references and JavaScript syntax, then exercise the app in a browser with a known local MP4. Verify selection, rendered video, advancing time, pause, seek slider, wheel seeking, volume, mute, replacement, ended playback, and fullscreen where supported. Verify invalid input and decode failures recover through the file picker. Check keyboard focus, empty-state behavior, and narrow-screen layout. Confirm there are no unexpected network requests or uncaught application errors.

Record any browser or tool limitation explicitly rather than claiming an unobserved interaction passed. No animation content generation, accounts, remote URL import, playlists, transcript editor, or persistent video library is part of this scope.
