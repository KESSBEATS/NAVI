import React from "react";
import type { Marker, MarkerType, Pt } from "../types/navishop";
import { freeArrowParts } from "../utils/geometry";

const CALM_GREEN = "#15803D";
const CALM_RED = "#B91C1C";

export function FreeArrowSvg({
  points,
  aspect,
  scale = 1,
  selected,
  editing,
  onSelect,
}: {
  points: Pt[];
  aspect: number;
  scale?: number;
  selected?: boolean;
  editing?: boolean;
  onSelect?: (e: React.PointerEvent) => void;
}) {
  const s = Math.min(2.2, Math.max(0.5, scale));
  const parts = freeArrowParts(points, aspect, s);
  if (!parts) return null;
  const shaftD = parts.shaft
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
  const headPts = parts.head
    .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
    .join(" ");
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));

  const greenWidth = 5.5 * s;
  const outlineWidth = greenWidth + 3;

  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden={!editing}
      role={editing ? undefined : "img"}
    >
      {selected && (
        <rect
          x={Math.max(0, minX - 2.5)}
          y={Math.max(0, minY - 2.5)}
          width={Math.min(100, maxX - minX + 5)}
          height={Math.min(100, maxY - minY + 5)}
          fill="none"
          stroke="#1D4ED8"
          strokeWidth={1.5}
          strokeDasharray="3 2.5"
          rx={1.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {editing && (
        <path
          d={shaftD}
          fill="none"
          stroke="rgba(255,255,255,0)"
          strokeWidth={24}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ pointerEvents: "stroke", cursor: "grab" }}
          onPointerDown={onSelect}
        />
      )}
      <path
        d={shaftD}
        fill="none"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth={outlineWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={shaftD}
        fill="none"
        stroke={CALM_GREEN}
        strokeOpacity={0.92}
        strokeWidth={greenWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.24))" }}
      />
      <polygon
        points={headPts}
        fill={CALM_GREEN}
        fillOpacity={0.94}
        stroke="rgba(255,255,255,0.92)"
        strokeWidth={1.8}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.24))" }}
      />
      {editing && (
        <polygon
          points={headPts}
          fill="rgba(255,255,255,0)"
          stroke="rgba(255,255,255,0)"
          style={{ pointerEvents: "all", cursor: "grab" }}
          onPointerDown={onSelect}
        />
      )}
    </svg>
  );
}

