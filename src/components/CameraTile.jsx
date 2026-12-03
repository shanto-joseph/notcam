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
      ? "bg-[#53C028] shadow-[0_0_8px_rgba(83,192,40,0.9)]"
      : status === "connecting"
      ? "bg-[#FBBF24] animate-pulse"
      : status === "disabled"
      ? "bg-[#474F54]"
      : "bg-[#F87171]";

  return (
    <div
      onDoubleClick={() => onToggleFocus(camera.id)}
      className="group relative w-full h-full rounded-xl overflow-hidden bg-[#111416] border border-[#2E3238] hover:border-[#53C028]/55 hover:shadow-[0_0_24px_rgba(83,192,40,0.12)] transition-all duration-200 flex items-center justify-center select-none"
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
        <div className="flex flex-col items-center gap-2 text-[#474F54]">
          <WifiOff className="w-7 h-7" />
          <span className="text-xs text-[#8A9199]">Camera disabled</span>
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

      {/* Top Overlay Bar */}
      <div className="absolute top-0 inset-x-0 p-2.5 flex items-center justify-between bg-gradient-to-b from-[#0B0E0F]/85 via-[#0B0E0F]/35 to-transparent pointer-events-none">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${statusDot}`} />
          <span className="text-xs font-semibold text-[#EDEDF0] truncate drop-shadow">
            {camera.name}
          </span>
          {mode && status === "live" && (
            <span className="px-1.5 py-0.5 rounded bg-[#0D2A08]/90 border border-[#53C028]/30 text-[10px] font-semibold text-[#53C028]">
              {mode}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Hover Controls */}
      <div className="absolute bottom-0 inset-x-0 p-2.5 flex items-center justify-between bg-gradient-to-t from-[#0B0E0F]/90 via-[#0B0E0F]/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLocalMuted((m) => !m);
            }}
            title={effectiveMuted ? "Unmute" : "Mute"}
            className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
          >
            {effectiveMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#8A9199]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#53C028]" />
            )}
          </button>

          {!useMjpeg && (
            <button
              type="button"
              onClick={handleSnapshot}
              title="Take Snapshot"
              className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
            >
              <CameraIcon className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleReconnect}
            title="Reconnect"
            className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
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
              className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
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
              className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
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
            className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:border-[#53C028]/50 hover:text-[#53C028] text-[#EDEDF0] transition-colors"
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
            className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:border-[#F87171]/50 hover:text-[#F87171] text-[#EDEDF0] transition-colors"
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
            className="p-1.5 rounded-lg bg-[#191B1F]/90 border border-[#2E3238] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
          >
            {isFocused ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#53C028]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
