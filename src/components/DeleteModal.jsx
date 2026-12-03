import React from "react";
import { Trash2, X } from "lucide-react";

export default function DeleteModal({ camera, onClose, onConfirm }) {
  if (!camera) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#2E3238] bg-[#191B1F] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2E3238] bg-[#111416]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F87171]/15 border border-[#F87171]/35 flex items-center justify-center text-[#F87171]">
              <Trash2 className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[#EDEDF0]">Delete Camera</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          <p className="text-sm text-[#EDEDF0]">
            Are you sure you want to remove{" "}
            <span className="font-semibold text-white">{camera.name}</span>?
          </p>
          <p className="mt-1.5 text-xs text-[#8A9199] font-mono truncate">{camera.url}</p>

          <div className="flex items-center justify-end gap-2.5 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm(camera)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#F87171] hover:bg-[#ef4444] text-[#0B0E0F] transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
