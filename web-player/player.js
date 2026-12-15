'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const video = $('video'), seek = $('seek'), volume = $('volume');
  const play = $('play'), mute = $('mute'), fullscreen = $('fullscreen');
  let objectUrl = null, activeSource = null, ready = false, dragDepth = 0;
  const time = value => {
    const seconds = Math.floor(Number.isFinite(value) ? Math.max(0, value) : 0);
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60;
    return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(seconds % 60).padStart(2, '0')}`;
  };
  function status(message, error = false) {
    $('status').textContent = message;
    $('status').classList.toggle('error', error);
  }
  function progress(input, fraction) {
    input.style.setProperty('--progress', `${Math.max(0, Math.min(1, fraction || 0)) * 100}%`);
  }
  function update() {
    ready = Boolean(activeSource && video.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0 && !video.error);
    [play, mute, volume, seek].forEach(control => { control.disabled = !ready; });
    seek.max = ready ? video.duration : 0;
    seek.value = ready ? video.currentTime : 0;
    seek.setAttribute('aria-valuetext', `${time(video.currentTime)} of ${time(video.duration)}`);
    progress(seek, ready ? video.currentTime / video.duration : 0);
    $('elapsed').textContent = time(video.currentTime);
    $('duration').textContent = time(video.duration);
    play.textContent = video.paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label', video.paused ? 'Play' : 'Pause');
    $('center-play').hidden = !ready || !video.paused;
    volume.value = video.muted ? 0 : video.volume;
    progress(volume, Number(volume.value));
    mute.setAttribute('aria-label', video.muted || video.volume === 0 ? 'Unmute' : 'Mute');
    mute.setAttribute('aria-pressed', String(video.muted || video.volume === 0));
  }
  function load(files) {
    if (!files.length) return;
    if (files.length !== 1) return status('Choose one MP4 at a time.', true);
    const file = files[0];
    if (!/\.mp4$/i.test(file.name) && file.type !== 'video/mp4') return status('Please choose an MP4 video.', true);
    const previous = objectUrl;
    video.pause();
    objectUrl = URL.createObjectURL(file);
    activeSource = objectUrl;
    video.src = objectUrl;
    video.load();
    if (previous) URL.revokeObjectURL(previous);
    $('filename').textContent = file.name;
    document.querySelectorAll('[data-video]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    $('empty').hidden = true;
    status('Loading video…');
    update();
  }
  async function togglePlay() {
    if (!ready) return;
    if (!video.paused) return video.pause();
    const source = activeSource;
    try { await video.play(); }
    catch (error) { if (source === activeSource && error.name !== 'AbortError') status('Playback failed. Try another browser-compatible MP4.', true); }
  }
  function loadVersion(version) {
    const versions = {
      'astra-complete': 'GPT-6 Astra · High — arithmetic, geometry and worked examples',
      'sol-geometry': 'GPT-6.1 Sol · High — geometric matrix multiplication',
      'astra-geometry': 'GPT-6 Astra · High — geometric matrix multiplication',
      'sol': 'GPT-6.1 Sol · High — numerical matrix multiplication',
      'astra': 'GPT-6 Astra · High — numerical matrix multiplication'
    };
    if (!Object.hasOwn(versions, version)) return;
    video.pause();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    activeSource = `videos/${version}.mp4`;
    video.src = activeSource;
    video.load();
    $('filename').textContent = versions[version];
    $('empty').hidden = true;
    document.querySelectorAll('[data-video]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.video === version)));
    status('Loading local video…');
    update();
  }
  document.querySelectorAll('[data-video]').forEach(button => button.addEventListener('click', () => loadVersion(button.dataset.video)));
  function jump(value) {
    if (ready) { video.currentTime = Math.max(0, Math.min(video.duration, value)); update(); }
  }
  function toggleMute() {
    if (!ready) return;
    if (video.muted || video.volume === 0) { if (video.volume === 0) video.volume = 0.5; video.muted = false; }
    else video.muted = true;
  }
  async function toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $('player').requestFullscreen();
    } catch { status('Fullscreen is unavailable in this browser window.', true); }
  }
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => $('file').click()));
  $('file').addEventListener('change', event => { load(event.target.files); event.target.value = ''; });
  play.addEventListener('click', togglePlay);
  $('center-play').addEventListener('click', togglePlay);
  video.addEventListener('click', togglePlay);
  mute.addEventListener('click', toggleMute);
  fullscreen.addEventListener('click', toggleFullscreen);
  seek.addEventListener('input', () => jump(Number(seek.value)));
  seek.addEventListener('wheel', event => {
    if (!ready || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || !event.deltaY) return;
    event.preventDefault();
    jump(video.currentTime + Math.sign(event.deltaY));
  }, { passive: false });
  volume.addEventListener('input', () => { video.volume = Number(volume.value); if (video.volume > 0) video.muted = false; });
  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'play', 'pause', 'ended', 'volumechange', 'emptied']) video.addEventListener(event, update);
  video.addEventListener('loadedmetadata', () => status('Ready to explore. Your video stays on your device.'));
  video.addEventListener('error', () => { update(); status('Cannot play this file. Try an MP4 encoded with H.264 video and AAC audio.', true); });
  fullscreen.hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange', () => fullscreen.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'));
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.target.closest('input,button,a,select,textarea,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (![' ', 'arrowleft', 'arrowright', 'm', 'f'].includes(key)) return;
    if (!ready && key !== 'f') return;
    event.preventDefault();
    if (key === ' ') { if (!event.repeat) togglePlay(); }
    else if (key === 'arrowleft') jump(video.currentTime - 5);
    else if (key === 'arrowright') jump(video.currentTime + 5);
    else if (key === 'm' && !event.repeat) toggleMute();
    else if (key === 'f' && !event.repeat) toggleFullscreen();
  });
  const isFileDrag = event => Array.from(event.dataTransfer?.types || []).includes('Files');
  document.addEventListener('dragenter', event => { if (isFileDrag(event)) { event.preventDefault(); dragDepth++; $('drop-hint').hidden = false; } });
  document.addEventListener('dragover', event => { if (isFileDrag(event)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } });
  document.addEventListener('dragleave', event => { if (isFileDrag(event) && --dragDepth <= 0) { dragDepth = 0; $('drop-hint').hidden = true; } });
  document.addEventListener('drop', event => {
    if (!isFileDrag(event)) return;
    event.preventDefault(); dragDepth = 0; $('drop-hint').hidden = true; load(event.dataTransfer.files);
  });
  window.addEventListener('pagehide', event => { if (!event.persisted && objectUrl) URL.revokeObjectURL(objectUrl); });
  update();
  if (location.hostname === '127.0.0.1' && location.port === '8766') {
    const initial = new URLSearchParams(location.search).get('video');
    loadVersion(['astra-complete', 'sol-geometry', 'astra-geometry', 'sol', 'astra'].includes(initial) ? initial : 'astra-complete');
  } else {
    document.querySelector('.video-library').hidden = true;
  }
})();
