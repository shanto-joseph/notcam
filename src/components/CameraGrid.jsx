import React from "react";
import CameraTile from "./CameraTile";

function getGridClass(layout, count) {
  if (layout === "1x1") return "grid-cols-1 grid-rows-1";
  if (layout === "2+1") return "grid-cols-2 grid-rows-2";
  if (layout === "2x2") return "grid-cols-2 grid-rows-2";
  if (layout === "3x3") return "grid-cols-3 auto-rows-fr";
  if (layout === "4x4") return "grid-cols-4 auto-rows-fr";

  // Auto layout
  if (count <= 1) return "grid-cols-1 grid-rows-1";
  if (count === 2) return "grid-cols-2 grid-rows-1";
  if (count === 3) return "grid-cols-2 grid-rows-2"; // 2 on top, 1 on bottom
  if (count === 4) return "grid-cols-2 grid-rows-2"; // 2 on top, 2 on bottom
  if (count <= 6) return "grid-cols-3 grid-rows-2";
  if (count <= 9) return "grid-cols-3 auto-rows-fr";
  return "grid-cols-4 auto-rows-fr";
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
  motionEnabled,
  motionSensitivity,
  onMotionDetected,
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
          motionEnabled={motionEnabled}
          motionSensitivity={motionSensitivity}
          onMotionDetected={onMotionDetected}
        />
      </div>
    );
  }

  const gridClass = getGridClass(layout, cameras.length);
  const isTwoPlusOne =
    layout === "2+1" || (layout === "auto" && cameras.length === 3);

  return (
    <div
      className={`w-full h-full p-3 grid gap-3 overflow-y-auto ${gridClass}`}
    >
      {cameras.map((cam, idx) => {
        const spanBottom = isTwoPlusOne && idx === 2 ? "col-span-2" : "";
        return (
          <div key={cam.id} className={`min-h-0 min-w-0 ${spanBottom}`}>
            <CameraTile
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
              motionEnabled={motionEnabled}
              motionSensitivity={motionSensitivity}
              onMotionDetected={onMotionDetected}
            />
          </div>
        );
      })}
    </div>
  );
}
