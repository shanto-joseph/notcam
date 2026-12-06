const PRESETS = {
  low: { pixelDelta: 32, areaPercent: 6 },
  medium: { pixelDelta: 24, areaPercent: 3 },
  high: { pixelDelta: 18, areaPercent: 1.5 },
};

const SAMPLE_W = 64;
const SAMPLE_H = 36;
const THUMB_W = 320;
const THUMB_H = 180;

/**
 * Lightweight client-side motion detector using 64x36 grayscale frame diffing.
 * Returns a cleanup function that stops the sampling timer.
 */
export function createMotionDetector({
  videoEl,
  sensitivity = "medium",
  intervalMs = 150,
  cooldownMs = 10000,
  onMotion,
}) {
  if (!videoEl) return () => {};

  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = SAMPLE_W;
  sampleCanvas.height = SAMPLE_H;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = THUMB_W;
  thumbCanvas.height = THUMB_H;
  const thumbCtx = thumbCanvas.getContext("2d");

  let prevLuma = null;
  let lastTriggerAt = 0;

  const timer = setInterval(() => {
    if (videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
      return;
    }

    sampleCtx.drawImage(videoEl, 0, 0, SAMPLE_W, SAMPLE_H);
    const { data } = sampleCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
    const totalPixels = SAMPLE_W * SAMPLE_H;
    const currLuma = new Uint8Array(totalPixels);

    for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
      currLuma[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    }

    if (prevLuma) {
      const preset = PRESETS[sensitivity] || PRESETS.medium;
      let changed = 0;
      for (let i = 0; i < totalPixels; i++) {
        if (Math.abs(currLuma[i] - prevLuma[i]) > preset.pixelDelta) {
          changed++;
        }
      }

      const percent = (changed / totalPixels) * 100;
      const now = Date.now();

      if (percent >= preset.areaPercent && now - lastTriggerAt >= cooldownMs) {
        lastTriggerAt = now;
        thumbCtx.drawImage(videoEl, 0, 0, THUMB_W, THUMB_H);
        const thumbnail = thumbCanvas.toDataURL("image/jpeg", 0.82);
        onMotion?.({
          thumbnail,
          score: Math.round(percent * 10) / 10,
          timestamp: now,
        });
      }
    }

    prevLuma = currLuma;
  }, intervalMs);

  return () => {
    clearInterval(timer);
    prevLuma = null;
  };
}

let sharedAudioCtx = null;

/**
 * Plays a soft two-tone alert chime via Web Audio API.
 */
export function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }

    const now = sharedAudioCtx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.22);

      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });
  } catch {
    // Ignore audio context errors
  }
}
