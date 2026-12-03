import React from "react";
import CameraTile from "./CameraTile";

function getGridColsClass(layout, count) {
  if (layout === "1x1") return "grid-cols-1 grid-rows-1";
  if (layout === "2x2") return "grid-cols-2";
  if (layout === "3x3") return "grid-cols-3";
  if (layout === "4x4") return "grid-cols-4";

  // Auto layout
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-2";
  if (count <= 4) return "grid-cols-2";
  if (count <= 9) return "grid-cols-3";
  return "grid-cols-4";
}

export default function CameraGrid({
  cameras,
  baseUrl,
  layout,
  focusedId,
  globalMuted,
  onToggleFocus,
  onEdit,
  onDelete,
  onMove,
  onStatusChange,
}) {
  const focusedCam = focusedId ? cameras.find((c) => c.id === focusedId) : null;

  if (focusedCam) {
    return (
      <div className="w-full h-full p-3">
        <CameraTile
          key={focusedCam.id}
          camera={focusedCam}
          baseUrl={baseUrl}
          globalMuted={globalMuted}
          isFocused={true}
          canMoveLeft={false}
          canMoveRight={false}
          onToggleFocus={onToggleFocus}
          onEdit={onEdit}
          onDelete={onDelete}
          onMove={onMove}
          onStatusChange={onStatusChange}
        />
      </div>
    );
  }

  const colsClass = getGridColsClass(layout, cameras.length);

  return (
    <div
      className={`w-full h-full p-3 grid gap-3 auto-rows-fr overflow-y-auto ${colsClass}`}
    >
      {cameras.map((cam, idx) => (
        <CameraTile
          key={cam.id}
          camera={cam}
          baseUrl={baseUrl}
          globalMuted={globalMuted}
          isFocused={false}
          canMoveLeft={idx > 0}
          canMoveRight={idx < cameras.length - 1}
          onToggleFocus={onToggleFocus}
          onEdit={onEdit}
          onDelete={onDelete}
          onMove={onMove}
          onStatusChange={onStatusChange}
        />
      ))}
    </div>
  );
}
