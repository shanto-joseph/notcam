import React, { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Plus,
  Settings,
  LayoutGrid,
  ArrowLeft,
  Info,
} from "lucide-react";
import CameraGrid from "./components/CameraGrid";
import CameraModal from "./components/CameraModal";
import DeleteModal from "./components/DeleteModal";
import AboutModal from "./components/AboutModal";
import SettingsModal from "./components/SettingsModal";
import MotionPopup from "./components/MotionPopup";
import { playAlertChime } from "./lib/motionDetector";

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
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const importInputRef = useRef(null);

  const [motionEnabled, setMotionEnabled] = useState(() => {
    const saved = localStorage.getItem("notcam.motion.enabled");
    return saved === null ? true : saved === "true";
  });
  const [motionSensitivity, setMotionSensitivity] = useState(
    () => localStorage.getItem("notcam.motion.sensitivity") || "medium"
  );
  const [motionSound, setMotionSound] = useState(
    () => localStorage.getItem("notcam.motion.sound") === "true"
  );
  const [motionAlerts, setMotionAlerts] = useState([]);
  const alertTimersRef = useRef({});

  useEffect(() => {
    localStorage.setItem("notcam.motion.enabled", String(motionEnabled));
  }, [motionEnabled]);

  useEffect(() => {
    localStorage.setItem("notcam.motion.sensitivity", motionSensitivity);
  }, [motionSensitivity]);

  useEffect(() => {
    localStorage.setItem("notcam.motion.sound", String(motionSound));
  }, [motionSound]);

  useEffect(() => {
    return () => {
      Object.values(alertTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const dismissAlert = useCallback((id) => {
    if (alertTimersRef.current[id]) {
      clearTimeout(alertTimersRef.current[id]);
      delete alertTimersRef.current[id];
    }
    setMotionAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const scheduleAlertDismiss = useCallback(
    (id) => {
      if (alertTimersRef.current[id]) clearTimeout(alertTimersRef.current[id]);
      alertTimersRef.current[id] = setTimeout(() => {
        dismissAlert(id);
      }, 6000);
    },
    [dismissAlert]
  );

  const pauseAlertTimer = useCallback((id) => {
    if (alertTimersRef.current[id]) {
      clearTimeout(alertTimersRef.current[id]);
      delete alertTimersRef.current[id];
    }
  }, []);

  const handleMotionDetected = useCallback(
    ({ cameraId, cameraName, thumbnail, score, timestamp }) => {
      if (motionSound) {
        playAlertChime();
      }
      const id = `${cameraId}-${timestamp}`;
      setMotionAlerts((prev) => {
        const next = [
          { id, cameraId, cameraName, thumbnail, score, timestamp, saved: false },
          ...prev,
        ];
        if (next.length > 3) {
          const removed = next.slice(3);
          removed.forEach((r) => {
            if (alertTimersRef.current[r.id]) {
              clearTimeout(alertTimersRef.current[r.id]);
              delete alertTimersRef.current[r.id];
            }
          });
        }
        return next.slice(0, 3);
      });
      scheduleAlertDismiss(id);
    },
    [motionSound, scheduleAlertDismiss]
  );

  const handleSaveMotionSnapshot = useCallback(async (alert) => {
    if (!alert?.thumbnail) return;
    try {
      const res = await fetch(alert.thumbnail);
      const blob = await res.blob();
      const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
      const filename = `${alert.cameraName.replace(/[^a-z0-9]/gi, "_")}_motion_${alert.timestamp}.jpg`;
      await invoke("save_snapshot", { filename, bytes });
      setMotionAlerts((prev) =>
        prev.map((a) => (a.id === alert.id ? { ...a, saved: true } : a))
      );
    } catch (err) {
      console.error("Failed to save motion snapshot:", err);
    }
  }, []);

  // Reveal window only after dark UI has painted to avoid white startup flash
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      getCurrentWindow().show().catch(() => {});
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Global keyboard shortcuts (Esc, 1-9, M, F11)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
        return;
      }

      if (e.key === "Escape") {
        if (modalOpen) {
          setModalOpen(false);
        } else if (deletingCamera) {
          setDeletingCamera(null);
        } else if (aboutOpen) {
          setAboutOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (focusedId) {
          setFocusedId(null);
        }
        return;
      }

      if (e.key === "F11") {
        e.preventDefault();
        const win = getCurrentWindow();
        win.isFullscreen()
          .then((fs) => win.setFullscreen(!fs))
          .catch(() => {});
        return;
      }

      if (modalOpen || deletingCamera || aboutOpen || settingsOpen) return;

      if (e.key === "m" || e.key === "M") {
        setGlobalMuted((m) => !m);
      } else if (/^[1-9]$/.test(e.key)) {
        const targetCam = cameras[Number(e.key) - 1];
        if (targetCam) {
          setFocusedId((prev) => (prev === targetCam.id ? null : targetCam.id));
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, deletingCamera, aboutOpen, settingsOpen, focusedId, cameras]);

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

  const handleExportCameras = () => {
    if (cameras.length === 0) return;
    const payload = {
      version: "2.0.0",
      exportedAt: new Date().toISOString(),
      cameras: cameras.map(({ name, url, subUrl, protocol, enabled }) => ({
        name,
        url,
        subUrl: subUrl || null,
        protocol: protocol || "auto",
        enabled: enabled ?? true,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.download = `notcam-cameras-${new Date().toISOString().slice(0, 10)}.json`;
    link.href = URL.createObjectURL(blob);
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.cameras;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error("No cameras found in JSON file");
      }
      const updated = await invoke("import_cameras", { inputs: list });
      setCameras(updated);
    } catch (err) {
      alert(`Import failed: ${err}`);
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

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            aria-label="Settings"
            className="p-1.5 text-[#8A9199] hover:text-[#EDEDF0] transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            title="About notcam"
            aria-label="About notcam"
            className="p-1.5 text-[#8A9199] hover:text-[#EDEDF0] transition-colors"
          >
            <Info className="w-4 h-4" />
          </button>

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
            motionEnabled={motionEnabled}
            motionSensitivity={motionSensitivity}
            onMotionDetected={handleMotionDetected}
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

      <AboutModal
        isOpen={aboutOpen}
        onClose={() => setAboutOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        globalMuted={globalMuted}
        onToggleGlobalMuted={() => setGlobalMuted((m) => !m)}
        hasCameras={cameras.length > 0}
        onImportClick={() => importInputRef.current?.click()}
        onExportClick={handleExportCameras}
        motionEnabled={motionEnabled}
        onToggleMotion={() => setMotionEnabled((v) => !v)}
        motionSensitivity={motionSensitivity}
        onChangeSensitivity={setMotionSensitivity}
        motionSound={motionSound}
        onToggleMotionSound={() => setMotionSound((v) => !v)}
      />

      <MotionPopup
        alerts={motionAlerts}
        onFocusCamera={(camId) => setFocusedId(camId)}
        onSaveSnapshot={handleSaveMotionSnapshot}
        onDismiss={dismissAlert}
        onPauseTimer={pauseAlertTimer}
        onResumeTimer={scheduleAlertDismiss}
      />
    </div>
  );
}
