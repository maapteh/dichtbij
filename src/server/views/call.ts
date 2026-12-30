import type { SupportedLanguage } from '../../config.js';
import type { ActiveCallRecord } from '../../db/database.js';
import type { CallCaptionLanguage } from '../../display/viewModel.js';
import { getCallTranslations } from '../../i18n/index.js';
import { TINYASR_VERSION } from '../routes/call.js';
import { escapeHtml } from './admin/sections.js';

/**
 * Built-in private 1-to-1 WebRTC caller page (/call/:id).
 * Zero third-party video servers, zero logins, end-to-end encrypted DTLS-SRTP media,
 * signaling solely through this Dichtbij server.
 */
export function renderCallPage(
  call: ActiveCallRecord,
  recipientName: string,
  language: SupportedLanguage,
  captionLanguage: CallCaptionLanguage = 'off',
): string {
  const c = getCallTranslations(language);
  const title = c.pageTitle(recipientName);
  const waitingText = c.waiting(recipientName);
  const connectedText = c.connected(recipientName);
  const noAnswerText = c.noAnswer(recipientName);
  const endedText = c.ended;
  const muteLabel = c.mute;
  const unmuteLabel = c.unmute;
  const camOffLabel = c.camOff;
  const camOnLabel = c.camOn;
  const captionsOnLabel = c.captionsOn;
  const captionsOffLabel = c.captionsOff;
  const captionsLoadingLabel = c.captionsLoading;
  const captionsError = c.captionsError;
  const captionsUnsupported = c.captionsUnsupported;
  const hangupLabel = c.hangup;
  const closeWindowLabel = c.closeWindow;
  const permError = c.permissionError;
  const captionsAllowed = captionLanguage !== 'off';
  const asrLang = captionLanguage === 'en' ? 'en' : 'nl';
  const asrModelFile = captionLanguage === 'en' ? 'en-ru-uk.tzf.gz' : 'nl-sv-no-da-is-af.tzf.gz';

  return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="robots" content="noindex, nofollow, noarchive" />
  <meta name="theme-color" content="#000000" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      background: #000000;
      color: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      overflow: hidden;
    }
    .stage {
      position: relative;
      width: 100%;
      height: 100vh;
      height: 100dvh;
      display: flex;
      flex-direction: column;
      background: #0a0f14;
    }
    .remote-wrap {
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    #remote-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      background: #0a0f14;
    }
    #local-video {
      position: absolute;
      right: 16px;
      bottom: 16px;
      width: 130px;
      aspect-ratio: 3 / 4;
      object-fit: cover;
      border-radius: 14px;
      border: 2px solid rgba(255, 255, 255, 0.35);
      background: #111827;
      transform: scaleX(-1);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    }
    .status-pill {
      position: absolute;
      top: calc(16px + env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.16);
      padding: 10px 18px;
      border-radius: 999px;
      font-size: 0.95rem;
      font-weight: 700;
      max-width: 90%;
      text-align: center;
    }
    .controls {
      padding: 14px 16px calc(16px + env(safe-area-inset-bottom));
      background: #0d131a;
      border-top: 1px solid #1f2937;
      display: flex;
      justify-content: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 50px;
      padding: 10px 20px;
      border-radius: 999px;
      border: 1.5px solid #334155;
      background: #1e293b;
      color: #ffffff;
      font: inherit;
      font-size: 0.95rem;
      font-weight: 700;
      cursor: pointer;
    }
    button.is-active {
      background: #005b82;
      border-color: #38bdf8;
    }
    button.hangup {
      background: #b91c1c;
      border-color: #b91c1c;
      padding: 10px 28px;
    }
    .caption-preview {
      position: absolute;
      left: 50%;
      bottom: 18px;
      transform: translateX(-50%);
      max-width: min(76%, 640px);
      padding: 10px 18px;
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.84);
      border: 1px solid rgba(255, 255, 255, 0.22);
      color: #ffffff;
      font-size: 1.05rem;
      font-weight: 700;
      text-align: center;
      pointer-events: none;
      display: none;
    }
    .caption-preview.visible {
      display: block;
    }
  </style>
