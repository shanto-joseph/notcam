/**
 * Connects a <video> element to go2rtc using WebRTC first (lowest latency & GPU decode),
 * with automatic fallback to WebSocket MSE, and optional MJPEG callback.
 *
 * Returns a cleanup function that closes all connections cleanly.
 */
export function connectStream({
  baseUrl,
  streamName,
  videoEl,
  onStatus,
  onMode,
  onFallbackMjpeg,
}) {
  let cancelled = false;
  let pc = null;
  let ws = null;
  let retryTimer = null;
  let objectUrl = null;
  let mseQueue = null;

  const cleanupCurrent = () => {
    if (pc) {
      try {
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {}
      pc = null;
    }
    if (ws) {
      try {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
      } catch {}
      ws = null;
    }
    if (mseQueue) {
      mseQueue.length = 0;
      mseQueue = null;
    }
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
      objectUrl = null;
    }
    if (videoEl) {
      try {
        videoEl.pause();
        videoEl.srcObject = null;
        videoEl.removeAttribute("src");
        videoEl.load();
      } catch {}
    }
  };

  const tryWebRTC = async () => {
    if (cancelled || !videoEl) return false;
    onStatus?.("connecting");

    try {
      pc = new RTCPeerConnection({
        iceServers: [],
      });

      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });

      const remoteStream = new MediaStream();
      pc.ontrack = (event) => {
        if (cancelled) return;
        remoteStream.addTrack(event.track);
        videoEl.srcObject = remoteStream;
        videoEl.play().catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (cancelled || !pc) return;
        const st = pc.connectionState;
        if (st === "connected") {
          onStatus?.("live");
          onMode?.("WebRTC");
        } else if (st === "failed" || st === "disconnected" || st === "closed") {
          if (!cancelled) {
            onStatus?.("offline");
          }
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);

      const res = await fetch(
        `${baseUrl}/api/webrtc?src=${encodeURIComponent(streamName)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/sdp" },
          body: offer.sdp,
          signal: controller.signal,
        }
      );
      clearTimeout(timeout);

      if (!res.ok) {
        throw new Error(`WebRTC HTTP ${res.status}`);
      }

      const answerSdp = await res.text();
      if (cancelled) return false;

      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
      return true;
    } catch {
      cleanupCurrent();
      return false;
    }
  };

  const tryMSE = () => {
    if (cancelled || !videoEl || typeof MediaSource === "undefined") {
      onFallbackMjpeg?.();
      return;
    }

    onStatus?.("connecting");
    const wsUrl = baseUrl.replace(/^http/, "ws") + `/api/ws?src=${encodeURIComponent(streamName)}`;
    const ms = new MediaSource();
    objectUrl = URL.createObjectURL(ms);
    videoEl.src = objectUrl;

    let sb = null;
    const queue = [];
    mseQueue = queue;
    let opened = false;

    const flush = () => {
      if (!sb || sb.updating || queue.length === 0) return;
      try {
        sb.appendBuffer(queue.shift());
      } catch {
        // Ignore transient append errors
      }
    };

    ms.addEventListener("sourceopen", () => {
      if (cancelled) return;
      ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";

      ws.onopen = () => {
        if (cancelled) return;
        const codecs = [
          'video/mp4; codecs="avc1.640029, mp4a.40.2"',
          'video/mp4; codecs="avc1.42E01E, mp4a.40.2"',
          'video/mp4; codecs="avc1.640029"',
          'video/mp4; codecs="hev1.1.6.L93.B0"',
        ].filter((c) => MediaSource.isTypeSupported(c));

        ws.send(JSON.stringify({ type: "mse", value: codecs.join(",") }));
      };

      ws.onmessage = (ev) => {
        if (cancelled) return;
        if (typeof ev.data === "string") {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === "mse" && msg.value) {
              if (!MediaSource.isTypeSupported(msg.value)) {
                cleanupCurrent();
                onFallbackMjpeg?.();
                return;
              }
              sb = ms.addSourceBuffer(msg.value);
              sb.mode = "segments";
              sb.addEventListener("updateend", () => {
                flush();
                // Keep latency low by trimming old buffer
                if (sb && !sb.updating && videoEl.buffered.length > 0) {
                  const end = videoEl.buffered.end(videoEl.buffered.length - 1);
                  const start = videoEl.buffered.start(0);
                  if (end - start > 6) {
                    try {
                      sb.remove(start, end - 2);
                    } catch {}
                  }
                }
              });
              opened = true;
              onStatus?.("live");
              onMode?.("MSE");
              videoEl.play().catch(() => {});
            } else if (msg.type === "error") {
              cleanupCurrent();
              onFallbackMjpeg?.();
            }
          } catch {}
        } else if (ev.data instanceof ArrayBuffer) {
          queue.push(new Uint8Array(ev.data));
          if (queue.length > 30) queue.shift();
          flush();
        }
      };

      ws.onerror = () => {
        if (!opened && !cancelled) {
          cleanupCurrent();
          onFallbackMjpeg?.();
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          onStatus?.("offline");
        }
      };
    });
  };

  (async () => {
    const ok = await tryWebRTC();
    if (!ok && !cancelled) {
      tryMSE();
    }
  })();

  return () => {
    cancelled = true;
    if (retryTimer) clearTimeout(retryTimer);
    cleanupCurrent();
  };
}
