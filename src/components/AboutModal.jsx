import React from "react";
import { X, Info } from "lucide-react";

const STACK_CREDITS = [
  { name: "Tauri v2 & Rust", role: "Native desktop runtime & backend" },
  { name: "go2rtc", role: "WebRTC, MSE & MJPEG streaming engine" },
  { name: "React & Tailwind CSS", role: "User interface" },
  { name: "Lucide", role: "Icons" },
];

export default function AboutModal({ isOpen, onClose }) {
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
              <Info className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[#EDEDF0]">About notcam</h2>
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
        <div className="p-5 space-y-5">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.png"
              alt="notcam"
              className="w-12 h-12 rounded-xl object-contain bg-[#111416] border border-[#2E3238] p-1"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-[#EDEDF0]">
                  not<span className="text-[#48aa23]">cam</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#13240d] border border-[#48aa23]/35 text-[10px] font-semibold text-[#48aa23]">
                  v2.0.0
                </span>
              </div>
              <p className="text-xs text-[#8A9199] mt-0.5">
                Multi-camera RTSP, HTTP/MJPEG &amp; HLS desktop viewer
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#2E3238] bg-[#111416] p-3.5 space-y-1.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A9199]">
              Developed By
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#EDEDF0]">
                shanto-joseph
              </span>
              <a
                href="https://github.com/shanto-joseph/notcam"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-[#48aa23] hover:underline"
              >
                github.com/shanto-joseph/notcam
              </a>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A9199]">
              Built With &amp; Credits
            </div>
            <div className="rounded-xl border border-[#2E3238] bg-[#111416] divide-y divide-[#2E3238]">
              {STACK_CREDITS.map((item) => (
                <div
                  key={item.name}
                  className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <span className="font-medium text-[#EDEDF0]">{item.name}</span>
                  <span className="text-[#8A9199] text-right">{item.role}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#24272C] hover:bg-[#2E3238] border border-[#2E3238] text-[#EDEDF0] transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