</head>
<body>
  <div class="stage">
    <div class="remote-wrap">
      <video id="remote-video" autoplay playsinline></video>
      <video id="local-video" autoplay playsinline muted></video>
      <div id="status" class="status-pill">${escapeHtml(waitingText)}</div>
      ${captionsAllowed ? '<div id="caption-preview" class="caption-preview" aria-live="polite"></div>' : ''}
    </div>
    <div class="controls">
      <button type="button" id="btn-mute">
        <svg id="icon-mute" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
        <span id="label-mute">${escapeHtml(muteLabel)}</span>
      </button>
      <button type="button" id="btn-cam">
        <svg id="icon-cam" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
        <span id="label-cam">${escapeHtml(camOffLabel)}</span>
      </button>
      ${
        captionsAllowed
          ? `<button type="button" id="btn-captions" aria-pressed="false">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M9.5 10.5a2 2 0 1 0 0 3"/><path d="M16.5 10.5a2 2 0 1 0 0 3"/></svg>
        <span id="label-captions">${escapeHtml(captionsOnLabel)}</span>
      </button>`
          : ''
      }
      <button type="button" id="btn-hangup" class="hangup">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
        <span>${escapeHtml(hangupLabel)}</span>
      </button>
    </div>
  </div>

  <script>
    const CALL_ID = ${JSON.stringify(call.id)};
    const ASR_LANG = ${JSON.stringify(asrLang)};
    const ASR_MODEL_FILE = ${JSON.stringify(asrModelFile)};
    const ASR_CACHE_NAME = ${JSON.stringify(`dichtbij-tinyasr-${TINYASR_VERSION}`)};
    const TEXT = ${JSON.stringify({
      waitingText,
      connectedText,
      noAnswerText,
      endedText,
      muteLabel,
      unmuteLabel,
      camOffLabel,
      camOnLabel,
      captionsOnLabel,
      captionsOffLabel,
      captionsLoadingLabel,
      captionsError,
      captionsUnsupported,
      closeWindowLabel,
      permError,
    })};

    const statusEl = document.getElementById('status');
    const remoteVideo = document.getElementById('remote-video');
    const localVideo = document.getElementById('local-video');
    const captionPreviewEl = document.getElementById('caption-preview');
    let pc = null;
    let captionChannel = null;
    let captionsEnabled = false;
    let isConnected = false;
    let localStream = null;
    let es = null;
    let ended = false;
    const pendingIce = [];

    // 100% on-device TinyASR WebAssembly state (no audio ever leaves this device)
    let asrWorker = null;
    let asrReady = false;
    let asrModelLoaded = false;
    let asrInitPromise = null;
    let asrAudioCtx = null;
    let asrAudioSrc = null;
    let asrAudioNode = null;
    let asrWorkerBusy = false;
    let asrPendingChunks = [];
    let asrPendingSamples = 0;

    const ASR_HELPER_SRC = [
      'onmessage = (ev) => {',
      '  const w = ev.data;',
      '  const e = new WebAssembly.Instance(w.mod, {',
      '    env: {',
      '      memory: w.memory,',
      '      now: () => performance.now() / 1000,',
      '      parallel_for: () => { throw new Error("nested parallel step"); },',
      '    },',
      '  }).exports;',
      '  e.__stack_pointer.value = w.top;',
      '  e.__wasm_init_tls(w.tls);',
      '  postMessage("up");',
      '  const ctl = w.ctl, runTask = e.tinyasr_web_task;',
      '  let seen = 0;',
      '  for (;;) {',
      '    for (let k = 0; Atomics.load(ctl, 0) === seen; k++) if (k > w.spin) Atomics.wait(ctl, 0, seen);',
      '    seen = Atomics.load(ctl, 0);',
      '    const n = ctl[1], task = ctl[4], ctx = ctl[5];',
      '    for (;;) { const i = Atomics.add(ctl, 2, 1); if (i >= n) break; runTask(task, ctx, i); }',
      '    Atomics.add(ctl, 3, 1); Atomics.notify(ctl, 3);',
      '  }',
      '};',
    ].join('\\n');

    const ASR_WORKER_SRC = [
      'let MEM, H = 0, ctl, runTask, x = null, vad = null, M = 0, S = 0;',
      'const models = {};',
      'const SPIN = 2000;',
      'const mem = () => new Uint8Array(MEM.buffer);',
      'function str(p) {',
      '  if (!p) return "";',
      '  const m = mem();',
      '  let e = p;',
      '  while (m[e]) e++;',
      '  return new TextDecoder().decode(m.slice(p, e));',
      '}',
      'function parallel_for(n, task, ctx) {',
      '  ctl[1] = n; ctl[4] = task; ctl[5] = ctx; Atomics.store(ctl, 2, 0); Atomics.store(ctl, 3, 0);',
      '  Atomics.add(ctl, 0, 1); Atomics.notify(ctl, 0);',
      '  for (;;) { const i = Atomics.add(ctl, 2, 1); if (i >= n) break; runTask(task, ctx, i); }',
      '  for (let k = 0, done; (done = Atomics.load(ctl, 3)) < H; k++) if (k > SPIN) Atomics.wait(ctl, 3, done, 1);',
      '}',
      'async function instantiate(m) {',
      '  const now = () => performance.now() / 1000;',
      '  if (m.mt && m.threads > 1 && self.crossOriginIsolated && typeof SharedArrayBuffer === "function") {',
      '    const helpers = [];',
      '    let src, timeout;',
      '    try {',
      '      MEM = new WebAssembly.Memory({ initial: 1024, maximum: 16384, shared: true });',
      '      ctl = new Int32Array(new SharedArrayBuffer(64));',
      '      const mod = new WebAssembly.Module(m.mt);',
      '      const ex = new WebAssembly.Instance(mod, { env: { memory: MEM, now, parallel_for } }).exports;',
      '      runTask = ex.tinyasr_web_task;',
      '      if (!runTask) throw new Error("not a threaded build");',
      '      const STACK = 1 << 20, alloc = ex.tinyasr_alloc;',
      '      src = URL.createObjectURL(new Blob([m.helper], { type: "text/javascript" }));',
      '      await new Promise((resolve, reject) => {',
      '        let up = 0;',
      '        timeout = setTimeout(() => reject(new Error("helper startup timed out")), 10000);',
      '        for (let k = 1; k < m.threads; k++) {',
      '          const w = new Worker(src);',
      '          helpers.push(w);',
      '          w.onerror = w.onmessageerror = (e) => { e.preventDefault(); reject(e); };',
      '          w.onmessage = () => { if (++up === m.threads - 1) resolve(); };',
      '          w.postMessage({ mod, memory: MEM, ctl, top: alloc(STACK) + STACK, tls: alloc(ex.__tls_size.value), spin: SPIN });',
      '        }',
      '      });',
      '      H = helpers.length;',
      '      for (const w of helpers) w.onerror = w.onmessageerror = w.onmessage = null;',
      '      return ex;',
      '    } catch {',
      '      helpers.forEach((w) => w.terminate());',
      '      runTask = null;',
      '      H = 0;',
      '    } finally {',
      '      clearTimeout(timeout);',
      '      if (src) URL.revokeObjectURL(src);',
      '    }',
      '  }',
      '  const ex = new WebAssembly.Instance(new WebAssembly.Module(m.wasm), { env: { now } }).exports;',
      '  MEM = ex.memory;',
      '  return ex;',
      '}',
      'function put(b) {',
      '  const p = x.tinyasr_alloc(b.length);',
      '  mem().set(b, p);',
      '  return [p, b.length];',
      '}',
      'function cstr(s) { return put(new TextEncoder().encode(s + String.fromCharCode(0))); }',
      'function free(pair) { x.tinyasr_dealloc(pair[0], pair[1]); }',
      'function withPcm(a, fn) {',
      '  const p = x.tinyasr_alloc(a.length * 4);',
      '  new Float32Array(MEM.buffer, p, a.length).set(a);',
      '  try { return fn(p); } finally { x.tinyasr_dealloc(p, a.length * 4); }',
      '}',
      'function stopSession() {',
      '  if (!S) return;',
      '  const out = str(x.tinyasr_session_finish(S));',
      '  if (out) postMessage({ type: "events", ev: JSON.parse(out) });',
      '  x.tinyasr_session_free(S);',
      '  S = 0;',
      '}',
      'onmessage = async (ev) => {',
      '  const m = ev.data;',
      '  try {',
      '    if (m.type === "init") {',
      '      vad = new Uint8Array(m.vad);',
      '      x = await instantiate(m);',
      '      postMessage({ type: "ready", threads: H + 1 });',
      '    } else if (m.type === "model") {',
      '      if (!models[m.file]) {',
      '        const a = put(new Uint8Array(m.buf));',
      '        const v = put(vad);',
      '        const err = x.tinyasr_alloc(256);',
      '        const ptr = x.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);',
      '        free(a); free(v);',
      '        const e = str(err);',
      '        x.tinyasr_dealloc(err, 256);',
      '        if (!ptr) throw new Error(e || "could not load model");',
      '        if (H) x.tinyasr_set_parallel_for(ptr, x.tinyasr_web_parallel_for(), 0, H + 1);',
      '        models[m.file] = ptr;',
      '      }',
      '      postMessage({ type: "loaded", file: m.file });',
      '    } else if (m.type === "start") {',
      '      stopSession();',
      '      M = models[m.file];',
      '      const l = cstr(m.lang || "");',
      '      const err = x.tinyasr_alloc(512);',
      '      mem()[err] = 0;',
      '      const beam = H ? 0 : 1;',
      '      const s = x.tinyasr_session_new(M, l[0], x.tinyasr_clock(), beam, 0, err, 512);',
      '      const e = str(err);',
      '      free(l); x.tinyasr_dealloc(err, 512);',
      '      if (!s) throw new Error(e || "could not start session");',
      '      S = s;',
      '    } else if (m.type === "pcm") {',
      '      if (S) {',
      '        const out = str(withPcm(m.x, (p) => x.tinyasr_session_push(S, p, m.x.length)));',
      '        postMessage({ type: "events", ev: out ? JSON.parse(out) : [], done: true });',
      '      } else {',
      '        postMessage({ type: "events", ev: [], done: true });',
      '      }',
      '    } else if (m.type === "stop") {',
      '      stopSession();',
      '    }',
      '  } catch (err) {',
      '    postMessage({ type: "error", text: err && err.message ? err.message : String(err) });',
      '  }',
      '};',
    ].join('\\n');

    const ASR_WORKLET_SRC = [
      'class P extends AudioWorkletProcessor {',
      '  constructor() { super(); this.r = sampleRate / 16000; this.t = 0; this.p = 0; this.q = 0; this.o = []; }',
      '  process(i) {',
      '    const c = i[0] && i[0][0];',
      '    if (!c) return true;',
      '    const r = this.r, n = c.length, x = new Float32Array(n);',
      '    for (let j = 0; j < n; j++) {',
      '      const a = j > 0 ? c[j - 1] : this.p, b = c[j], d = j + 1 < n ? c[j + 1] : c[j];',
      '      x[j] = r >= 2 ? (a + b + d) / 3 : b;',
      '    }',
      '    let t = this.t;',
      '    while (t < n - 1) {',
      '      const k = Math.floor(t), f = t - k, a = k < 0 ? this.q : x[k];',
      '      this.o.push(a + (x[k + 1] - a) * f);',
      '      t += r;',
      '    }',
      '    this.t = t - n; this.p = c[n - 1]; this.q = x[n - 1];',
      '    if (this.o.length >= 640) {',
      '      const o = Float32Array.from(this.o);',
      '      this.o = [];',
      '      this.port.postMessage(o, [o.buffer]);',
      '    }',
      '    return true;',
      '  }',
      '}',
      'registerProcessor("dichtbij-asr", P);',
    ].join('\\n');

    function restoreStatus() {
      if (ended) return;
      statusEl.textContent = isConnected ? TEXT.connectedText : TEXT.waitingText;
    }

    function wordsToText(ws) {
      if (!Array.isArray(ws) || ws.length === 0) return '';
      let out = '';
      for (let i = 0; i < ws.length; i++) {
        const w = ws[i];
        if (!w || !w.text) continue;
        if (w.text === '\\n' || w.text === '\\n\\n') {
          if (out && !out.endsWith(' ')) out += ' ';
          continue;
        }
        if (out && !w.join && !out.endsWith(' ')) out += ' ';
        out += w.text;
      }
      return out.trim();
    }

    function sendCaption(text, isFinal) {
      const clean = String(text || '').trim();
      if (captionPreviewEl) {
        captionPreviewEl.textContent = clean;
        captionPreviewEl.classList.toggle('visible', Boolean(clean));
      }
      if (captionChannel && captionChannel.readyState === 'open') {
        try {
          captionChannel.send(JSON.stringify({ text: clean, final: Boolean(isFinal) }));
        } catch {}
      }
    }

    async function gunzipBuffer(buf) {
      const head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
      if (head.length < 2 || head[0] !== 0x1f || head[1] !== 0x8b) return buf;
      const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).arrayBuffer();
    }

    async function pruneOldAsrCaches() {
      try {
        if (typeof caches === 'undefined') return;
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.startsWith('dichtbij-tinyasr-') && k !== ASR_CACHE_NAME)
            .map((k) => caches.delete(k)),
        );
      } catch {}
    }

    async function fetchAsrAsset(file, onProgress) {
      const cacheKey = '/__dichtbij_tinyasr/' + file;
      let cache = null;
      try {
        if (typeof caches !== 'undefined') {
          cache = await caches.open(ASR_CACHE_NAME);
          const hit = await cache.match(cacheKey);
          if (hit) return hit.arrayBuffer();
        }
      } catch {}

      const url = '/api/call/' + encodeURIComponent(CALL_ID) + '/asr/' + encodeURIComponent(file);
      const res = await fetch(url);
      if (!res.ok) throw new Error('ASR asset HTTP ' + res.status);

      const total = Number(res.headers.get('content-length') || 0);
      let buf;
      if (onProgress && res.body && total > 0) {
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0;
        for (;;) {
          const step = await reader.read();
          if (step.done) break;
          chunks.push(step.value);
          received += step.value.byteLength;
          onProgress(Math.min(100, Math.round((received / total) * 100)));
        }
        buf = await new Blob(chunks).arrayBuffer();
      } else {
        buf = await res.arrayBuffer();
      }

      if (cache) {
        try {
          await cache.put(
            cacheKey,
            new Response(buf.slice(0), {
              headers: { 'Content-Type': res.headers.get('content-type') || 'application/octet-stream' },
            }),
          );
        } catch {}
      }
      return buf;
    }

    function flushPendingPcm() {
      if (asrWorkerBusy || !asrWorker || !captionsEnabled || ended || asrPendingChunks.length === 0) {
        return;
      }
      let merged;
      if (asrPendingChunks.length === 1) {
        merged = asrPendingChunks[0];
      } else {
        merged = new Float32Array(asrPendingSamples);
        let off = 0;
        for (let i = 0; i < asrPendingChunks.length; i++) {
          merged.set(asrPendingChunks[i], off);
          off += asrPendingChunks[i].length;
        }
      }
      asrPendingChunks = [];
      asrPendingSamples = 0;
      asrWorkerBusy = true;
      asrWorker.postMessage({ type: 'pcm', x: merged }, [merged.buffer]);
    }

    async function pickWasmAsset(baseName) {
      const relaxed = await fetchAsrAsset(baseName + '-relaxed.wasm').catch(() => null);
      if (relaxed && WebAssembly.validate(relaxed)) return relaxed;
      return fetchAsrAsset(baseName + '.wasm');
    }

    function ensureAsrReady() {
      if (asrReady && asrModelLoaded && asrWorker) return Promise.resolve();
      if (asrInitPromise) return asrInitPromise;

      asrInitPromise = (async () => {
        statusEl.textContent = TEXT.captionsLoadingLabel + '...';
        void pruneOldAsrCaches();
        const threads =
          self.crossOriginIsolated && typeof SharedArrayBuffer === 'function'
            ? Math.min(4, navigator.hardwareConcurrency || 4)
            : 1;
        const [wasmBuf, mtBuf, vadRaw, modelRaw] = await Promise.all([
          pickWasmAsset('tinyasr'),
          threads > 1 ? pickWasmAsset('tinyasr-mt').catch(() => null) : Promise.resolve(null),
          fetchAsrAsset('silero_vad.onnx.gz'),
          fetchAsrAsset(ASR_MODEL_FILE, (pct) => {
            if (captionsEnabled && !ended) {
              statusEl.textContent = TEXT.captionsLoadingLabel + ' (' + pct + '%)...';
            }
          }),
        ]);
        const vadBuf = await gunzipBuffer(vadRaw);
        const modelBuf = await gunzipBuffer(modelRaw);

        const workerUrl = URL.createObjectURL(
          new Blob([ASR_WORKER_SRC], { type: 'text/javascript' }),
        );
        const worker = new Worker(workerUrl);
        URL.revokeObjectURL(workerUrl);
        asrWorker = worker;

        let resolveReady = null;
        let rejectReady = null;
        const readyPromise = new Promise((res, rej) => {
          resolveReady = res;
          rejectReady = rej;
        });

        let resolveLoaded = null;
        let rejectLoaded = null;
        const loadedPromise = new Promise((res, rej) => {
          resolveLoaded = res;
          rejectLoaded = rej;
        });

        worker.onmessage = (ev) => {
          const m = ev.data;
          if (m.type === 'ready') {
            asrReady = true;
            if (resolveReady) resolveReady();
          } else if (m.type === 'loaded') {
            asrModelLoaded = true;
            if (resolveLoaded) resolveLoaded();
          } else if (m.type === 'events') {
            if (captionsEnabled && !ended) {
              for (const e of m.ev || []) {
                if (e.type === 'commit' || e.type === 'replace') {
                  const line = wordsToText(e.words);
                  if (line) sendCaption(line, true);
                } else if (e.type === 'partial') {
                  const line = wordsToText([].concat(e.open || [], e.tail || []));
                  if (line) sendCaption(line, false);
                }
              }
            }
            if (m.done) {
              asrWorkerBusy = false;
              flushPendingPcm();
            }
          } else if (m.type === 'error') {
            asrWorkerBusy = false;
            const err = new Error(m.text || 'TinyASR error');
            if (!asrReady && rejectReady) rejectReady(err);
            else if (!asrModelLoaded && rejectLoaded) rejectLoaded(err);
            else if (captionsEnabled && !ended) statusEl.textContent = TEXT.captionsError;
          }
        };

        const initTransfer = [wasmBuf, vadBuf].concat(mtBuf ? [mtBuf] : []);
        worker.postMessage(
          { type: 'init', wasm: wasmBuf, vad: vadBuf, mt: mtBuf, threads, helper: ASR_HELPER_SRC },
          initTransfer,
        );
        await readyPromise;
        worker.postMessage({ type: 'model', file: ASR_MODEL_FILE, buf: modelBuf }, [modelBuf]);
        await loadedPromise;
      })().catch((err) => {
        asrInitPromise = null;
        if (asrWorker) {
          asrWorker.terminate();
          asrWorker = null;
          asrReady = false;
          asrModelLoaded = false;
        }
        throw err;
      });

      return asrInitPromise;
    }

    function stopCaptionsAudio() {
      asrWorkerBusy = false;
      asrPendingChunks = [];
      asrPendingSamples = 0;
      if (asrAudioNode) {
        try { asrAudioNode.port.onmessage = null; asrAudioNode.disconnect(); } catch {}
        asrAudioNode = null;
      }
      if (asrAudioSrc) {
        try { asrAudioSrc.disconnect(); } catch {}
        asrAudioSrc = null;
      }
      if (asrAudioCtx) {
        try { void asrAudioCtx.close(); } catch {}
        asrAudioCtx = null;
      }
      if (asrWorker && asrModelLoaded) {
        try { asrWorker.postMessage({ type: 'stop' }); } catch {}
      }
    }

    function stopCaptions() {
      captionsEnabled = false;
      stopCaptionsAudio();
      sendCaption('', true);
      const btn = document.getElementById('btn-captions');
      const label = document.getElementById('label-captions');
      if (btn) {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-pressed', 'false');
      }
      if (label) label.textContent = TEXT.captionsOnLabel;
      restoreStatus();
    }

    async function startCaptions() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (
        typeof WebAssembly === 'undefined' ||
        typeof Worker === 'undefined' ||
        typeof DecompressionStream === 'undefined' ||
        !AudioCtx ||
        typeof AudioWorkletNode === 'undefined'
      ) {
        statusEl.textContent = TEXT.captionsUnsupported;
        return;
      }
      const audioTrack = localStream && localStream.getAudioTracks()[0];
      if (!audioTrack) {
        statusEl.textContent = TEXT.permError;
        return;
      }

      captionsEnabled = true;
      const btn = document.getElementById('btn-captions');
      const label = document.getElementById('label-captions');
      if (btn) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
      }
      if (label) label.textContent = TEXT.captionsOffLabel;

      try {
        await ensureAsrReady();
        if (!captionsEnabled || ended) return;

        const ctx = new AudioCtx();
        const workletUrl = URL.createObjectURL(
          new Blob([ASR_WORKLET_SRC], { type: 'text/javascript' }),
        );
        try {
          await ctx.audioWorklet.addModule(workletUrl);
        } finally {
          URL.revokeObjectURL(workletUrl);
        }
        if (!captionsEnabled || ended) {
          void ctx.close();
          return;
        }

        const src = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
        const node = new AudioWorkletNode(ctx, 'dichtbij-asr');
        node.port.onmessage = (ev) => {
          if (!captionsEnabled || ended || !asrWorker) return;
          const chunk = ev.data;
          // Cap pending queue to ~1.5s (24000 samples @ 16kHz) so captions never drift far behind
          while (asrPendingSamples + chunk.length > 24000 && asrPendingChunks.length > 0) {
            asrPendingSamples -= asrPendingChunks.shift().length;
          }
          asrPendingChunks.push(chunk);
          asrPendingSamples += chunk.length;
          flushPendingPcm();
        };
        src.connect(node);
        if (ctx.state === 'suspended') await ctx.resume();

        asrAudioCtx = ctx;
        asrAudioSrc = src;
        asrAudioNode = node;
        asrWorker.postMessage({ type: 'start', file: ASR_MODEL_FILE, lang: ASR_LANG });
        restoreStatus();
      } catch {
        stopCaptions();
        if (!ended) statusEl.textContent = TEXT.captionsError;
      }
    }

    async function sendSignal(type, payload) {
      try {
        await fetch('/api/call/' + encodeURIComponent(CALL_ID) + '/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'caller', type, payload }),
        });
      } catch {}
    }

    function cleanup(sendBye, customStatus) {
      if (ended) return;
      ended = true;
      stopCaptions();
      if (asrWorker) {
        try { asrWorker.terminate(); } catch {}
        asrWorker = null;
        asrReady = false;
        asrModelLoaded = false;
        asrInitPromise = null;
      }
      if (sendBye) sendSignal('bye');
      if (es) { es.close(); es = null; }
      if (captionChannel) { try { captionChannel.close(); } catch {} captionChannel = null; }
      if (pc) { pc.close(); pc = null; }
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
      }
      localVideo.srcObject = null;
      remoteVideo.srcObject = null;
      const controls = document.querySelector('.controls');
      if (controls) {
        controls.innerHTML = '';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = TEXT.closeWindowLabel;
        closeBtn.onclick = () => {
          try { window.close(); } catch {}
        };
        controls.appendChild(closeBtn);
      }
      statusEl.textContent = customStatus || TEXT.endedText;
      if (!customStatus) {
        setTimeout(() => { try { window.close(); } catch {} }, 600);
      }
    }

    async function start() {
      const makeOffer = async () => {
        if (!pc || pc.signalingState !== 'stable') return;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal('offer', offer);
      };

      // Connect signaling stream immediately so declines/endcall are received even before camera permission
      es = new EventSource('/api/call/' + encodeURIComponent(CALL_ID) + '/stream?role=caller');
      es.addEventListener('signal', async (ev) => {
        if (ended) return;
        const msg = JSON.parse(ev.data);
        if (msg.type === 'bye') {
          const isNoAnswer = msg.payload && msg.payload.reason === 'no_answer';
          cleanup(false, isNoAnswer ? TEXT.noAnswerText : '');
          return;
        }
        if (!pc) return;
        if (msg.type === 'ready') {
          await makeOffer();
        } else if (msg.type === 'answer' && msg.payload) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.payload));
          while (pendingIce.length > 0) {
            await pc.addIceCandidate(new RTCIceCandidate(pendingIce.shift())).catch(() => {});
          }
        } else if (msg.type === 'ice' && msg.payload) {
          if (pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.payload)).catch(() => {});
          } else {
            pendingIce.push(msg.payload);
          }
        }
      });

      try {
        localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (ended) {
          localStream.getTracks().forEach((t) => t.stop());
          localStream = null;
          return;
        }
        localVideo.srcObject = localStream;
      } catch {
        if (!ended) statusEl.textContent = TEXT.permError;
        return;
      }

      pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.cloudflare.com:3478' },
          { urls: 'stun:stun.l.google.com:19302' },
        ],
      });

      captionChannel = pc.createDataChannel('captions');
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
      pc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          remoteVideo.srcObject = ev.streams[0];
          isConnected = true;
          statusEl.textContent = TEXT.connectedText;
        }
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate) sendSignal('ice', ev.candidate.toJSON());
      };
      pc.onconnectionstatechange = () => {
        if (!pc) return;
        if (pc.connectionState === 'connected') {
          isConnected = true;
          statusEl.textContent = TEXT.connectedText;
        }
        if (pc.connectionState === 'disconnected' || pc.connectionState === 'closed') cleanup(false);
      };

      // Publish initial offer right away in case callee is already listening
      await makeOffer();
    }

    document.getElementById('btn-mute').onclick = () => {
      if (!localStream) return;
      const track = localStream.getAudioTracks()[0];
      if (!track) return;
      track.enabled = !track.enabled;
      document.getElementById('label-mute').textContent = track.enabled
        ? TEXT.muteLabel
        : TEXT.unmuteLabel;
      document.getElementById('icon-mute').innerHTML = track.enabled
        ? '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>'
        : '<line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>';
    };

    document.getElementById('btn-cam').onclick = () => {
      if (!localStream) return;
      const track = localStream.getVideoTracks()[0];
      if (!track) return;
      track.enabled = !track.enabled;
      document.getElementById('label-cam').textContent = track.enabled
        ? TEXT.camOffLabel
        : TEXT.camOnLabel;
      document.getElementById('icon-cam').innerHTML = track.enabled
        ? '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>'
        : '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/>';
    };

    const btnCaptions = document.getElementById('btn-captions');
    if (btnCaptions) {
      btnCaptions.onclick = () => {
        if (captionsEnabled) stopCaptions();
        else void startCaptions();
      };
    }

    document.getElementById('btn-hangup').onclick = () => cleanup(true);
    window.addEventListener('beforeunload', () => {
      if (!ended && navigator.sendBeacon) {
        navigator.sendBeacon(
          '/api/call/' + encodeURIComponent(CALL_ID) + '/signal',
          new Blob([JSON.stringify({ from: 'caller', type: 'bye' })], { type: 'application/json' }),
        );
      }
    });

    void start();
  </script>
</body>
</html>`;
}
