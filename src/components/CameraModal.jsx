import React, { useEffect, useState } from "react";
import { X, Video, KeyRound, ChevronDown, ChevronUp } from "lucide-react";

const PROTOCOLS = [
  { id: "auto", label: "Auto", placeholder: "rtsp://user:pass@192.168.0.16:554/stream1" },
  { id: "rtsp", label: "RTSP", placeholder: "rtsp://user:pass@192.168.0.16:554/stream1" },
  { id: "http", label: "HTTP / MJPEG", placeholder: "http://192.168.0.20:8080/video" },
  { id: "hls", label: "HLS (.m3u8)", placeholder: "https://example.com/live/stream.m3u8" },
];

export default function CameraModal({ isOpen, camera, onClose, onSave }) {
  const [name, setName] = useState("");
  const [protocol, setProtocol] = useState("auto");
  const [url, setUrl] = useState("");
  const [subUrl, setSubUrl] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Optional credential helper state
  const [showCredHelper, setShowCredHelper] = useState(false);
  const [credHost, setCredHost] = useState("");
  const [credUser, setCredUser] = useState("");
  const [credPass, setCredPass] = useState("");
  const [credPath, setCredPath] = useState("/stream1");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setSaving(false);
    setShowCredHelper(false);
    if (camera) {
      setName(camera.name || "");
      setProtocol(camera.protocol || "auto");
      setUrl(camera.url || "");
      setSubUrl(camera.subUrl || "");
      setEnabled(camera.enabled ?? true);
      setShowAdvanced(Boolean(camera.subUrl));
    } else {
      setName("");
      setProtocol("auto");
      setUrl("");
      setSubUrl("");
      setEnabled(true);
      setShowAdvanced(false);
    }
  }, [isOpen, camera]);

  if (!isOpen) return null;

  const activeProto = PROTOCOLS.find((p) => p.id === protocol) || PROTOCOLS[0];

  const applyCredBuilder = () => {
    const scheme = protocol === "http" ? "http" : protocol === "hls" ? "https" : "rtsp";
    const host = credHost.trim();
    if (!host) return;
    const path = credPath.trim().startsWith("/") ? credPath.trim() : `/${credPath.trim()}`;
    const auth = credUser.trim()
      ? `${credUser.trim()}${credPass ? `:${credPass}` : ""}@`
      : "";
    setUrl(`${scheme}://${auth}${host}${path}`);
    setShowCredHelper(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter a camera name.");
      return;
    }
    if (!url.trim()) {
      setError("Please enter a stream URL.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        url: url.trim(),
        subUrl: subUrl.trim() || null,
        protocol,
        enabled,
      });
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : err?.message || "Failed to save camera.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#11151f] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
              <Video className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-slate-100">
              {camera ? "Edit Camera" : "Add Camera"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Camera Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Front Door, Backyard, Office"
              autoFocus
              className="w-full rounded-xl border border-slate-700/80 bg-[#0b0e16] px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Stream Type
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {PROTOCOLS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProtocol(p.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border transition-all ${
                    protocol === p.id
                      ? "bg-sky-500/15 border-sky-500/60 text-sky-300"
                      : "bg-[#0b0e16] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-slate-300">
                Stream URL
              </label>
              <button
                type="button"
                onClick={() => setShowCredHelper(!showCredHelper)}
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 transition-colors"
              >
                <KeyRound className="w-3 h-3" />
                {showCredHelper ? "Hide Builder" : "URL Builder"}
              </button>
            </div>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={activeProto.placeholder}
              className="w-full rounded-xl border border-slate-700/80 bg-[#0b0e16] px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Supports local &amp; public URLs, including <code className="text-slate-400">@</code> in email usernames.
            </p>
          </div>

          {showCredHelper && (
            <div className="rounded-xl border border-slate-800 bg-[#0b0e16] p-3.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={credHost}
                  onChange={(e) => setCredHost(e.target.value)}
                  placeholder="IP:Port (e.g. 192.168.0.16:554)"
                  className="rounded-lg border border-slate-700/80 bg-[#11151f] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <input
                  type="text"
                  value={credPath}
                  onChange={(e) => setCredPath(e.target.value)}
                  placeholder="Path (e.g. /stream1)"
                  className="rounded-lg border border-slate-700/80 bg-[#11151f] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <input
                  type="text"
                  value={credUser}
                  onChange={(e) => setCredUser(e.target.value)}
                  placeholder="Username"
                  className="rounded-lg border border-slate-700/80 bg-[#11151f] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
                <input
                  type="password"
                  value={credPass}
                  onChange={(e) => setCredPass(e.target.value)}
                  placeholder="Password"
                  className="rounded-lg border border-slate-700/80 bg-[#11151f] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={applyCredBuilder}
                className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors"
              >
                Apply to Stream URL
              </button>
            </div>
          )}

          {/* Advanced / Low-res Sub-stream */}
          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 transition-colors"
            >
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              Advanced Options (Sub-stream &amp; Status)
            </button>

            {showAdvanced && (
              <div className="mt-2.5 space-y-3 rounded-xl border border-slate-800/80 bg-[#0b0e16] p-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Low-Res Sub-stream URL <span className="text-slate-500">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={subUrl}
                    onChange={(e) => setSubUrl(e.target.value)}
                    placeholder="rtsp://.../stream2 (used in multi-cam grid to save CPU)"
                    className="w-full rounded-lg border border-slate-700/80 bg-[#11151f] px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-sky-500 focus:ring-sky-500"
                  />
                  <span className="text-xs text-slate-300">Camera enabled</span>
                </label>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 transition-colors shadow-lg shadow-sky-500/20"
            >
              {saving ? "Saving..." : camera ? "Save Changes" : "Add Camera"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
