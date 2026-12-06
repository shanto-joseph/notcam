import React from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  X,
  Settings,
  Volume2,
  VolumeX,
  FolderOpen,
  Download,
  Upload,
  Activity,
  Bell,
} from "lucide-react";

const SHORTCUTS = [
  { key: "Esc", desc: "Exit focus or close modal" },
  { key: "1–9", desc: "Focus camera 1–9" },
  { key: "M", desc: "Mute / Unmute all" },
  { key: "F11", desc: "Toggle fullscreen" },
];

export default function SettingsModal({
  isOpen,
  onClose,
  globalMuted,
  onToggleGlobalMuted,
  hasCameras,
  onImportClick,
  onExportClick,
  motionEnabled,
  onToggleMotion,
  motionSensitivity,
  onChangeSensitivity,
  motionSound,
  onToggleMotionSound,
}) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#2E3238] bg-[#191B1F] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2E3238] bg-[#111416]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#13240d] border border-[#48aa23]/35 flex items-center justify-center text-[#48aa23]">
              <Settings className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[#EDEDF0]">Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Audio */}
          <div className="rounded-xl border border-[#2E3238] bg-[#111416] p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {globalMuted ? (
                <VolumeX className="w-4 h-4 text-[#8A9199]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#48aa23]" />
              )}
              <div>
                <div className="text-xs font-semibold text-[#EDEDF0]">
                  Mute All Cameras
                </div>
                <div className="text-[11px] text-[#8A9199]">
                  Shortcut: <span className="font-mono text-[#EDEDF0]">M</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleGlobalMuted}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                globalMuted
                  ? "bg-[#13240d] border-[#48aa23]/40 text-[#48aa23]"
                  : "bg-[#24272C] border-[#2E3238] text-[#EDEDF0] hover:bg-[#2E3238]"
              }`}
            >
              {globalMuted ? "Muted" : "Unmuted"}
            </button>
          </div>

          {/* Motion Detection */}
          <div className="rounded-xl border border-[#2E3238] bg-[#111416] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Activity
                  className={`w-4 h-4 ${
                    motionEnabled ? "text-[#48aa23]" : "text-[#8A9199]"
                  }`}
                />
                <div>
                  <div className="text-xs font-semibold text-[#EDEDF0]">
                    Motion Detection
                  </div>
                  <div className="text-[11px] text-[#8A9199]">
                    Popup alerts on live movement
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMotion}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  motionEnabled
                    ? "bg-[#13240d] border-[#48aa23]/40 text-[#48aa23]"
                    : "bg-[#24272C] border-[#2E3238] text-[#8A9199] hover:text-[#EDEDF0]"
                }`}
              >
                {motionEnabled ? "On" : "Off"}
              </button>
            </div>

            {motionEnabled && (
              <div className="pt-2.5 border-t border-[#2E3238] flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#8A9199]">Sensitivity</span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0E0F] border border-[#2E3238]">
                  {["low", "medium", "high"].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => onChangeSensitivity(level)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                        motionSensitivity === level
                          ? "bg-[#13240d] text-[#48aa23] border border-[#48aa23]/40"
                          : "text-[#8A9199] hover:text-[#EDEDF0]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {motionEnabled && (
              <div className="pt-2.5 border-t border-[#2E3238] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[#8A9199]" />
                  <span className="text-[11px] text-[#8A9199]">Alert Sound</span>
                </div>
                <button
                  type="button"
                  onClick={onToggleMotionSound}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                    motionSound
                      ? "bg-[#13240d] border-[#48aa23]/40 text-[#48aa23]"
                      : "bg-[#24272C] border-[#2E3238] text-[#8A9199] hover:text-[#EDEDF0]"
                  }`}
                >
                  {motionSound ? "On" : "Off"}
                </button>
              </div>
            )}
          </div>

          {/* Media Folders */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A9199]">
              Media Folders
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  invoke("open_media_folder", { kind: "snapshots" }).catch(() => {})
                }
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#2E3238] bg-[#111416] hover:bg-[#24272C] text-xs font-medium text-[#EDEDF0] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#48aa23]" />
                Snapshots
              </button>
              <button
                type="button"
                onClick={() =>
                  invoke("open_media_folder", { kind: "recordings" }).catch(() => {})
                }
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#2E3238] bg-[#111416] hover:bg-[#24272C] text-xs font-medium text-[#EDEDF0] transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#48aa23]" />
                Recordings
              </button>
            </div>
          </div>

          {/* Camera Backup */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A9199]">
              Camera Backup
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onImportClick();
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#2E3238] bg-[#111416] hover:bg-[#24272C] text-xs font-medium text-[#EDEDF0] transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-[#8A9199]" />
                Import JSON
              </button>
              <button
                type="button"
                disabled={!hasCameras}
                onClick={onExportClick}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#2E3238] bg-[#111416] hover:bg-[#24272C] disabled:opacity-40 disabled:pointer-events-none text-xs font-medium text-[#EDEDF0] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#8A9199]" />
                Export JSON
              </button>
            </div>
          </div>

          {/* Keyboard Shortcuts */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A9199]">
              Keyboard Shortcuts
            </div>
            <div className="rounded-xl border border-[#2E3238] bg-[#111416] divide-y divide-[#2E3238]">
              {SHORTCUTS.map((item) => (
                <div
                  key={item.key}
                  className="px-3.5 py-2 flex items-center justify-between text-xs"
                >
                  <span className="text-[#8A9199]">{item.desc}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#191B1F] border border-[#2E3238] font-mono text-[11px] text-[#EDEDF0]">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#24272C] hover:bg-[#2E3238] border border-[#2E3238] text-[#EDEDF0] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
