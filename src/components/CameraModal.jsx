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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#2E3238] bg-[#191B1F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2E3238] bg-[#111416]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#0D2A08] border border-[#53C028]/40 flex items-center justify-center text-[#53C028]">
              <Video className="w-4 h-4" />
            </div>
            <h2 className="text-base font-semibold text-[#EDEDF0]">
              {camera ? "Edit Camera" : "Add Camera"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#F87171]/40 bg-[#F87171]/10 px-3.5 py-2.5 text-xs text-[#F87171]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#8A9199] mb-1.5">
              Camera Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Front Door, Backyard, Office"
              autoFocus
              className="w-full rounded-xl border border-[#2E3238] bg-[#0B0E0F] px-3.5 py-2.5 text-sm text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8A9199] mb-1.5">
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
                      ? "bg-[#0D2A08] border-[#53C028]/60 text-[#53C028]"
                      : "bg-[#111416] border-[#2E3238] text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-[#8A9199]">
                Stream URL
              </label>
              <button
                type="button"
                onClick={() => setShowCredHelper(!showCredHelper)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#53C028] hover:text-[#62D435] transition-colors"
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
              className="w-full rounded-xl border border-[#2E3238] bg-[#0B0E0F] px-3.5 py-2.5 text-sm font-mono text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028] transition-colors"
            />
            <p className="mt-1.5 text-[11px] text-[#8A9199]">
              Supports local &amp; public URLs, including <code className="text-[#EDEDF0]">@</code> in email usernames.
            </p>
          </div>

          {showCredHelper && (
            <div className="rounded-xl border border-[#2E3238] bg-[#111416] p-3.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={credHost}
                  onChange={(e) => setCredHost(e.target.value)}
                  placeholder="IP:Port (e.g. 192.168.0.16:554)"
                  className="rounded-lg border border-[#2E3238] bg-[#0B0E0F] px-2.5 py-1.5 text-xs text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028]"
                />
                <input
                  type="text"
                  value={credPath}
                  onChange={(e) => setCredPath(e.target.value)}
                  placeholder="Path (e.g. /stream1)"
                  className="rounded-lg border border-[#2E3238] bg-[#0B0E0F] px-2.5 py-1.5 text-xs text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028]"
                />
                <input
                  type="text"
                  value={credUser}
                  onChange={(e) => setCredUser(e.target.value)}
                  placeholder="Username"
                  className="rounded-lg border border-[#2E3238] bg-[#0B0E0F] px-2.5 py-1.5 text-xs text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028]"
                />
                <input
                  type="password"
                  value={credPass}
                  onChange={(e) => setCredPass(e.target.value)}
                  placeholder="Password"
                  className="rounded-lg border border-[#2E3238] bg-[#0B0E0F] px-2.5 py-1.5 text-xs text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028]"
                />
              </div>
              <button
                type="button"
                onClick={applyCredBuilder}
                className="w-full py-1.5 rounded-lg bg-[#24272C] hover:bg-[#2E3238] text-xs font-medium text-[#EDEDF0] transition-colors"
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
              className="flex items-center gap-1.5 text-xs text-[#8A9199] hover:text-[#EDEDF0] transition-colors"
            >
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              Advanced Options (Sub-stream &amp; Status)
            </button>

            {showAdvanced && (
              <div className="mt-2.5 space-y-3 rounded-xl border border-[#2E3238] bg-[#111416] p-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#8A9199] mb-1">
                    Low-Res Sub-stream URL <span className="text-[#474F54]">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={subUrl}
                    onChange={(e) => setSubUrl(e.target.value)}
                    placeholder="rtsp://.../stream2 (used in multi-cam grid to save CPU)"
                    className="w-full rounded-lg border border-[#2E3238] bg-[#0B0E0F] px-3 py-2 text-xs font-mono text-[#EDEDF0] placeholder-[#474F54] focus:outline-none focus:border-[#53C028]"
                  />
                </div>
                <label className="flex items-center justify-between cursor-pointer select-none">
                  <span className="text-xs text-[#EDEDF0]">Camera enabled</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => setEnabled((v) => !v)}
                    className={`relative w-9 h-5 rounded-full border transition-colors ${
                      enabled
                        ? "bg-[#53C028] border-[#53C028]"
                        : "bg-[#24272C] border-[#2E3238]"
                    }`}
                  >
                    <span
                      className={`block w-3.5 h-3.5 rounded-full transition-transform ${
                        enabled
                          ? "translate-x-4.5 bg-[#030F03]"
                          : "translate-x-0.5 bg-[#8A9199]"
                      }`}
                    />
                  </button>
                </label>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#2E3238]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#8A9199] hover:text-[#EDEDF0] hover:bg-[#24272C] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#53C028] hover:bg-[#62D435] disabled:opacity-50 text-[#030F03] transition-colors shadow-[0_0_18px_rgba(83,192,40,0.28)]"
            >
              {saving ? "Saving..." : camera ? "Save Changes" : "Add Camera"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
