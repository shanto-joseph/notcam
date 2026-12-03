import React, { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Plus,
  Video,
  Volume2,
  VolumeX,
  LayoutGrid,
  ArrowLeft,
} from "lucide-react";
import CameraGrid from "./components/CameraGrid";
import CameraModal from "./components/CameraModal";
import DeleteModal from "./components/DeleteModal";

const LAYOUTS = [
  { id: "auto", label: "Auto" },
  { id: "1x1", label: "1×1" },
  { id: "2x2", label: "2×2" },
  { id: "3x3", label: "3×3" },
  { id: "4x4", label: "4×4" },
];

export default function App() {
  const [cameras, setCameras] = useState([]);
  const [baseUrl, setBaseUrl] = useState("");
  const [layout, setLayout] = useState("auto");
  const [focusedId, setFocusedId] = useState(null);
  const [globalMuted, setGlobalMuted] = useState(true);
  const [statuses, setStatuses] = useState({});

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCamera, setEditingCamera] = useState(null);
  const [deletingCamera, setDeletingCamera] = useState(null);

  const loadInitial = useCallback(async () => {
    try {
      const [url, list] = await Promise.all([
        invoke("get_stream_base_url"),
        invoke("list_cameras"),
      ]);
      setBaseUrl(url);
      setCameras(list);
    } catch (err) {
      console.error("Failed to initialize xcam:", err);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleStatusChange = useCallback((id, status) => {
    setStatuses((prev) => {
      if (prev[id] === status) return prev;
      return { ...prev, [id]: status };
    });
  }, []);

  const handleSaveCamera = async (input) => {
    if (editingCamera) {
      const updated = await invoke("update_camera", {
        id: editingCamera.id,
        input,
      });
      setCameras((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
    } else {
      const created = await invoke("add_camera", { input });
      setCameras((prev) => [...prev, created]);
    }
  };

  const handleDeleteCamera = async (cam) => {
    await invoke("delete_camera", { id: cam.id });
    setCameras((prev) => prev.filter((c) => c.id !== cam.id));
    if (focusedId === cam.id) setFocusedId(null);
    setDeletingCamera(null);
  };

  const handleMoveCamera = async (id, delta) => {
    const idx = cameras.findIndex((c) => c.id === id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= cameras.length) return;

    const next = [...cameras];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setCameras(next);

    try {
      await invoke("reorder_cameras", {
        orderedIds: next.map((c) => c.id),
      });
    } catch (err) {
      console.error("Failed to persist order:", err);
    }
  };

  const liveCount = cameras.filter((c) => statuses[c.id] === "live").length;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#090b10] text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 px-4 border-b border-slate-800/80 bg-[#0d1018]/90 backdrop-blur-md flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {focusedId ? (
            <button
              type="button"
              onClick={() => setFocusedId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Grid
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <Video className="w-4 h-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                xcam
              </span>
            </div>
          )}

          {cameras.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-medium text-slate-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {liveCount}/{cameras.length} Live
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Grid Layout Switcher */}
          {!focusedId && cameras.length > 0 && (
            <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#090b10] border border-slate-800/90">
              <LayoutGrid className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1" />
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    layout === l.id
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}

          {cameras.length > 0 && (
            <button
              type="button"
              onClick={() => setGlobalMuted((m) => !m)}
              title={globalMuted ? "Unmute All" : "Mute All"}
              className="p-2 rounded-xl border border-slate-800 bg-slate-900/70 hover:bg-slate-800 text-slate-300 transition-colors"
            >
              {globalMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4 text-sky-400" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingCamera(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors shadow-lg shadow-sky-500/20"
          >
            <Plus className="w-4 h-4" />
            Add Camera
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 relative">
        {cameras.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-4">
              <Video className="w-8 h-8" />
            </div>
            <h1 className="text-lg font-semibold text-white">
              No cameras added yet
            </h1>
            <p className="mt-1.5 text-sm text-slate-400 max-w-md">
              Add your local or public IP cameras via RTSP, HTTP/MJPEG, or HLS
              to view them smoothly in a multi-camera grid.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingCamera(null);
                setModalOpen(true);
              }}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold transition-colors shadow-lg shadow-sky-500/20"
            >
              <Plus className="w-4 h-4" />
              Add Your First Camera
            </button>
          </div>
        ) : (
          <CameraGrid
            cameras={cameras}
            baseUrl={baseUrl}
            layout={layout}
            focusedId={focusedId}
            globalMuted={globalMuted}
            onToggleFocus={(id) =>
              setFocusedId((prev) => (prev === id ? null : id))
            }
            onEdit={(cam) => {
              setEditingCamera(cam);
              setModalOpen(true);
            }}
            onDelete={(cam) => setDeletingCamera(cam)}
            onMove={handleMoveCamera}
            onStatusChange={handleStatusChange}
          />
        )}
      </main>

      {/* Modals */}
      <CameraModal
        isOpen={modalOpen}
        camera={editingCamera}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveCamera}
      />

      <DeleteModal
        camera={deletingCamera}
        onClose={() => setDeletingCamera(null)}
        onConfirm={handleDeleteCamera}
      />
    </div>
  );
}
