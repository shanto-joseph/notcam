import React from "react";
import { X, Maximize2, Camera, Activity } from "lucide-react";

function formatAlertTime(ts) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function MotionPopup({
  alerts,
  onFocusCamera,
  onSaveSnapshot,
  onDismiss,
  onPauseTimer,
  onResumeTimer,
}) {
  if (!alerts || alerts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          onMouseEnter={() => onPauseTimer?.(alert.id)}
          onMouseLeave={() => onResumeTimer?.(alert.id)}
          style={{ animation: "motion-popup-in 220ms ease-out forwards" }}
          className="pointer-events-auto rounded-2xl border border-[#FBBF24]/45 bg-[#111416]/95 backdrop-blur-md shadow-2xl overflow-hidden"
        >
          <div className="p-3 flex items-center gap-3">
            {alert.thumbnail && (
              <img
                src={alert.thumbnail}
                alt={alert.cameraName}
                className="w-24 h-14 rounded-lg object-cover bg-black border border-[#2E3238] shrink-0"
              />
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#FBBF24] animate-pulse shrink-0" />
                  <span className="text-xs font-semibold text-[#EDEDF0] truncate">
                    {alert.cameraName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDismiss(alert.id)}
                  aria-label="Dismiss alert"
                  className="p-1 rounded-lg text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#FBBF24]">
                <Activity className="w-3 h-3 shrink-0" />
                <span>Motion detected</span>
                <span className="text-[#474F54]">•</span>
                <span className="text-[#8A9199] font-mono text-[10px]">
                  {formatAlertTime(alert.timestamp)}
                </span>
              </div>

              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onFocusCamera(alert.cameraId);
                    onDismiss(alert.id);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#13240d] hover:bg-[#48aa23]/25 border border-[#48aa23]/40 text-[11px] font-semibold text-[#48aa23] transition-colors"
                >
                  <Maximize2 className="w-3 h-3" />
                  Focus
                </button>
                {alert.thumbnail && (
                  <button
                    type="button"
                    onClick={() => onSaveSnapshot(alert)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191B1F] hover:bg-[#24272C] border border-[#2E3238] text-[11px] font-medium text-[#EDEDF0] transition-colors"
                  >
                    <Camera className="w-3 h-3 text-[#8A9199]" />
                    {alert.saved ? "Saved" : "Save"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
