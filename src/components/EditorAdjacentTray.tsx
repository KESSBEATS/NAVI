import React, { useState } from "react";
import {
  Camera,
  Check,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  TOOL_LABELS,
  WAYPOINT_PRESETS,
  type EditorTool,
  type Marker,
  type MarkerType,
} from "../types/navishop";
import { compressImageFile } from "../utils/geometry";
import { ToolPreview } from "./MarkersOverlay";

interface EditorAdjacentTrayProps {
  tool: EditorTool;
  selected: Marker | null;
  undoCount: number;
  hasCustomImage: boolean;
  hasDefaultImage: boolean;
  canDeleteStep: boolean;
  onSelectTool: (t: EditorTool) => void;
  onAddMarkerAtCenter: (t: MarkerType) => void;
  onUpdateMarker: (id: string, patch: Partial<Marker>) => void;
  onDeleteMarker: (id: string) => void;
  onDoneSelecting: () => void;
  onUndo: () => void;
  onReplaceImage: (dataUrl: string) => void;
  onRestoreImage: () => void;
  onDeleteStep: () => void;
}

const ELEMENT_TYPES: MarkerType[] = [
  "arrow",
  "long-arrow",
  "waypoint",
  "entrance",
  "no-entry",
  "free-arrow",
];

export function EditorAdjacentTray({
  tool,
  selected,
  undoCount,
  hasCustomImage,
  hasDefaultImage,
  canDeleteStep,
  onSelectTool,
  onAddMarkerAtCenter,
  onUpdateMarker,
  onDeleteMarker,
  onDoneSelecting,
  onUndo,
  onReplaceImage,
  onRestoreImage,
  onDeleteStep,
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

  if (selected) {
    const currentScale = selected.scale ?? 1;
    const changeScale = (delta: number) => {
      const next = Number(
        Math.min(2.2, Math.max(0.5, currentScale + delta)).toFixed(2)
      );
      onUpdateMarker(selected.id, { scale: next });
    };
    const deg = ((Math.round(selected.rotation) % 360) + 360) % 360;

    return (
      <section
        aria-label="עריכת אלמנט נבחר"
        className="shrink-0 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-[#0F172A]">
              עריכת {TOOL_LABELS[selected.type]}
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 px-1 py-0.5">
              <button
                type="button"
                aria-label="הקטן אלמנט"
                onClick={() => changeScale(-0.15)}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-slate-800 hover:bg-slate-50"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-[38px] text-center text-xs font-bold tabular-nums text-slate-700">
                {Math.round(currentScale * 100)}%
              </span>
              <button
                type="button"
                aria-label="הגדל אלמנט"
                onClick={() => changeScale(0.15)}
                className="flex h-8 w-8 items-center justify-center rounded-md bg-white text-slate-800 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDeleteMarker(selected.id)}
              className="flex min-h-[36px] items-center gap-1 rounded-lg bg-[#B91C1C] px-2.5 text-xs font-bold text-white hover:bg-red-800"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>מחק</span>
            </button>
            <button
              type="button"
              onClick={onDoneSelecting}
              className="flex min-h-[36px] items-center gap-1 rounded-lg bg-[#15803D] px-3 text-xs font-extrabold text-white hover:bg-green-800"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>סיום</span>
            </button>
          </div>
        </div>

        {(selected.type === "arrow" || selected.type === "long-arrow") && (
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
            <div className="flex min-w-[170px] flex-1 items-center gap-2">
              <span className="text-xs font-bold text-slate-600">זווית</span>
              <input
                aria-label="זווית חץ"
                type="range"
                dir="ltr"
                min={0}
                max={359}
                value={deg}
                onChange={(e) =>
                  onUpdateMarker(selected.id, { rotation: Number(e.target.value) })
                }
                className="h-2 flex-1 cursor-pointer accent-[#15803D]"
              />
              <span className="w-9 text-left text-xs font-bold tabular-nums text-slate-600">
                {deg}°
              </span>
            </div>
            <div className="flex items-center gap-1">
              {[
                { label: "ישר", val: 0 },
                { label: "ימין", val: 90 },
                { label: "מטה", val: 180 },
                { label: "שמאל", val: 270 },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => onUpdateMarker(selected.id, { rotation: o.val })}
                  className={`min-h-[32px] rounded-lg border px-2 text-xs font-bold ${
                    deg === o.val
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {selected.type === "waypoint" && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
            {WAYPOINT_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onUpdateMarker(selected.id, { text: p })}
                className={`min-h-[32px] rounded-lg border px-2 text-xs font-bold ${
                  selected.text === p
                    ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {p}
              </button>
            ))}
            <input
              aria-label="טקסט נקודת ציון"
              value={selected.text ?? ""}
              maxLength={60}
              onChange={(e) =>
                onUpdateMarker(selected.id, { text: e.target.value })
              }
              className="min-h-[34px] min-w-[140px] flex-1 rounded-lg border border-slate-300 px-2.5 text-xs font-bold"
            />
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="כלי עריכה לתמונה"
      className="shrink-0 rounded-2xl border border-slate-200 bg-white px-2.5 py-2"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {ELEMENT_TYPES.map((t) => {
          const isFreeActive = t === "free-arrow" && tool === "free-arrow";
          return (
            <button
              key={t}
              type="button"
              onClick={() => {
                if (t === "free-arrow") {
                  onSelectTool(isFreeActive ? "select" : "free-arrow");
                } else {
                  onAddMarkerAtCenter(t);
                }
              }}
              aria-pressed={isFreeActive}
              className="flex shrink-0 flex-col items-center rounded-xl px-1.5 py-1 text-center hover:bg-slate-50"
            >
              <ToolPreview type={t} active={isFreeActive} />
              <span
                className={`mt-0.5 whitespace-nowrap text-[11px] font-bold leading-tight ${
                  isFreeActive ? "text-[#15803D]" : "text-slate-700"
                }`}
              >
                {TOOL_LABELS[t]}
              </span>
            </button>
          );
        })}

        <div className="mx-1 h-10 w-px shrink-0 bg-slate-200" aria-hidden="true" />

        <div className="flex shrink-0 items-center gap-1.5">
          <label className="flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-[#0F172A] hover:bg-slate-100">
            <Camera className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>{uploading ? "טוען…" : "החלף תמונה"}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="sr-only"
              disabled={uploading}
            />
          </label>

          {hasCustomImage && hasDefaultImage && (
            <button
              type="button"
              onClick={onRestoreImage}
              className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>תמונת מקור</span>
            </button>
          )}

          {undoCount > 0 && (
            <button
              type="button"
              onClick={onUndo}
              className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>בטל</span>
            </button>
          )}

          {canDeleteStep && (
            <button
              type="button"
              onClick={onDeleteStep}
              className="flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl border border-red-200 bg-red-50/70 px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>מחק שלב</span>
            </button>
          )}
        </div>
      </div>

      {uploadError && (
        <p role="alert" className="mt-1 text-xs font-bold text-[#B91C1C]">
          {uploadError}
        </p>
      )}
    </section>
  );
}
