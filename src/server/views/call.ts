import type { SupportedLanguage } from '../../config.js';
import type { ActiveCallRecord } from '../../db/database.js';
import { getCallTranslations } from '../../i18n/index.js';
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
): string {
  const c = getCallTranslations(language);
  const title = c.pageTitle(recipientName);
  const waitingText = c.waiting(recipientName);
  const connectedText = c.connected(recipientName);
  const endedText = c.ended;
  const muteLabel = c.mute;
  const unmuteLabel = c.unmute;
  const camOffLabel = c.camOff;
  const camOnLabel = c.camOn;
  const hangupLabel = c.hangup;
  const permError = c.permissionError;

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
    button.hangup {
      background: #b91c1c;
      border-color: #b91c1c;
      padding: 10px 28px;
    }
  </style>
</head>
<body>
  <div class="stage">
    <div class="remote-wrap">
      <video id="remote-video" autoplay playsinline></video>
      <video id="local-video" autoplay playsinline muted></video>
      <div id="status" class="status-pill">${escapeHtml(waitingText)}</div>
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
      <button type="button" id="btn-hangup" class="hangup">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
        <span>${escapeHtml(hangupLabel)}</span>
      </button>
    </div>
  </div>

  <script>
    const CALL_ID = ${JSON.stringify(call.id)};
    const TEXT = ${JSON.stringify({
      waitingText,
      connectedText,
      endedText,
      muteLabel,
      unmuteLabel,
      camOffLabel,
      camOnLabel,
      permError,
    })};

    const statusEl = document.getElementById('status');
    const remoteVideo = document.getElementById('remote-video');
    const localVideo = document.getElementById('local-video');
    let pc = null;
    let localStream = null;
    let es = null;
    let ended = false;
    const pendingIce = [];

    async function sendSignal(type, payload) {
      try {
        await fetch('/api/call/' + encodeURIComponent(CALL_ID) + '/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'caller', type, payload }),
        });
      } catch {}
    }

    function cleanup(sendBye) {
      if (ended) return;
      ended = true;
      if (sendBye) sendSignal('bye');
      if (es) { es.close(); es = null; }
      if (pc) { pc.close(); pc = null; }
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
        localStream = null;
      }
      localVideo.srcObject = null;
      remoteVideo.srcObject = null;
      const controls = document.querySelector('.controls');
      if (controls) controls.style.display = 'none';
      statusEl.textContent = TEXT.endedText;
      setTimeout(() => { try { window.close(); } catch {} }, 600);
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
          cleanup(false);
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

      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
      pc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          remoteVideo.srcObject = ev.streams[0];
          statusEl.textContent = TEXT.connectedText;
        }
      };
      pc.onicecandidate = (ev) => {
        if (ev.candidate) sendSignal('ice', ev.candidate.toJSON());
      };
      pc.onconnectionstatechange = () => {
        if (!pc) return;
        if (pc.connectionState === 'connected') statusEl.textContent = TEXT.connectedText;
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
