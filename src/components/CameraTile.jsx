import React, { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import { connectStream } from "../lib/streamPlayer";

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
}) {
  const videoRef = useRef(null);
  const [status, setStatus] = useState(camera.enabled ? "connecting" : "disabled");
  const [mode, setMode] = useState("");
  const [useMjpeg, setUseMjpeg] = useState(false);
  const [localMuted, setLocalMuted] = useState(true);
  const [reconnectTick, setReconnectTick] = useState(0);

  const effectiveMuted = globalMuted || localMuted;
  const streamName =
    !isFocused && camera.subUrl ? `cam_${camera.id}_sub` : `cam_${camera.id}`;

  useEffect(() => {
    onStatusChange?.(camera.id, status);
  }, [camera.id, status, onStatusChange]);

  useEffect(() => {
    if (!camera.enabled || !baseUrl) {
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
  }, [baseUrl, streamName, camera.enabled, useMjpeg, reconnectTick]);

  // Auto-reconnect when offline
  useEffect(() => {
    if (!camera.enabled || status !== "offline") return;
    const timer = setTimeout(() => {
      setUseMjpeg(false);
      setReconnectTick((t) => t + 1);
    }, 4000);
    return () => clearTimeout(timer);
  }, [status, camera.enabled]);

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

  const handleSnapshot = (e) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const link = document.createElement("a");
    link.download = `${camera.name.replace(/[^a-z0-9]/gi, "_")}_${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const statusDot =
    status === "live"
      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
      : status === "connecting"
      ? "bg-amber-400 animate-pulse"
      : status === "disabled"
      ? "bg-slate-500"
      : "bg-red-500";

  return (
    <div
      onDoubleClick={() => onToggleFocus(camera.id)}
      className="group relative w-full h-full rounded-xl overflow-hidden bg-[#0e121b] border border-slate-800/90 hover:border-slate-700 transition-colors flex items-center justify-center select-none"
    >
      {/* Video / MJPEG stream */}
      {camera.enabled ? (
        useMjpeg ? (
          <img
            src={`${baseUrl}/api/stream.mjpeg?src=${encodeURIComponent(streamName)}&t=${reconnectTick}`}
            alt={camera.name}
            onError={() => setStatus("offline")}
            onLoad={() => setStatus("live")}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={effectiveMuted}
            className="w-full h-full object-contain bg-black"
          />
        )
      ) : (
        <div className="flex flex-col items-center gap-2 text-slate-500">
          <WifiOff className="w-7 h-7" />
          <span className="text-xs">Camera disabled</span>
        </div>
      )}

      {/* Offline / Connecting Overlay */}
      {camera.enabled && status === "offline" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[2px] gap-2 pointer-events-none">
          <WifiOff className="w-7 h-7 text-red-400" />
          <span className="text-xs font-medium text-slate-200">Stream offline — reconnecting...</span>
        </div>
      )}

      {/* Top Overlay Bar */}
      <div className="absolute top-0 inset-x-0 p-2.5 flex items-center justify-between bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} />
          <span className="text-xs font-semibold text-white truncate drop-shadow">
            {camera.name}
          </span>
          {mode && status === "live" && (
            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-medium text-slate-300 backdrop-blur-sm">
              {mode}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Hover Controls */}
      <div className="absolute bottom-0 inset-x-0 p-2.5 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLocalMuted((m) => !m);
            }}
            title={effectiveMuted ? "Unmute" : "Mute"}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
          >
            {effectiveMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
          </button>

          {!useMjpeg && (
            <button
              type="button"
              onClick={handleSnapshot}
              title="Take Snapshot"
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
            >
              <CameraIcon className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleReconnect}
            title="Reconnect"
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {!isFocused && canMoveLeft && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove(camera.id, -1);
              }}
              title="Move Left"
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          {!isFocused && canMoveRight && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMove(camera.id, 1);
              }}
              title="Move Right"
              className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(camera);
            }}
            title="Edit Camera"
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-sky-500/20 hover:text-sky-300 text-slate-200 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(camera);
            }}
            title="Delete Camera"
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-red-500/20 hover:text-red-300 text-slate-200 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocus(camera.id);
            }}
            title={isFocused ? "Exit Focus" : "Focus Camera"}
            className="p-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-200 transition-colors"
          >
            {isFocused ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
