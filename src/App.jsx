import React, { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Plus,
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
  { id: "2+1", label: "2+1" },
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
      console.error("Failed to initialize notcam:", err);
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
    <div className="h-screen w-screen flex flex-col bg-[#0B0E0F] text-[#EDEDF0] overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 px-4 border-b border-[#2E3238] bg-[#111416] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {focusedId ? (
            <button
              type="button"
              onClick={() => setFocusedId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#24272C] hover:bg-[#2E3238] border border-[#2E3238] text-xs font-medium text-[#EDEDF0] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#48aa23]" />
              Back to Grid
            </button>
          ) : (
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="notcam"
                className="w-8 h-8 rounded-lg object-contain"
              />
              <span className="text-base font-bold tracking-tight text-[#EDEDF0]">
                not<span className="text-[#48aa23]">cam</span>
              </span>
            </div>
          )}

          {cameras.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#191B1F] border border-[#2E3238] text-[11px] font-medium text-[#8A9199]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#48aa23]" />
              <span className="text-[#EDEDF0]">{liveCount}</span>/{cameras.length} Live
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Grid Layout Switcher */}
          {!focusedId && cameras.length > 0 && (
            <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#0B0E0F] border border-[#2E3238]">
              <LayoutGrid className="w-3.5 h-3.5 text-[#474F54] ml-1.5 mr-1" />
              {LAYOUTS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    layout === l.id
                      ? "bg-[#13240d] text-[#48aa23] border border-[#48aa23]/40"
                      : "text-[#8A9199] hover:text-[#EDEDF0]"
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
              className="p-2 rounded-xl border border-[#2E3238] bg-[#191B1F] hover:bg-[#24272C] text-[#EDEDF0] transition-colors"
            >
              {globalMuted ? (
                <VolumeX className="w-4 h-4 text-[#8A9199]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#48aa23]" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingCamera(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#48aa23] hover:bg-[#52bc2a] text-[#050d03] text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Add Camera
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 min-h-0 relative">
        {cameras.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-6 text-center">
            <img
              src="/logo.png"
              alt="notcam"
              className="w-16 h-16 rounded-2xl object-contain mb-4"
            />
            <h1 className="text-lg font-semibold text-[#EDEDF0]">
              No cameras added yet
            </h1>
            <p className="mt-1.5 text-sm text-[#8A9199] max-w-md">
              Add your local or public IP cameras via RTSP, HTTP/MJPEG, or HLS
              to view them smoothly in a multi-camera grid.
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingCamera(null);
                setModalOpen(true);
              }}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#48aa23] hover:bg-[#52bc2a] text-[#050d03] text-sm font-bold transition-colors"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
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
