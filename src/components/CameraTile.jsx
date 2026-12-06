import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Volume2,
  VolumeX,
  Camera as CameraIcon,
  Maximize2,
  Minimize2,
  Pencil,
  Trash2,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  WifiOff,
  Loader2,
  Video,
  Square,
  Activity,
  FolderOpen,
} from "lucide-react";
import { connectStream } from "../lib/streamPlayer";
import { createMotionDetector } from "../lib/motionDetector";

function TileButton({
  label,
  onClick,
  align = "center",
  className = "hover:bg-[#24272C] text-[#EDEDF0]",
  children,
}) {
  const alignClass =
    align === "left"
      ? "left-0"
      : align === "right"
      ? "right-0"
      : "left-1/2 -translate-x-1/2";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`group/btn relative p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] transition-colors ${className}`}
    >
      {children}
      <span
        className={`pointer-events-none absolute bottom-full ${alignClass} mb-1.5 px-2 py-0.5 rounded bg-[#0B0E0F]/95 border border-[#2E3238] text-[10px] font-medium text-[#EDEDF0] whitespace-nowrap opacity-0 group-hover/btn:opacity-100 transition-opacity duration-100 shadow-sm`}
      >
        {label}
      </span>
    </button>
  );
}

export default function CameraTile({
  camera,
  baseUrl,
  globalMuted,
  isFocused,
  canMoveLeft,
  canMoveRight,
  onToggleFocus,
  onEdit,
  onDelete,
  onMove,
  onStatusChange,
  motionEnabled,
  motionSensitivity,
  onMotionDetected,
}) {
  const videoRef = useRef(null);
  const [status, setStatus] = useState(camera.enabled ? "connecting" : "disabled");
  const [mode, setMode] = useState("");
  const [useMjpeg, setUseMjpeg] = useState(false);
  const [localMuted, setLocalMuted] = useState(true);
  const [reconnectTick, setReconnectTick] = useState(0);
  const [hasFrame, setHasFrame] = useState(false);
  const [isHidden, setIsHidden] = useState(() => document.hidden);
  const [snapFlashKey, setSnapFlashKey] = useState(0);
  const [savedToast, setSavedToast] = useState(null); // { key, text, kind }
  const snapTimerRef = useRef(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const recordChunksRef = useRef([]);
  const recordTimerRef = useRef(null);

  const [showStats, setShowStats] = useState(false);
  const [resolution, setResolution] = useState("");
  const [motionFlash, setMotionFlash] = useState(false);
  const motionFlashTimerRef = useRef(null);
  const onMotionRef = useRef(onMotionDetected);
  onMotionRef.current = onMotionDetected;

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
      if (motionFlashTimerRef.current) clearTimeout(motionFlashTimerRef.current);
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
    };
  }, []);

  // Motion detection (150ms sampling on 64x36 frame)
  useEffect(() => {
    if (
      !motionEnabled ||
      !camera.enabled ||
      isHidden ||
      !hasFrame ||
      useMjpeg ||
      status !== "live"
    ) {
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    return createMotionDetector({
      videoEl,
      sensitivity: motionSensitivity,
      intervalMs: 150,
      cooldownMs: 10000,
      onMotion: (event) => {
        setMotionFlash(true);
        if (motionFlashTimerRef.current) clearTimeout(motionFlashTimerRef.current);
        motionFlashTimerRef.current = setTimeout(() => setMotionFlash(false), 1500);

        onMotionRef.current?.({
          cameraId: camera.id,
          cameraName: camera.name,
          ...event,
        });
      },
    });
  }, [
    motionEnabled,
    motionSensitivity,
    camera.id,
    camera.name,
    camera.enabled,
    isHidden,
    hasFrame,
    useMjpeg,
    status,
  ]);

  useEffect(() => {
    const onVisibilityChange = () => setIsHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  const effectiveMuted = globalMuted || localMuted;
  const isSubStream = !isFocused && Boolean(camera.subUrl);
  const streamName = isSubStream ? `cam_${camera.id}_sub` : `cam_${camera.id}`;

  useEffect(() => {
    onStatusChange?.(camera.id, status);
  }, [camera.id, status, onStatusChange]);

  useEffect(() => {
    setHasFrame(false);
    if (!camera.enabled || !baseUrl || isHidden) {
      setStatus(camera.enabled ? "connecting" : "disabled");
      return;
    }

    if (useMjpeg) {
      setStatus("live");
      setMode("MJPEG");
      return;
    }

    const videoEl = videoRef.current;
    if (!videoEl) return;

    const cleanup = connectStream({
      baseUrl,
      streamName,
      videoEl,
      onStatus: (s) => setStatus(s),
      onMode: (m) => setMode(m),
      onFallbackMjpeg: () => setUseMjpeg(true),
    });

    return cleanup;
  }, [baseUrl, streamName, camera.enabled, useMjpeg, reconnectTick, isHidden]);

  // Auto-reconnect when offline
  useEffect(() => {
    if (!camera.enabled || status !== "offline" || isHidden) return;
    const timer = setTimeout(() => {
      setUseMjpeg(false);
      setReconnectTick((t) => t + 1);
    }, 4000);
    return () => clearTimeout(timer);
  }, [status, camera.enabled, isHidden]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = effectiveMuted;
    }
  }, [effectiveMuted]);

  const handleReconnect = (e) => {
    e.stopPropagation();
    setUseMjpeg(false);
    setStatus("connecting");
    setReconnectTick((t) => t + 1);
  };

  const showSavedToast = (text, kind) => {
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    const nextKey = Date.now();
    setSavedToast({ key: nextKey, text, kind });
    snapTimerRef.current = setTimeout(() => {
      setSavedToast(null);
      setSnapFlashKey(0);
    }, 2400);
  };

  const handleSnapshot = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    const filename = `${camera.name.replace(/[^a-z0-9]/gi, "_")}_${Date.now()}.png`;
    setSnapFlashKey((k) => k + 1);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
        await invoke("save_snapshot", { filename, bytes });
        showSavedToast("Snapshot saved", "snapshots");
      } catch {
        const link = document.createElement("a");
        link.download = filename;
        link.href = URL.createObjectURL(blob);
        link.click();
        URL.revokeObjectURL(link.href);
        showSavedToast("Snapshot saved", "snapshots");
      }
    }, "image/png");
  };

  const handleToggleRecord = (e) => {
    e.stopPropagation();
    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const stream = video.srcObject || video.captureStream?.();
    if (!stream) return;

    const mimeCandidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    try {
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = async () => {
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
        setIsRecording(false);
        setRecordSeconds(0);

        const chunks = recordChunksRef.current;
        recordChunksRef.current = [];
        if (chunks.length === 0) return;

        const blob = new Blob(chunks, { type: mimeType || "video/webm" });
        const filename = `${camera.name.replace(/[^a-z0-9]/gi, "_")}_${Date.now()}.webm`;
        try {
          const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
          await invoke("save_recording", { filename, bytes });
          showSavedToast("Recording saved", "recordings");
        } catch (err) {
          console.error("Failed to save recording:", err);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      console.error("MediaRecorder failed:", err);
    }
  };

  const formatDuration = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const statusDot =
    status === "live"
      ? "bg-[#48aa23]"
      : status === "connecting"
      ? "bg-[#FBBF24] animate-pulse"
      : status === "disabled"
      ? "bg-[#474F54]"
      : "bg-[#F87171]";

  return (
    <div
      onDoubleClick={() => onToggleFocus(camera.id)}
      className={`group relative w-full h-full rounded-xl overflow-hidden bg-[#111416] border transition-colors duration-200 flex items-center justify-center select-none ${
        motionFlash
          ? "border-[#FBBF24] ring-2 ring-[#FBBF24]/50"
          : "border-[#2E3238] hover:border-[#48aa23]/60"
      }`}
    >
      {/* Video / MJPEG stream */}
      {camera.enabled ? (
        useMjpeg && !isHidden ? (
          <img
            src={`${baseUrl}/api/stream.mjpeg?src=${encodeURIComponent(streamName)}&t=${reconnectTick}`}
            alt={camera.name}
            onError={() => {
              setHasFrame(false);
              setStatus("offline");
            }}
            onLoad={() => {
              setStatus("live");
              setHasFrame(true);
            }}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={effectiveMuted}
            onLoadedData={() => {
              setHasFrame(true);
              if (videoRef.current?.videoWidth) {
                setResolution(
                  `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
                );
              }
            }}
            onPlaying={() => {
              setHasFrame(true);
              if (videoRef.current?.videoWidth) {
                setResolution(
                  `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
                );
              }
            }}
            onResize={() => {
              if (videoRef.current?.videoWidth) {
                setResolution(
                  `${videoRef.current.videoWidth}×${videoRef.current.videoHeight}`
                );
              }
            }}
            className="w-full h-full object-contain bg-black"
          />
        )
      ) : (
        <div className="flex flex-col items-center gap-2 text-[#474F54]">
          <WifiOff className="w-7 h-7" />
          <span className="text-xs text-[#8A9199]">Camera disabled</span>
        </div>
      )}

      {/* Snapshot Shutter Flash */}
      {snapFlashKey > 0 && (
        <div
          key={`flash-${snapFlashKey}`}
          className="absolute inset-0 bg-white pointer-events-none"
          style={{ animation: "snapshot-flash 320ms ease-out forwards" }}
        />
      )}

      {/* Saved Media Toast */}
      {savedToast && (
        <div
          key={savedToast.key}
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
        >
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B0E0F]/90 backdrop-blur-sm border border-[#48aa23]/50 text-xs font-medium text-[#EDEDF0] shadow-lg">
            <CameraIcon className="w-3.5 h-3.5 text-[#48aa23]" />
            <span>{savedToast.text}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                invoke("open_media_folder", { kind: savedToast.kind }).catch(() => {});
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#13240d] hover:bg-[#48aa23]/25 border border-[#48aa23]/40 text-[10px] font-semibold text-[#48aa23] transition-colors"
            >
              <FolderOpen className="w-3 h-3" />
              Open
            </button>
          </div>
        </div>
      )}

      {/* Connecting Overlay */}
      {camera.enabled && !isHidden && status !== "offline" && !hasFrame && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E0F]/80 gap-2 pointer-events-none">
          <Loader2 className="w-6 h-6 text-[#48aa23] animate-spin" />
          <span className="text-xs font-medium text-[#EDEDF0]">
            Connecting...
          </span>
        </div>
      )}

      {/* Offline Overlay */}
      {camera.enabled && status === "offline" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0E0F]/75 backdrop-blur-[2px] gap-2 pointer-events-none">
          <WifiOff className="w-7 h-7 text-[#F87171]" />
          <span className="text-xs font-medium text-[#EDEDF0]">
            Stream offline — reconnecting...
          </span>
        </div>
      )}

      {/* Top-Left Recording & Stream Stats Badges */}
      {(isRecording || (showStats && status === "live")) && (
        <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5 pointer-events-none">
          {isRecording && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B0E0F]/85 border border-[#F87171]/60 text-[11px] font-semibold text-[#F87171]">
              <span className="w-2 h-2 rounded-full bg-[#F87171] animate-pulse" />
              <span>REC {formatDuration(recordSeconds)}</span>
            </div>
          )}
          {showStats && status === "live" && (
            <div className="px-2.5 py-0.5 rounded-full bg-[#0B0E0F]/80 border border-[#2E3238] text-[10px] font-mono text-[#8A9199]">
              {[resolution, mode || (useMjpeg ? "MJPEG" : "")].filter(Boolean).join(" • ") || "Live"}
            </div>
          )}
        </div>
      )}

      {/* Top-Right Pill Overlay */}
      <div className="absolute top-2.5 right-2.5 max-w-[calc(100%-1.25rem)] pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#0B0E0F]/80 backdrop-blur-sm border border-[#2E3238]/90">
          <span className="text-[11px] font-medium text-[#8A9199] shrink-0">
            {isSubStream ? "Sub" : "Main"}
          </span>
          <span className="text-xs font-semibold text-[#EDEDF0] truncate">
            {camera.name}
          </span>
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDot}`} />
        </div>
      </div>

      {/* Bottom Hover Controls */}
      <div className="absolute bottom-0 inset-x-0 p-2.5 flex items-center justify-between bg-gradient-to-t from-[#0B0E0F]/90 via-[#0B0E0F]/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <div className="flex items-center gap-1">
          <TileButton
            label={effectiveMuted ? "Unmute" : "Mute"}
            align="left"
            onClick={(e) => {
              e.stopPropagation();
              setLocalMuted((m) => !m);
            }}
          >
            {effectiveMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#8A9199]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#48aa23]" />
            )}
          </TileButton>

          {!useMjpeg && (
            <TileButton label="Take Snapshot" onClick={handleSnapshot}>
              <CameraIcon className="w-3.5 h-3.5" />
            </TileButton>
          )}

          {!useMjpeg && (
            <TileButton
              label={isRecording ? "Stop Recording" : "Record Clip"}
              className={
                isRecording
                  ? "border-[#F87171]/60 bg-[#2a1215]/90 text-[#F87171] hover:bg-[#3a181c]"
                  : "hover:bg-[#24272C] text-[#EDEDF0]"
              }
              onClick={handleToggleRecord}
            >
              {isRecording ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Video className="w-3.5 h-3.5" />
              )}
            </TileButton>
          )}

          <TileButton
            label={showStats ? "Hide Stats" : "Stream Stats"}
            className={
              showStats
                ? "border-[#48aa23]/50 text-[#48aa23] hover:bg-[#24272C]"
                : "hover:bg-[#24272C] text-[#EDEDF0]"
            }
            onClick={(e) => {
              e.stopPropagation();
              setShowStats((s) => !s);
            }}
          >
            <Activity className="w-3.5 h-3.5" />
          </TileButton>

          <TileButton label="Reconnect" onClick={handleReconnect}>
            <RefreshCw className="w-3.5 h-3.5" />
          </TileButton>
        </div>

        <div className="flex items-center gap-1">
          {!isFocused && canMoveLeft && (
            <TileButton
              label="Move Left"
              onClick={(e) => {
                e.stopPropagation();
                onMove(camera.id, -1);
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </TileButton>
          )}
          {!isFocused && canMoveRight && (
            <TileButton
              label="Move Right"
              onClick={(e) => {
                e.stopPropagation();
                onMove(camera.id, 1);
              }}
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </TileButton>
          )}

          <TileButton
            label="Edit Camera"
            className="hover:border-[#48aa23]/50 hover:text-[#48aa23] text-[#EDEDF0]"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(camera);
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
          </TileButton>

          <TileButton
            label="Delete Camera"
            className="hover:border-[#F87171]/50 hover:text-[#F87171] text-[#EDEDF0]"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(camera);
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </TileButton>

          <TileButton
            label={isFocused ? "Exit Focus" : "Focus Camera"}
            align="right"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocus(camera.id);
            }}
          >
            {isFocused ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#48aa23]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </TileButton>
        </div>
      </div>
    </div>
  );
}
