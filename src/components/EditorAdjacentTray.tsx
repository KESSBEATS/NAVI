import React, { useState } from "react";
import { Camera, Minus, Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import {
  TOOL_LABELS,
  WAYPOINT_PRESETS,
  type Marker,
  type MarkerType,
} from "../types/navishop";
import { compressImageFile } from "../utils/geometry";
import { ToolPreview } from "./MarkersOverlay";

interface EditorAdjacentTrayProps {
  tool: MarkerType;
  selected: Marker | null;
  undoCount: number;
  hasCustomImage: boolean;
  onSelectTool: (t: MarkerType) => void;
  onAddMarkerAtCenter: (t: MarkerType) => void;
  onUpdateMarker: (id: string, patch: Partial<Marker>) => void;
  onDeleteMarker: (id: string) => void;
  onUndo: () => void;
  onReplaceImage: (dataUrl: string) => void;
  onRestoreImage: () => void;
}

export function EditorAdjacentTray({
  tool,
  selected,
  undoCount,
  hasCustomImage,
  onSelectTool,
  onAddMarkerAtCenter,
  onUpdateMarker,
  onDeleteMarker,
  onUndo,
  onReplaceImage,
  onRestoreImage,
}: EditorAdjacentTrayProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file);
      onReplaceImage(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "שגיאה בטעינה");
    } finally {
      setUploading(false);
    }
  };

  const currentScale = selected?.scale ?? 1;
  const changeScale = (delta: number) => {
    if (!selected) return;
    const next = Number(
      Math.min(2.2, Math.max(0.5, currentScale + delta)).toFixed(2)
    );
    onUpdateMarker(selected.id, { scale: next });
  };

  return (
    <aside
      aria-label="אלמנטים ליד התמונה"
      className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3"
    >
      {/* 6 Elements right next to the photo */}
      <div>
        <p className="mb-2 text-xs font-bold text-slate-600">
          אלמנטים (לחיצה מוסיפה או בוחרת)
        </p>
        <div className="grid grid-cols-6 gap-1.5 md:grid-cols-2">
          {(
            [
              "arrow",
              "long-arrow",
              "waypoint",
              "entrance",
              "no-entry",
              "free-arrow",
            ] as MarkerType[]
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                onSelectTool(t);
                if (t !== "free-arrow") {
                  onAddMarkerAtCenter(t);
                }
              }}
              aria-pressed={tool === t}
              className="flex flex-col items-center text-center"
            >
              <ToolPreview type={t} active={tool === t} />
              <span
                className={`mt-1 text-[11px] font-bold leading-tight ${
                  tool === t ? "text-[#15803D]" : "text-slate-700"
                }`}
              >
                {TOOL_LABELS[t]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Selected Element Quick Resize / Edit */}
      {selected && (
        <div className="space-y-2.5 border-t border-slate-100 pt-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#0F172A]">
              {TOOL_LABELS[selected.type]}
            </span>
            <button
              type="button"
              onClick={() => onDeleteMarker(selected.id)}
              className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[#B91C1C] px-2 text-xs font-bold text-white"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              מחק
            </button>
          </div>

          {/* Resize controls */}
          <div className="flex items-center justify-between gap-1.5 rounded-xl bg-slate-50 p-1.5">
            <span className="px-1 text-xs font-bold text-slate-600">גודל</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="הקטן אלמנט"
                onClick={() => changeScale(-0.15)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="min-w-[40px] text-center text-xs font-bold tabular-nums text-slate-700">
                {Math.round(currentScale * 100)}%
              </span>
              <button
                type="button"
                aria-label="הגדל אלמנט"
                onClick={() => changeScale(0.15)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {(selected.type === "arrow" || selected.type === "long-arrow") && (
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: "ישר", deg: 0 },
                { label: "ימין", deg: 90 },
                { label: "שמאל", deg: 270 },
                { label: "מטה", deg: 180 },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => onUpdateMarker(selected.id, { rotation: o.deg })}
                  className={`min-h-[34px] rounded-lg border text-xs font-bold ${
                    selected.rotation === o.deg
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          )}

          {selected.type === "waypoint" && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1">
                {WAYPOINT_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdateMarker(selected.id, { text: p })}
                    className={`min-h-[32px] rounded-lg border px-1.5 text-[11px] font-bold ${
                      selected.text === p
                        ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <input
                aria-label="טקסט נקודת ציון"
                value={selected.text ?? ""}
                maxLength={60}
                onChange={(e) =>
                  onUpdateMarker(selected.id, { text: e.target.value })
                }
                className="min-h-[36px] w-full rounded-lg border border-slate-300 px-2 text-xs font-bold"
              />
            </div>
          )}
        </div>
      )}

      {/* Photo Snap / Upload + Undo */}
      <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
        <label className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-[#0F172A] hover:bg-slate-100">
          <Camera className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
          <span>{uploading ? "טוען…" : "צלם / החלף תמונה"}</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="sr-only"
            disabled={uploading}
          />
        </label>
        {hasCustomImage && (
          <button
            type="button"
            onClick={onRestoreImage}
            className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            החזר תמונת מקור
          </button>
        )}
        {undoCount > 0 && (
          <button
            type="button"
            onClick={onUndo}
            className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            בטל אחרון
          </button>
        )}
        {uploadError && (
          <p role="alert" className="text-xs font-bold text-[#B91C1C]">
            {uploadError}
          </p>
        )}
      </div>
    </aside>
  );
}