export function MarkerView({
  marker,
  editing,
  selected,
  onSelect,
  onStartResize,
}: {
  marker: Marker;
  editing: boolean;
  selected: boolean;
  onSelect?: (e: React.PointerEvent) => void;
  onStartResize?: (e: React.PointerEvent) => void;
}) {
  const s = Math.min(2.2, Math.max(0.5, marker.scale ?? 1));

  if (marker.type === "free-arrow") {
    return null;
  }

  const wrap: React.CSSProperties = {
    left: `${marker.x}%`,
    top: `${marker.y}%`,
    transform: `translate(-50%, -50%) scale(${s}) rotate(${marker.rotation}deg)`,
  };

  const resizeCorner =
    editing && selected ? (
      <button
        type="button"
        aria-label="גרור לשינוי גודל"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onStartResize?.(e);
        }}
        onClick={(e) => e.stopPropagation()}
        style={{ touchAction: "none" }}
        className="absolute -bottom-3 -left-3 z-40 flex h-7 w-7 cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-[#1D4ED8] text-[10px] font-bold text-white shadow"
      >
        ⤢
      </button>
    ) : null;

  if (marker.type === "waypoint") {
    const bg = marker.color === "dark" ? "rgba(17,24,39,0.9)" : "rgba(21,128,61,0.92)";
    return (
      <div
        data-marker={marker.id}
        onPointerDown={editing ? onSelect : undefined}
        onClick={editing ? (e) => e.stopPropagation() : undefined}
        className={`absolute z-20 flex flex-col items-center ${
          editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
        } ${
          selected
            ? "rounded-xl outline-2 outline-dashed outline-[#1D4ED8] outline-offset-4"
            : ""
        }`}
        style={{
          left: `${marker.x}%`,
          top: `${marker.y}%`,
          transform: `translate(-50%, -100%) scale(${s})`,
          transformOrigin: "bottom center",
        }}
        role={editing ? "button" : undefined}
        aria-label={marker.text ?? "נקודת ציון"}
      >
        {resizeCorner}
        <span
          className="max-w-[170px] rounded-lg border border-white/90 px-2.5 py-1 text-center text-xs font-bold leading-tight text-white shadow-sm sm:max-w-[200px] sm:text-sm [overflow-wrap:anywhere]"
          style={{ background: bg }}
        >
          {marker.text ?? "נקודת ציון"}
        </span>
        <span
          className="h-3.5 w-[2px] bg-white/90"
          aria-hidden="true"
        />
        <span
          className="relative flex h-4 w-4 items-center justify-center"
          aria-hidden="true"
        >
          {!editing && (
            <span className="absolute inset-0 animate-ping rounded-full bg-[#15803D]/35" />
          )}
          <span className="relative h-3 w-3 rounded-full border-2 border-white bg-[#15803D] shadow-sm" />
        </span>
      </div>
    );
  }

  if (marker.type === "arrow") {
    return (
      <div
        data-marker={marker.id}
        onPointerDown={editing ? onSelect : undefined}
        onClick={editing ? (e) => e.stopPropagation() : undefined}
        className={`absolute z-20 ${
          editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
        } ${
          selected
            ? "rounded-lg outline-2 outline-dashed outline-[#1D4ED8] outline-offset-3"
            : ""
        }`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label="חץ לכניסה"
      >
        {resizeCorner}
        <svg
          className="h-[44px] w-[30px] sm:h-[54px] sm:w-[36px]"
          viewBox="0 0 40 60"
          fill="none"
          aria-hidden="true"
          style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.28))" }}
        >
          <path
            d="M20 4 L34 22 L24 22 L24 56 L16 56 L16 22 L6 22 Z"
            fill={CALM_GREEN}
            fillOpacity={0.92}
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (marker.type === "long-arrow") {
    return (
      <div
        data-marker={marker.id}
        onPointerDown={editing ? onSelect : undefined}
        onClick={editing ? (e) => e.stopPropagation() : undefined}
        className={`absolute z-20 ${
          editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
        } ${
          selected
            ? "rounded-lg outline-2 outline-dashed outline-[#1D4ED8] outline-offset-3"
            : ""
        }`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label="חץ מדרכה לכניסה"
      >
        {resizeCorner}
        <svg
          className="h-[84px] w-[42px] sm:h-[112px] sm:w-[56px]"
          viewBox="0 0 64 128"
          fill="none"
          aria-hidden="true"
          style={{ filter: "drop-shadow(0 2px 3px rgba(0,0,0,0.25))" }}
        >
          <path
            d="M32 4 L48 34 L38 34 L43 122 L21 122 L26 34 L16 34 Z"
            fill={CALM_GREEN}
            fillOpacity={0.88}
            stroke="rgba(255,255,255,0.88)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (marker.type === "no-entry") {
    return (
      <div
        data-marker={marker.id}
        onPointerDown={editing ? onSelect : undefined}
        onClick={editing ? (e) => e.stopPropagation() : undefined}
        className={`absolute z-20 flex h-[36px] w-[36px] items-center justify-center rounded-full border-[3px] border-[#B91C1C] bg-white/95 shadow-sm sm:h-[44px] sm:w-[44px] ${
          editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
        } ${
          selected
            ? "outline-2 outline-dashed outline-[#1D4ED8] outline-offset-3"
            : ""
        }`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label="אין כניסה"
      >
        {resizeCorner}
        <svg
          className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            d="M5 5 L19 19 M19 5 L5 19"
            stroke={CALM_RED}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      data-marker={marker.id}
      onPointerDown={editing ? onSelect : undefined}
      onClick={editing ? (e) => e.stopPropagation() : undefined}
      className={`absolute z-20 flex flex-col items-center ${
        editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
      } ${
        selected
          ? "rounded-xl outline-2 outline-dashed outline-[#1D4ED8] outline-offset-3"
          : ""
      }`}
      style={wrap}
      role={editing ? "button" : undefined}
      aria-label="כניסה"
    >
      {resizeCorner}
      <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full border-[3px] border-[#15803D] bg-white/95 shadow-sm sm:h-[46px] sm:w-[46px]">
        <svg
          className="h-[20px] w-[20px] sm:h-[24px] sm:w-[24px]"
          viewBox="0 0 28 28"
          aria-hidden="true"
        >
          <path
            d="M5 14 L11 20 L23 8"
            fill="none"
            stroke={CALM_GREEN}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="mt-1 rounded-md bg-white/95 px-2 py-0.5 text-[12px] font-bold leading-none text-[#15803D] shadow-sm sm:text-[13px]">
        כניסה
      </span>
    </div>
  );
}

export function ToolPreview({
  type,
  active,
}: {
  type: MarkerType;
  active?: boolean;
}) {
  const ring = active
    ? "border-[#15803D] bg-[#F0FDF4]"
    : "border-slate-200 bg-white hover:border-slate-300";

  if (type === "arrow") {
    return (
      <span
        className={`flex h-12 w-full items-center justify-center rounded-xl border ${ring}`}
      >
        <svg width="20" height="28" viewBox="0 0 40 60" aria-hidden="true">
          <path
            d="M20 4 L34 22 L24 22 L24 56 L16 56 L16 22 L6 22 Z"
            fill={CALM_GREEN}
          />
        </svg>
      </span>
    );
  }
  if (type === "no-entry") {
    return (
      <span
        className={`flex h-12 w-full items-center justify-center rounded-xl border ${ring}`}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#B91C1C] bg-white">
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M5 5 L19 19 M19 5 L5 19"
              stroke={CALM_RED}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </span>
    );
  }
  if (type === "entrance") {
    return (
      <span
        className={`flex h-12 w-full items-center justify-center rounded-xl border ${ring}`}
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#15803D] bg-white">
          <svg width="14" height="14" viewBox="0 0 28 28" aria-hidden="true">
            <path
              d="M5 14 L11 20 L23 8"
              fill="none"
              stroke={CALM_GREEN}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </span>
    );
  }
  if (type === "waypoint") {
    return (
      <span
        className={`flex h-12 w-full flex-col items-center justify-center rounded-xl border ${ring}`}
      >
        <span className="rounded bg-[#15803D] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
          כאן
        </span>
        <span className="h-1.5 w-[1.5px] bg-[#15803D]" aria-hidden="true" />
        <span className="h-2 w-2 rounded-full bg-[#15803D]" aria-hidden="true" />
      </span>
    );
  }
  if (type === "free-arrow") {
    return (
      <span
        className={`flex h-12 w-full items-center justify-center rounded-xl border ${ring}`}
      >
        <svg width="28" height="24" viewBox="0 0 40 34" aria-hidden="true">
          <path
            d="M6 30 L6 16 Q6 9 13 9 L26 9"
            fill="none"
            stroke={CALM_GREEN}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M22 4 L34 9 L22 14 Z" fill={CALM_GREEN} />
        </svg>
      </span>
    );
  }
  return (
    <span
      className={`flex h-12 w-full items-center justify-center rounded-xl border ${ring}`}
    >
      <svg width="22" height="34" viewBox="0 0 64 128" aria-hidden="true">
        <path
          d="M32 4 L48 34 L38 34 L43 122 L21 122 L26 34 L16 34 Z"
          fill={CALM_GREEN}
        />
      </svg>
    </span>
  );
}
