import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, MapPin, Navigation, Phone, RotateCcw } from "lucide-react";
import a1 from "container:///mnt/data/src/assets/259fb6023f5e6348-Screenshot_2026-12-15_195526.jpg";
import a2 from "container:///mnt/data/src/assets/d3176974de039f5d-Screenshot_2026-12-15_195158.jpg";
import a3 from "container:///mnt/data/src/assets/da5705790566b67b-Screenshot_2026-12-15_194301.jpg";
import b1 from "container:///mnt/data/src/assets/97d776028c01dfdb-Screenshot_2026-12-15_194456.jpg";
import b2 from "container:///mnt/data/src/assets/3932cb4b2824da22-Screenshot_2026-12-15_194402.jpg";
import b3 from "container:///mnt/data/src/assets/4fe84e9570bb98fd-Screenshot_2026-12-15_194125.jpg";

type RouteKey = "A" | "B";
type Step = { image: string; text: string; alt: string };
type MarkerType = "arrow" | "no-entry" | "entrance" | "long-arrow" | "waypoint" | "free-arrow";
type Pt = { x: number; y: number };
type Marker = { id: string; type: MarkerType; x: number; y: number; rotation: number; text?: string; color?: "green" | "dark"; points?: Pt[] };

const ROUTES: Record<RouteKey, { label: string; short: string; steps: Step[] }> = {
  A: {
    label: "מגיע מהשוק / העיר העתיקה",
    short: "מסלול א׳",
    steps: [
      { image: a1, text: "זה הרחוב. אתה בכיוון הנכון — הבניין הגבוה מולך", alt: "רחוב העצמאות והבניין הגבוה מולך" },
      { image: a2, text: "תמשיך ישר על המדרכה, לכיוון הכניסה", alt: "הליכה ישר על המדרכה לכיוון הכניסה" },
      { image: a3, text: "הגעת! זה הבניין מספר 40, כנס פנימה", alt: "הבניין מספר 40, הכניסה" },
    ],
  },
  B: {
    label: "מגיע מהתחנה המרכזית / שדרות רגר",
    short: "מסלול ב׳",
    steps: [
      { image: b1, text: "זה הבניין — עם בנק הפועלים למטה", alt: "הבניין עם בנק הפועלים למטה" },
      { image: b2, text: "לך ישר על המדרכה, לאורך הבניין", alt: "הליכה ישר על המדרכה לאורך הבניין" },
      { image: b3, text: "הגעת! הכניסה עם המספר 40, כנס פנימה", alt: "הכניסה עם המספר 40" },
    ],
  },
};

const WAYPOINT_PRESETS = ["כניסה לבניין", "הבניין כאן", "הכניסה כאן", "חניה כאן"];

const DEFAULTS: Record<string, Marker[]> = {
  "A-0": [{ id: "default-a0-noentry", type: "no-entry", x: 72, y: 48, rotation: 0 }],
  "A-1": [
    { id: "default-a1-long", type: "long-arrow", x: 50, y: 68, rotation: 0 },
    { id: "default-a1-free", type: "free-arrow", x: 28, y: 95, rotation: 0, points: [{ x: 28, y: 95 }, { x: 28, y: 62 }, { x: 58, y: 62 }, { x: 58, y: 36 }] },
    { id: "default-a1-building", type: "waypoint", x: 66, y: 28, rotation: 0, text: "הבניין כאן", color: "green" },
  ],
  "A-2": [
    { id: "default-a2-enter", type: "entrance", x: 50, y: 46, rotation: 0 },
    { id: "default-a2-entrance", type: "waypoint", x: 50, y: 74, rotation: 0, text: "כניסה לבניין", color: "green" },
  ],
  "B-0": [{ id: "default-b0-building", type: "waypoint", x: 50, y: 30, rotation: 0, text: "הבניין כאן", color: "green" }],
  "B-1": [
    { id: "default-b1-long", type: "long-arrow", x: 50, y: 70, rotation: 0 },
    { id: "default-b1-free", type: "free-arrow", x: 30, y: 92, rotation: 0, points: [{ x: 30, y: 92 }, { x: 30, y: 60 }, { x: 62, y: 60 }, { x: 62, y: 34 }] },
    { id: "default-b1-building", type: "waypoint", x: 64, y: 28, rotation: 0, text: "הבניין כאן", color: "green" },
  ],
  "B-2": [
    { id: "default-b2-enter", type: "entrance", x: 50, y: 48, rotation: 0 },
    { id: "default-b2-entrance", type: "waypoint", x: 48, y: 76, rotation: 0, text: "כניסה לבניין", color: "green" },
  ],
};

const TOOL_LABELS: Record<MarkerType, string> = {
  arrow: "חץ",
  "no-entry": "אין כניסה",
  entrance: "כניסה",
  "long-arrow": "חץ ארוך על המדרכה",
  waypoint: "נקודת ציון",
  "free-arrow": "חץ חופשי",
};

const shellStyle: React.CSSProperties = {
  boxSizing: "border-box",
  paddingTop: "var(--safe-area-inset-top)",
};

function markerKey(route: RouteKey, step: number) {
  return `${route}-${step}`;
}

function uid() {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function callApi(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(typeof json.error === "string" ? json.error : "שגיאת שמירה");
  return json.data;
}

/* ---------- Free-arrow geometry: smoothing + simplification ---------- */

/** Deviation from a straight line at p (0 = straight through, 90 = right-angle turn). */
function turnDeviationDeg(a: Pt, p: Pt, b: Pt, aspect: number): number {
  const v1x = (a.x - p.x) * aspect;
  const v1y = a.y - p.y;
  const v2x = (b.x - p.x) * aspect;
  const v2y = b.y - p.y;
  const l1 = Math.hypot(v1x, v1y) || 1;
  const l2 = Math.hypot(v2x, v2y) || 1;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
  return 180 - (Math.acos(cos) * 180) / Math.PI;
}

function smoothPoints(pts: Pt[], aspect: number): Pt[] {
  let cur = pts.map((p) => ({ ...p }));
  for (let pass = 0; pass < 2; pass++) {
    cur = cur.map((p, i) => {
      if (i === 0 || i === cur.length - 1) return { ...p };
      // Sharp corner (turn over ~70°): keep it crisp, only de-jitter — never round it.
      if (turnDeviationDeg(cur[i - 1], p, cur[i + 1], aspect) > 70) return { ...p };
      const a = cur[i - 1];
      const b = cur[i + 1];
      return { x: (a.x + p.x * 2 + b.x) / 4, y: (a.y + p.y * 2 + b.y) / 4 };
    });
  }
  return cur;
}

/** Index of the sharpest interior point, or -1 when the path is gently curved. */
function findCornerIndex(pts: Pt[], aspect: number): number {
  let best = -1;
  let bestDev = 40;
  for (let i = 1; i < pts.length - 1; i++) {
    const dev = turnDeviationDeg(pts[i - 1], pts[i], pts[i + 1], aspect);
    if (dev > bestDev) {
      bestDev = dev;
      best = i;
    }
  }
  return best;
}

function distToSegment(p: Pt, a: Pt, b: Pt, aspect: number) {
  const px = p.x * aspect;
  const py = p.y;
  const ax = a.x * aspect;
  const ay = a.y;
  const bx = b.x * aspect;
  const by = b.y;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function rdp(pts: Pt[], eps: number, aspect: number): Pt[] {
  if (pts.length <= 2) return pts.map((p) => ({ ...p }));
  let maxD = 0;
  let idx = -1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = distToSegment(pts[i], pts[0], pts[pts.length - 1], aspect);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps && idx > 0) {
    const left = rdp(pts.slice(0, idx + 1), eps, aspect);
    const right = rdp(pts.slice(idx), eps, aspect);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[pts.length - 1]];
}

function cleanDrawnPoints(raw: Pt[], aspect: number): Pt[] | null {
  const filtered: Pt[] = [];
  for (const p of raw) {
    const last = filtered[filtered.length - 1];
    if (!last || Math.hypot((p.x - last.x) * aspect, p.y - last.y) > 0.4) filtered.push({ ...p });
  }
  if (filtered.length < 3) return null;
  const smoothed = smoothPoints(filtered, aspect);
  const simplified = rdp(smoothed, 1.8, aspect);
  if (simplified.length < 2) return null;
  // Drop a near-duplicate tail so the arrowhead has a real direction.
  while (simplified.length > 2) {
    const a = simplified[simplified.length - 2];
    const b = simplified[simplified.length - 1];
    if (Math.hypot((b.x - a.x) * aspect, b.y - a.y) < 3) simplified.pop();
    else break;
  }
  if (simplified.length < 2) return null;
  return simplified;
}

/** Perfect symmetric arrowhead + shaft, computed in screen space then mapped back to %. */
function freeArrowParts(points: Pt[], aspect: number) {
  if (!points || points.length < 2) return null;
  const tip = points[points.length - 1];
  const prev = points[points.length - 2];
  // Direction in isotropic space (u = x*aspect, v = y)
  let dx = (tip.x - prev.x) * aspect;
  let dy = tip.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const px = -dy;
  const py = dx;
  const arrowLen = 9; // in v-units (≈ % of height)
  const halfW = 4.4;
  const baseU = tip.x * aspect - dx * arrowLen;
  const baseV = tip.y - dy * arrowLen;
  const toPct = (u: number, v: number): Pt => ({ x: (u / aspect), y: v });
  const tipP = { x: tip.x, y: tip.y };
  const left = toPct(baseU + px * halfW, baseV + py * halfW);
  const right = toPct(baseU - px * halfW, baseV - py * halfW);
  const base = toPct(baseU, baseV);
  const shaft = [...points.slice(0, -1), base];
  return { shaft, head: [tipP, left, right], base };
}

function FreeArrowSvg({ points, aspect, selected, editing, onSelect }: { points: Pt[]; aspect: number; selected?: boolean; editing?: boolean; onSelect?: (e: React.PointerEvent) => void }) {
  const parts = freeArrowParts(points, aspect);
  if (!parts) return null;
  const shaftD = parts.shaft.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");
  const headPts = parts.head.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const minX = Math.min(...points.map((p) => p.x));
  const maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y));
  return (
    <svg className={`absolute inset-0 h-full w-full ${editing ? "pointer-events-none" : "pointer-events-none"}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden={!editing} role={editing ? undefined : "img"}>
      {selected && (
        <rect x={Math.max(0, minX - 3)} y={Math.max(0, minY - 3)} width={Math.min(100, maxX - minX + 6)} height={Math.min(100, maxY - minY + 6)} fill="none" stroke="#1D4ED8" strokeWidth={1.2} strokeDasharray="3 2" rx={2} vectorEffect="non-scaling-stroke" />
      )}
      {/* Wide invisible hit area for selecting in edit mode */}
      {editing && (
        <path d={shaftD} fill="none" stroke="rgba(255,255,255,0)" strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ pointerEvents: "stroke", cursor: "grab" }} onPointerDown={onSelect} />
      )}
      <path d={shaftD} fill="none" stroke="#FFFFFF" strokeWidth={19} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={shaftD} fill="none" stroke="#16A34A" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ filter: "drop-shadow(0 4px 4px rgba(0,0,0,0.35))" }} />
      <polygon points={headPts} fill="#16A34A" stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ filter: "drop-shadow(0 4px 4px rgba(0,0,0,0.35))" }} />
      {editing && (
        <polygon points={headPts} fill="rgba(255,255,255,0)" stroke="rgba(255,255,255,0)" style={{ pointerEvents: "all", cursor: "grab" }} onPointerDown={onSelect} />
      )}
    </svg>
  );
}

function MarkerView({ marker, editing, selected, onSelect }: { marker: Marker; editing: boolean; selected: boolean; onSelect?: (e: React.PointerEvent) => void }) {
  const wrap: React.CSSProperties = {
    left: `${marker.x}%`,
    top: `${marker.y}%`,
    transform: `translate(-50%, -50%) rotate(${marker.rotation}deg)`,
  };
  if (marker.type === "waypoint") {
    const bg = marker.color === "dark" ? "#111827" : "#16A34A";
    return (
      <div
        data-marker={marker.id}
        onPointerDown={editing ? onSelect : undefined}
        onClick={editing ? (e) => e.stopPropagation() : undefined}
        className={`absolute z-20 flex flex-col items-center ${editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${selected ? "outline-4 outline-dashed outline-[#1D4ED8] outline-offset-4 rounded-2xl" : ""}`}
        style={{ left: `${marker.x}%`, top: `${marker.y}%`, transform: "translate(-50%, -100%)" }}
        role={editing ? "button" : undefined}
        aria-label={editing ? `נקודת ציון ${marker.text ?? ""} — גרור להזזה או לחץ לעריכה` : marker.text ?? "נקודת ציון"}
      >
        <span className="max-w-[230px] rounded-full border-2 border-white px-4 py-2 text-center text-[19px] font-extrabold leading-snug text-white shadow-[0_8px_20px_rgba(0,0,0,0.45)] [overflow-wrap:anywhere]" style={{ background: bg }}>
          {marker.text ?? "נקודת ציון"}
        </span>
        <span className="flex h-[16px] w-[11px] items-center justify-center rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.4)]" aria-hidden="true">
          <span className="h-full w-[5px] bg-[#16A34A]" />
        </span>
        <span className="relative flex h-[34px] w-[34px] items-center justify-center" aria-hidden="true">
          {!editing && <span className="absolute inset-0 animate-ping rounded-full bg-[#16A34A]/40" />}
          <span className="relative flex h-[28px] w-[28px] items-center justify-center rounded-full border-[3px] border-white bg-[#16A34A] shadow-[0_8px_18px_rgba(0,0,0,0.45)]">
            <span className="h-[10px] w-[10px] rounded-full bg-white" />
          </span>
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
        className={`absolute z-20 ${editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${selected ? "outline-4 outline-dashed outline-[#1D4ED8] outline-offset-4 rounded-full" : ""}`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label={editing ? "חץ — גרור להזזה או לחץ לבחירה" : "חץ ירוק מוביל לכניסה"}
      >
        <svg width="72" height="96" viewBox="0 0 72 96" fill="none" aria-hidden="true" style={{ filter: "drop-shadow(0 6px 6px rgba(0,0,0,0.45))" }}>
          <path d="M36 4 L62 38 L46 38 L46 92 L26 92 L26 38 L10 38 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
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
        className={`absolute z-20 ${editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${selected ? "outline-4 outline-dashed outline-[#1D4ED8] outline-offset-4 rounded-2xl" : ""}`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label={editing ? "חץ ארוך — גרור להזזה או לחץ לבחירה" : "חץ ארוך ירוק על המדרכה מוביל לכניסה"}
      >
        <svg width="118" height="198" viewBox="0 0 118 198" fill="none" aria-hidden="true" style={{ filter: "drop-shadow(0 10px 8px rgba(0,0,0,0.45))" }}>
          <ellipse cx="59" cy="190" rx="44" ry="7" fill="rgba(0,0,0,0.22)" />
          <path d="M59 2 L80 56 L69 56 L76 188 L42 188 L49 56 L38 56 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
          <path d="M53 20 L65 20 L60 50 L55 50 Z" fill="rgba(255,255,255,0.30)" />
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
        className={`absolute z-20 flex h-[76px] w-[76px] items-center justify-center rounded-full border-[7px] border-[#DC2626] bg-white shadow-[0_8px_18px_rgba(0,0,0,0.4)] ${editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${selected ? "outline-4 outline-dashed outline-[#1D4ED8] outline-offset-4" : ""}`}
        style={wrap}
        role={editing ? "button" : undefined}
        aria-label={editing ? "אין כניסה — גרור להזזה או לחץ לבחירה" : "אין כניסה"}
      >
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><path d="M8 8 L36 36 M36 8 L8 36" stroke="#DC2626" strokeWidth="8" strokeLinecap="round" /></svg>
      </div>
    );
  }
  if (marker.type === "free-arrow") {
    return null; // rendered as a full-image SVG layer
  }
  return (
    <div
      data-marker={marker.id}
      onPointerDown={editing ? onSelect : undefined}
      onClick={editing ? (e) => e.stopPropagation() : undefined}
      className={`absolute z-20 flex flex-col items-center ${editing ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"} ${selected ? "outline-4 outline-dashed outline-[#1D4ED8] outline-offset-4 rounded-full" : ""}`}
      style={wrap}
      role={editing ? "button" : undefined}
      aria-label={editing ? "כניסה — גרור להזזה או לחץ לבחירה" : "כניסה"}
    >
      <span className="flex h-[86px] w-[86px] items-center justify-center rounded-full border-[7px] border-[#16A34A] bg-white shadow-[0_8px_18px_rgba(0,0,0,0.4)]">
        <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><path d="M10 26 L22 38 L43 14" fill="none" stroke="#16A34A" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="mt-1 rounded-full bg-white px-3 py-1 text-[20px] font-extrabold leading-none text-[#16A34A] shadow-md">כניסה</span>
    </div>
  );
}

function ToolPreview({ type, active }: { type: MarkerType; active?: boolean }) {
  const ring = active ? "border-[#16A34A] bg-[#F0FDF4]" : "border-slate-300 bg-white";
  if (type === "arrow") {
    return (
      <span className={`flex h-[86px] items-center justify-center rounded-2xl border-[3px] ${ring}`}>
        <svg width="44" height="58" viewBox="0 0 72 96" aria-hidden="true" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.3))" }}><path d="M36 4 L62 38 L46 38 L46 92 L26 92 L26 38 L10 38 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="4" /></svg>
      </span>
    );
  }
  if (type === "no-entry") {
    return (
      <span className={`flex h-[86px] items-center justify-center rounded-2xl border-[3px] ${ring}`}>
        <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-[6px] border-[#DC2626] bg-white"><svg width="30" height="30" viewBox="0 0 44 44" aria-hidden="true"><path d="M8 8 L36 36 M36 8 L8 36" stroke="#DC2626" strokeWidth="8" strokeLinecap="round" /></svg></span>
      </span>
    );
  }
  if (type === "entrance") {
    return (
      <span className={`flex h-[86px] flex-col items-center justify-center rounded-2xl border-[3px] ${ring}`}>
        <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-[5px] border-[#16A34A] bg-white"><svg width="30" height="30" viewBox="0 0 52 52" aria-hidden="true"><path d="M10 26 L22 38 L43 14" fill="none" stroke="#16A34A" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        <span className="mt-1 text-[16px] font-extrabold text-[#16A34A]">כניסה</span>
      </span>
    );
  }
  if (type === "waypoint") {
    return (
      <span className={`flex h-[86px] flex-col items-center justify-center rounded-2xl border-[3px] ${ring}`}>
        <span className="rounded-full bg-[#111827] px-2 py-0.5 text-[13px] font-extrabold text-white">הבניין כאן</span>
        <span className="h-[8px] w-[2px] bg-[#16A34A]" aria-hidden="true" />
        <span className="flex h-[20px] w-[20px] items-center justify-center rounded-full border-2 border-white bg-[#16A34A] shadow"><span className="h-[6px] w-[6px] rounded-full bg-white" /></span>
      </span>
    );
  }
  if (type === "free-arrow") {
    return (
      <span className={`flex h-[86px] flex-col items-center justify-center rounded-2xl border-[3px] ${ring}`}>
        <svg width="58" height="52" viewBox="0 0 58 52" aria-hidden="true"><path d="M6 48 L6 24 Q6 12 18 12 L38 12" fill="none" stroke="#16A34A" strokeWidth="6" strokeLinecap="round" /><path d="M30 4 L52 12 L30 20 Z" fill="#16A34A" /></svg>
        <span className="mt-1 text-[15px] font-extrabold text-[#166534]">צייר חץ</span>
      </span>
    );
  }
  return (
    <span className={`flex h-[86px] items-center justify-center rounded-2xl border-[3px] ${ring}`}>
      <svg width="52" height="78" viewBox="0 0 118 198" aria-hidden="true" style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.3))" }}><path d="M59 2 L80 56 L69 56 L76 188 L42 188 L49 56 L38 56 Z" fill="#16A34A" stroke="#FFFFFF" strokeWidth="4" /></svg>
    </span>
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteKey>("A");
  const [step, setStep] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [tool, setTool] = useState<MarkerType>("long-arrow");
  const [annotations, setAnnotations] = useState<Record<string, Marker[]>>(DEFAULTS);
  const [recordIds, setRecordIds] = useState<Record<string, string>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<{ saved: number; remaining: number } | null>(null);
  const [aspect, setAspect] = useState(0.75);
  const [drawPoints, setDrawPoints] = useState<Pt[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [waypointText, setWaypointText] = useState("");
  const [waypointMsg, setWaypointMsg] = useState<string | null>(null);
  const [pendingWaypoint, setPendingWaypoint] = useState<Pt | null>(null);
  const [handleDrag, setHandleDrag] = useState<{ id: string; index: number } | null>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const draggedRef = useRef(false);
  const drawingRef = useRef(false);
  const drawPointsRef = useRef<Pt[]>([]);

  const current = ROUTES[route];
  const photo = current.steps[step];
  const remaining = 2 - step;
  const key = markerKey(route, step);
  const markers = annotations[key] ?? [];
  const selected = markers.find((m) => m.id === selectedId) ?? null;
  const freeMarkers = markers.filter((m) => m.type === "free-arrow");

  const reloadRecords = async () => {
    const data = await callApi("records.list", { collection: "annotations" });
    const nextAnnotations: Record<string, Marker[]> = { ...DEFAULTS };
    const nextIds: Record<string, string> = {};
    const records = Array.isArray(data?.records) ? data.records : [];
    for (const rec of records) {
      const v = rec?.value;
      if (v && typeof v.route === "string" && typeof v.step === "number" && Array.isArray(v.markers)) {
        const k = `${v.route}-${v.step}`;
        nextAnnotations[k] = v.markers;
        nextIds[k] = rec.id;
      }
    }
    if (records.length > 0) {
      setAnnotations(nextAnnotations);
      setRecordIds(nextIds);
    } else {
      setAnnotations((prev) => prev);
    }
  };

  useEffect(() => {
    reloadRecords().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = imageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.height > 0) setAspect(r.width / r.height);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (selected?.type === "waypoint") setWaypointText(selected.text ?? "");
  }, [selected?.id, selected?.type, selected?.text]);

  useEffect(() => {
    setWaypointMsg(null);
    setPendingWaypoint(null);
  }, [route, step]);

  // Drag for point markers (waypoint / arrow / etc.) — free-arrow drag moves all its points.
  useEffect(() => {
    if (!dragId) return;
    const onMove = (e: PointerEvent) => {
      const el = imageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));
      draggedRef.current = true;
      setAnnotations((prev) => {
        const k = markerKey(route, step);
        const list = prev[k] ?? [];
        const target = list.find((m) => m.id === dragId);
        if (!target) return prev;
        if (target.type === "free-arrow" && target.points?.length) {
          const dx = x - target.x;
          const dy = y - target.y;
          return { ...prev, [k]: list.map((m) => (m.id === dragId ? { ...m, x, y, points: (m.points ?? []).map((p) => ({ x: Math.min(98, Math.max(2, p.x + dx)), y: Math.min(98, Math.max(2, p.y + dy)) })) } : m)) };
        }
        return { ...prev, [k]: list.map((m) => (m.id === dragId ? { ...m, x, y } : m)) };
      });
    };
    const onUp = () => setDragId(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragId, route, step]);

  // Handle drag for free-arrow: moves only one point, re-cleans symmetrically on release.
  useEffect(() => {
    if (!handleDrag) return;
    const onMove = (e: PointerEvent) => {
      const el = imageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));
      setAnnotations((prev) => {
        const k = markerKey(route, step);
        const list = prev[k] ?? [];
        return {
          ...prev,
          [k]: list.map((m) => {
            if (m.id !== handleDrag.id || !m.points?.length) return m;
            const points = m.points.map((pt, i) => (i === handleDrag.index ? { x, y } : pt));
            return { ...m, x: points[0].x, y: points[0].y, points };
          }),
        };
      });
      setDirty(true);
    };
    const onUp = () => {
      setAnnotations((prev) => {
        const k = markerKey(route, step);
        const list = prev[k] ?? [];
        return {
          ...prev,
          [k]: list.map((m) => {
            if (m.id !== handleDrag.id || !m.points?.length) return m;
            const cleaned = cleanDrawnPoints(m.points, aspect);
            if (!cleaned) return m;
            return { ...m, x: cleaned[0].x, y: cleaned[0].y, points: cleaned };
          }),
        };
      });
      setHandleDrag(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [handleDrag, route, step, aspect]);

  const chooseRoute = (next: RouteKey) => {
    setRoute(next);
    setStep(0);
    setFinished(false);
    setSelectedId(null);
  };

  const goBack = () => {
    setSelectedId(null);
    if (finished) {
      setFinished(false);
      setStep(2);
      return;
    }
    if (step > 0) setStep(step - 1);
  };

  const goNext = () => {
    setSelectedId(null);
    if (finished) {
      setFinished(false);
      setStep(0);
      return;
    }
    if (step < 2) setStep(step + 1);
    else setFinished(true);
  };

  const pointFromEvent = (e: React.PointerEvent | React.MouseEvent, el: HTMLElement): Pt => {
    const rect = el.getBoundingClientRect();
    return {
      x: Math.min(98, Math.max(2, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.min(98, Math.max(2, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const placeMarker = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditing || dragId || drawingRef.current) {
      drawingRef.current = false;
      return;
    }
    if (tool === "free-arrow") return; // drawing handles this tool
    const p = pointFromEvent(e, e.currentTarget);
    if (tool === "waypoint") {
      const existing = (annotations[key] ?? []).find((m) => m.type === "waypoint");
      if (existing) {
        setPendingWaypoint(p);
        setWaypointMsg("תווית אחת לתמונה - כדי לא לבלבל. רוצה להחליף אותה?");
        return;
      }
    }
    const base: Marker = { id: uid(), type: tool, x: p.x, y: p.y, rotation: 0 };
    const next: Marker = tool === "waypoint" ? { ...base, text: "הבניין כאן", color: "green" } : base;
    setAnnotations((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), next] }));
    setSelectedId(next.id);
    setUndoStack((prev) => [...prev, next.id]);
    setWaypointMsg(null);
    setPendingWaypoint(null);
    setDirty(true);
    setSaveResult(null);
  };

  const startDrawing = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditing || tool !== "free-arrow") return;
    e.preventDefault();
    const p = pointFromEvent(e, e.currentTarget);
    drawingRef.current = true;
    drawPointsRef.current = [p];
    setDrawPoints([p]);
    setDrawing(true);
    setSelectedId(null);
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {}
  };

  const moveDrawing = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current) return;
    const p = pointFromEvent(e, e.currentTarget);
    drawPointsRef.current = [...drawPointsRef.current, p];
    setDrawPoints(drawPointsRef.current);
  };

  const finishDrawing = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setDrawing(false);
    const raw = drawPointsRef.current;
    drawPointsRef.current = [];
    setDrawPoints([]);
    const cleaned = cleanDrawnPoints(raw, aspect);
    if (!cleaned) return;
    const next: Marker = { id: uid(), type: "free-arrow", x: cleaned[0].x, y: cleaned[0].y, rotation: 0, points: cleaned };
    setAnnotations((prev) => ({ ...prev, [key]: [...(prev[key] ?? []), next] }));
    setSelectedId(next.id);
    setUndoStack((prev) => [...prev, next.id]);
    setDirty(true);
    setSaveResult(null);
  };

  const startHandleDrag = (id: string, index: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedId(id);
    setHandleDrag({ id, index });
  };

  const startDrag = (m: Marker) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedId(m.id);
    setDragId(m.id);
    setDirty(true);
    draggedRef.current = false;
  };

  const replaceWaypoint = () => {
    if (!pendingWaypoint) return;
    const p = pendingWaypoint;
    const next: Marker = { id: uid(), type: "waypoint", x: p.x, y: p.y, rotation: 0, text: "הבניין כאן", color: "green" };
    setAnnotations((prev) => ({ ...prev, [key]: [...(prev[key] ?? []).filter((m) => m.type !== "waypoint"), next] }));
    setSelectedId(next.id);
    setUndoStack((prev) => [...prev, next.id]);
    setWaypointMsg(null);
    setPendingWaypoint(null);
    setDirty(true);
    setSaveResult(null);
  };

  const deleteSelected = () => {
    if (!selected) return;
    setAnnotations((prev) => ({ ...prev, [key]: (prev[key] ?? []).filter((m) => m.id !== selected.id) }));
    setSelectedId(null);
    setDirty(true);
  };

  const undoLast = () => {
    const lastId = undoStack[undoStack.length - 1];
    if (!lastId) return;
    setUndoStack((prev) => prev.slice(0, -1));
    setAnnotations((prev) => {
      const next: Record<string, Marker[]> = {};
      for (const k of Object.keys(prev)) next[k] = prev[k].filter((m) => m.id !== lastId);
      return next;
    });
    if (selectedId === lastId) setSelectedId(null);
    setDirty(true);
  };

  const rotateSelected = (deg: number) => {
    if (!selected) return;
    setAnnotations((prev) => ({ ...prev, [key]: (prev[key] ?? []).map((m) => (m.id === selected.id ? { ...m, rotation: deg } : m)) }));
    setDirty(true);
  };

  const updateSelectedWaypoint = (patch: Partial<Marker>) => {
    if (!selected) return;
    setAnnotations((prev) => ({ ...prev, [key]: (prev[key] ?? []).map((m) => (m.id === selected.id ? { ...m, ...patch } : m)) }));
    setDirty(true);
  };

  const createRow = async (rowKey: string, value: { route: RouteKey; step: number; markers: Marker[] }) => {
    const existingId = recordIds[rowKey];
    if (existingId) {
      await callApi("records.replace", { collection: "annotations", id: existingId, value });
    } else {
      const created = await callApi("records.create", {
        collection: "annotations",
        value,
        idempotency_key: `annotations-${rowKey}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      });
      if (created?.id) setRecordIds((prev) => ({ ...prev, [rowKey]: created.id }));
    }
  };

  const saveAndExit = async () => {
    setBusy(true);
    setSaveError(null);
    setSaveResult(null);
    const rows: Array<{ key: string; value: { route: RouteKey; step: number; markers: Marker[] } }> = [];
    (["A", "B"] as RouteKey[]).forEach((r) => {
      [0, 1, 2].forEach((s) => {
        const k = markerKey(r, s);
        const hasRecord = Boolean(recordIds[k]);
        const list = annotations[k] ?? [];
        if (hasRecord || list.length > 0) rows.push({ key: k, value: { route: r, step: s, markers: list } });
      });
    });
    let saved = 0;
    let error: string | null = null;
    try {
      for (const row of rows) {
        await createRow(row.key, row.value);
        saved += 1;
      }
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
    let reloadError: string | null = null;
    try {
      await reloadRecords();
    } catch (e) {
      reloadError = e instanceof Error ? e.message : String(e);
    }
    setSaveResult({ saved, remaining: rows.length - saved });
    setBusy(false);
    if (error || reloadError) {
      setSaveError(error ?? reloadError ?? "השמירה לא הצליחה");
      return;
    }
    setDirty(false);
    setIsEditing(false);
    setSelectedId(null);
  };

  const toggleEdit = () => {
    setSaveError(null);
    setSaveResult(null);
    setSelectedId(null);
    setIsEditing((v) => !v);
  };

  const liveDrawPoints = drawPoints.length > 2 ? smoothPoints(drawPoints, aspect) : drawPoints;
  const drawPreviewD = liveDrawPoints.length > 1 ? liveDrawPoints.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ") : "";

  return (
    <div dir="rtl" lang="he" data-safe-area-inset-root style={shellStyle} className="min-h-screen bg-[var(--paper)] text-[#0F172A] overflow-x-clip">
      <header className="bg-white px-4 pt-5 pb-4 shadow-sm sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white" aria-hidden="true">
                <MapPin className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <h1 className="text-[clamp(1.65rem,6vw,2.25rem)] font-extrabold leading-[1.15] [overflow-wrap:anywhere]">
                  מרפאת שיניים — העצמאות 40, באר שבע
                </h1>
                <p className="mt-2 text-[20px] font-bold leading-snug [overflow-wrap:anywhere]">
                  העצמאות 40, באר שבע | קומה 2
                </p>
                <a href="tel:081234567" className="mt-1 inline-block text-[21px] font-extrabold text-[#1D4ED8] underline underline-offset-4 [overflow-wrap:anywhere]">
                  08-1234567
                </a>
                <p className="mt-3 text-[18px] font-medium text-slate-800">נשלח אליך מהמרפאה — זה הקישור הרשמי שלנו</p>
              </div>
            </div>
            <button type="button" onClick={toggleEdit} className={`shrink-0 rounded-2xl border-2 px-3 py-2 text-[17px] font-extrabold shadow-sm ${isEditing ? "border-[#16A34A] bg-[#F0FDF4] text-[#166534]" : "border-slate-300 bg-white text-[#0F172A]"}`}>
              {isEditing ? "👁️ תצוגת מטופל" : "✏️ עריכה"}
            </button>
          </div>
          {isEditing && (
            <p className="mt-3 rounded-2xl bg-[#F0FDF4] px-3 py-2 text-[18px] font-bold text-[#166534]">מצב עריכה · ירוק = לכניסה{dirty ? " · יש שינויים שלא נשמרו" : ""}</p>
          )}
          {saveResult && !isEditing && <p className="mt-3 rounded-2xl bg-[#F0FDF4] px-3 py-2 text-[18px] font-bold text-[#166534]">הסימונים נשמרו ({saveResult.saved} שלבים)</p>}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-40 pt-4 sm:px-6">
        <section aria-label="חניה וניווט" className="rounded-[28px] bg-white p-4 shadow-[0_10px_35px_rgba(15,23,42,0.12)] sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#1D4ED8] text-[28px] font-extrabold text-white" aria-hidden="true">P</span>
            <p className="text-[21px] font-bold leading-snug [overflow-wrap:anywhere]">
              <span className="font-extrabold">חניה:</span> חניון מול הבניין / חניה ברחוב העצמאות
            </p>
          </div>
          <a
            href="https://waze.com/ul?q=העצמאות 40 באר שבע"
            target="_blank"
            rel="noopener"
            className="mt-4 flex min-h-[64px] items-center justify-center gap-3 rounded-2xl bg-[#1D4ED8] px-4 text-[22px] font-extrabold text-white shadow-lg active:translate-y-0.5"
          >
            <Navigation className="h-6 w-6 shrink-0" aria-hidden="true" />
            נווט לחניון בווייז
          </a>
          <p className="mt-3 text-center text-[19px] font-semibold text-slate-800">קודם מגיעים עם ווייז, משם הולכים ברגל לפי התמונות</p>
        </section>

        <section aria-label="בחירת כיוון הגעה" className="mt-5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => chooseRoute("A")}
              aria-pressed={route === "A"}
              className={`min-h-[84px] rounded-2xl border-[3px] px-3 py-3 text-[20px] font-extrabold leading-tight shadow-sm ${route === "A" ? "border-[#1D4ED8] bg-[#1D4ED8] text-white" : "border-slate-300 bg-white text-[#0F172A]"}`}
            >
              <span className="block text-[26px]" aria-hidden="true">⬅️</span>
              מגיע מהשוק / העיר העתיקה
            </button>
            <button
              type="button"
              onClick={() => chooseRoute("B")}
              aria-pressed={route === "B"}
              className={`min-h-[84px] rounded-2xl border-[3px] px-3 py-3 text-[20px] font-extrabold leading-tight shadow-sm ${route === "B" ? "border-[#1D4ED8] bg-[#1D4ED8] text-white" : "border-slate-300 bg-white text-[#0F172A]"}`}
            >
              <span className="block text-[26px]" aria-hidden="true">➡️</span>
              מגיע מהתחנה המרכזית / שדרות רגר
            </button>
          </div>
        </section>

        {isEditing && (
          <section aria-label="כלי עריכה" className="mt-5 rounded-[28px] bg-white p-4 shadow-[0_10px_35px_rgba(15,23,42,0.12)]">
            <h2 className="text-[22px] font-extrabold">בחר כלי, ואז לחץ על התמונה</h2>
            <p className="mt-1 text-[18px] font-semibold text-slate-700">ירוק מוביל לכניסה. גרירה מזיזה סימון, לחיצה על סימון בוחרת אותו.</p>
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {(["arrow", "no-entry", "entrance", "long-arrow", "waypoint", "free-arrow"] as MarkerType[]).map((t) => (
                <button key={t} type="button" onClick={() => { setTool(t); setSelectedId(null); }} aria-pressed={tool === t} className="text-right">
                  <ToolPreview type={t} active={tool === t} />
                  <span className={`mt-2 block text-center text-[17px] font-extrabold leading-tight ${tool === t ? "text-[#166534]" : "text-[#0F172A]"}`}>
                    {t === "arrow" && "חץ"}
                    {t === "no-entry" && "⛔ אין כניסה"}
                    {t === "entrance" && "✅ כניסה"}
                    {t === "long-arrow" && "חץ ארוך על המדרכה"}
                    {t === "waypoint" && "📍 נקודת ציון"}
                    {t === "free-arrow" && "✏️ צייר חץ"}
                  </span>
                </button>
              ))}
            </div>
            {tool === "free-arrow" && (
              <p className="mt-4 rounded-2xl bg-[#F0FDF4] px-3 py-2 text-[18px] font-bold text-[#166534]">צייר את המסלול: פנייה ואז ישר — המערכת תיישר לך לחץ נקי</p>
            )}
            {tool === "waypoint" && (
              <p className="mt-4 rounded-2xl bg-slate-50 px-3 py-2 text-[18px] font-bold text-slate-800">לחץ על התמונה להנחת נקודת ציון, ואז בחר טקסט מוכן או כתוב משלך.</p>
            )}
            {undoStack.length > 0 && (
              <button type="button" onClick={undoLast} className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-2xl border-[3px] border-slate-300 bg-white px-4 text-[19px] font-extrabold">
                ↩️ בטל סימון אחרון
              </button>
            )}
            {saveError && <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-3 py-2 text-[18px] font-bold text-[#991B1B]">השמירה לא הצליחה: {saveError}</p>}
            {saveResult && <p className="mt-3 text-[17px] font-bold text-slate-700">נשמרו {saveResult.saved} שלבים · נותרו {saveResult.remaining}</p>}
            <button type="button" onClick={saveAndExit} disabled={busy} className="mt-4 flex min-h-[64px] w-full items-center justify-center rounded-2xl bg-[#16A34A] px-4 text-[22px] font-extrabold text-white shadow-lg disabled:opacity-60">
              {busy ? "שומר…" : "💾 שמור וצא מעריכה"}
            </button>
          </section>
        )}

        {!finished ? (
          <section aria-label={`${current.short}, שלב ${step + 1} מתוך 3`} className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[26px] font-extrabold">{current.short} · שלב {step + 1} מתוך 3</h2>
              <span className="rounded-full bg-[#FACC15] px-3 py-1 text-[18px] font-extrabold text-[#0F172A]">
                {remaining === 0 ? "זו התמונה האחרונה" : `עוד ${remaining} תמונות ואתה בפנים`}
              </span>
            </div>

            {isEditing && waypointMsg && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[#EFF6FF] px-3 py-2 shadow-sm">
                <p className="min-w-0 flex-1 text-[18px] font-bold [overflow-wrap:anywhere]">{waypointMsg}</p>
                <button type="button" onClick={replaceWaypoint} className="min-h-[48px] shrink-0 rounded-2xl bg-[#16A34A] px-4 text-[18px] font-extrabold text-white">כן, החלף</button>
                <button type="button" onClick={() => { setWaypointMsg(null); setPendingWaypoint(null); }} className="min-h-[48px] shrink-0 rounded-2xl border-[3px] border-slate-300 bg-white px-4 text-[18px] font-extrabold">לא</button>
              </div>
            )}

            <div
              ref={imageRef}
              onClick={placeMarker}
              onPointerDown={startDrawing}
              onPointerMove={moveDrawing}
              onPointerUp={finishDrawing}
              onPointerCancel={finishDrawing}
              className={`relative mt-3 overflow-hidden rounded-[28px] bg-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.28)] ${isEditing ? "cursor-crosshair ring-4 ring-[#16A34A]" : ""}`}
              style={{ touchAction: isEditing && tool === "free-arrow" ? "none" : "auto" }}
            >
              <div className="relative h-[54vh] min-h-[340px] w-full sm:h-[480px]">
                <img src={photo.image} alt={photo.alt} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                <div className="absolute inset-0 bg-black/5" aria-hidden="true" />
                {freeMarkers.map((m) => (
                  <FreeArrowSvg key={m.id} points={m.points ?? []} aspect={aspect} selected={m.id === selectedId} editing={isEditing} onSelect={startDrag(m)} />
                ))}
                {markers.map((m) => (
                  <MarkerView key={m.id} marker={m} editing={isEditing} selected={m.id === selectedId} onSelect={startDrag(m)} />
                ))}
                {isEditing && selected?.type === "free-arrow" && selected.points && selected.points.length > 1 && (() => {
                  const ci = findCornerIndex(selected.points, aspect);
                  const cornerIdx = ci >= 0 ? ci : Math.floor(selected.points.length / 2);
                  const endIdx = selected.points.length - 1;
                  const handles = [
                    { idx: cornerIdx, label: "ידית פנייה — גרור לדיוק" },
                    { idx: endIdx, label: "ידית סוף החץ — גרור לדיוק" },
                  ];
                  return handles.map((h) => {
                    const pt = selected.points![h.idx];
                    return (
                      <button
                        key={h.idx}
                        type="button"
                        aria-label={h.label}
                        onPointerDown={startHandleDrag(selected.id, h.idx)}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute z-40 flex h-[44px] w-[44px] -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing"
                        style={{ left: `${pt.x}%`, top: `${pt.y}%`, touchAction: "none" }}
                      >
                        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full border-[3px] border-white bg-[#16A34A] shadow-[0_4px_10px_rgba(0,0,0,0.5)]">
                          <span className="h-[8px] w-[8px] rounded-full bg-white" />
                        </span>
                      </button>
                    );
                  });
                })()}
                {drawing && drawPoints.length > 1 && (
                  <div className="pointer-events-none absolute inset-0 z-30" style={{ transform: "translateY(-40px)" }} aria-hidden="true">
                    <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <path d={drawPreviewD} fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                      <path d={drawPreviewD} fill="none" stroke="#16A34A" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  </div>
                )}
                {isEditing && tool === "free-arrow" && (
                  <p className="pointer-events-none absolute inset-x-3 top-3 z-30 rounded-2xl bg-black/65 px-3 py-2 text-center text-[18px] font-bold text-white">
                    {drawing ? "מצייר... הרם את האצבע לסיום - החץ יתיישר לבד" : "צייר את המסלול: פנייה ואז ישר — המערכת תיישר לך לחץ נקי"}
                  </p>
                )}
                {isEditing && selected && selected.type !== "waypoint" && selected.type !== "free-arrow" && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); deleteSelected(); }} className="absolute left-3 top-3 z-30 rounded-2xl bg-[#DC2626] px-4 py-2 text-[18px] font-extrabold text-white shadow-lg">
                    🗑️ מחק
                  </button>
                )}
                <div className="absolute inset-x-3 bottom-3 z-10 rounded-2xl bg-white p-4 shadow-2xl sm:inset-x-4 sm:bottom-4">
                  <p className="text-[22px] font-extrabold leading-snug [overflow-wrap:anywhere]">{photo.text}</p>
                </div>
              </div>
            </div>

            {isEditing && selected && selected.type === "waypoint" && (
              <div className="mt-4 rounded-[24px] bg-white p-4 shadow-sm">
                <p className="text-[20px] font-extrabold">נקודת ציון נבחרה — עריכת טקסט</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {WAYPOINT_PRESETS.map((t) => (
                    <button key={t} type="button" onClick={() => updateSelectedWaypoint({ text: t })} aria-pressed={selected.text === t} className={`min-h-[52px] rounded-2xl border-[3px] px-2 text-[18px] font-extrabold ${selected.text === t ? "border-[#16A34A] bg-[#F0FDF4] text-[#166534]" : "border-slate-300 bg-white"}`}>
                      {t}
                    </button>
                  ))}
                </div>
                <label className="mt-3 block text-[18px] font-bold text-slate-700" htmlFor="waypoint-free-text">טקסט משלך</label>
                <input
                  id="waypoint-free-text"
                  value={waypointText}
                  onChange={(e) => { setWaypointText(e.target.value); updateSelectedWaypoint({ text: e.target.value }); }}
                  placeholder="כתוב טקסט משלך"
                  className="mt-1 w-full rounded-2xl border-[3px] border-slate-300 px-3 py-3 text-[19px] font-bold [overflow-wrap:anywhere]"
                />
                <p className="mt-3 text-[18px] font-bold text-slate-700">צבע התווית:</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => updateSelectedWaypoint({ color: "green" })} aria-pressed={selected.color !== "dark"} className={`min-h-[52px] rounded-2xl border-[3px] px-2 text-[18px] font-extrabold text-white ${selected.color !== "dark" ? "border-[#16A34A] bg-[#16A34A]" : "border-slate-300 bg-[#16A34A]/70"}`}>
                    ירוק #16A34A
                  </button>
                  <button type="button" onClick={() => updateSelectedWaypoint({ color: "dark" })} aria-pressed={selected.color === "dark"} className={`min-h-[52px] rounded-2xl border-[3px] px-2 text-[18px] font-extrabold text-white ${selected.color === "dark" ? "border-[#111827] bg-[#111827]" : "border-slate-300 bg-[#111827]/70"}`}>
                    כהה #111827
                  </button>
                </div>
                <button type="button" onClick={deleteSelected} className="mt-4 w-full rounded-2xl bg-[#DC2626] px-4 py-3 text-[19px] font-extrabold text-white">🗑️ מחק נקודת ציון</button>
              </div>
            )}

            {isEditing && selected && selected.type === "free-arrow" && (
              <div className="mt-4 rounded-[24px] bg-white p-4 shadow-sm">
                <p className="text-[20px] font-extrabold">חץ חופשי נבחר — נקי וסימטרי</p>
                <p className="mt-1 text-[18px] font-semibold text-slate-700">גרור את החץ להזזה, או משוך את שתי הידיות הירוקות (פנייה וסוף) לדיוק — החץ יתיישר לבד.</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { deleteSelected(); setTool("free-arrow"); }} className="min-h-[56px] rounded-2xl border-[3px] border-[#16A34A] bg-[#F0FDF4] px-2 text-[18px] font-extrabold text-[#166534]">✏️ צייר מחדש</button>
                  <button type="button" onClick={deleteSelected} className="min-h-[56px] rounded-2xl bg-[#DC2626] px-2 text-[18px] font-extrabold text-white">🗑️ מחק</button>
                </div>
                {undoStack.length > 0 && (
                  <button type="button" onClick={undoLast} className="mt-2 w-full min-h-[52px] rounded-2xl border-[3px] border-slate-300 bg-white px-2 text-[18px] font-extrabold">↩️ בטל (Undo)</button>
                )}
              </div>
            )}

            {isEditing && selected && selected.type !== "waypoint" && selected.type !== "free-arrow" && (
              <div className="mt-4 rounded-[24px] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[20px] font-extrabold">סימון נבחר: {TOOL_LABELS[selected.type]}</p>
                  <button type="button" onClick={deleteSelected} className="rounded-2xl bg-[#DC2626] px-4 py-2 text-[18px] font-extrabold text-white">🗑️ מחק</button>
                </div>
                {(selected.type === "arrow" || selected.type === "long-arrow") && (
                  <div className="mt-3">
                    <p className="text-[18px] font-bold text-slate-700">סובב את החץ:</p>
                    <div className="mt-2 grid grid-cols-4 gap-2">
                      {[
                        { label: "ישר", deg: 0 },
                        { label: "ימינה", deg: 90 },
                        { label: "שמאלה", deg: 270 },
                        { label: "אחורה", deg: 180 },
                      ].map((o) => (
                        <button key={o.label} type="button" onClick={() => rotateSelected(o.deg)} aria-pressed={selected.rotation === o.deg} className={`min-h-[52px] rounded-2xl border-[3px] px-2 text-[18px] font-extrabold ${selected.rotation === o.deg ? "border-[#16A34A] bg-[#F0FDF4] text-[#166534]" : "border-slate-300 bg-white"}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {selected.type !== "arrow" && selected.type !== "long-arrow" && <p className="mt-2 text-[18px] font-semibold text-slate-700">גרור את הסימון למקום הנכון, או מחק אותו.</p>}
              </div>
            )}

            <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`h-3 rounded-full ${i === step ? "w-10 bg-[#1D4ED8]" : "w-3 bg-slate-300"}`} />
              ))}
            </div>
          </section>
        ) : (
          <section aria-label="הגעת" className="mt-5 rounded-[28px] bg-white p-6 text-center shadow-[0_14px_40px_rgba(15,23,42,0.14)]">
            <p className="text-[52px] leading-none" aria-hidden="true">🎉</p>
            <h2 className="mt-3 text-[36px] font-extrabold">הגעת!</h2>
            <p className="mt-2 text-[23px] font-bold">כנס לקבלה, קומה 2</p>
            <a href="tel:081234567" className="mt-5 flex min-h-[64px] items-center justify-center gap-3 rounded-2xl bg-[#DC2626] px-4 text-[22px] font-extrabold text-white shadow-lg">
              <Phone className="h-6 w-6" aria-hidden="true" />
              התקשר למרפאה
            </a>
            <button type="button" onClick={() => { setFinished(false); setStep(0); }} className="mt-3 inline-flex min-h-[56px] items-center gap-2 rounded-2xl border-[3px] border-slate-300 px-5 text-[20px] font-extrabold">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
              ראה את התמונות שוב
            </button>
          </section>
        )}

        <p className="mt-8 text-center text-[18px] font-semibold text-slate-800">MVP ראשוני — תמונות רחוב אמיתיות של העצמאות 40</p>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-slate-200 bg-white px-3 pb-3 pt-3 shadow-[0_-10px_30px_rgba(15,23,42,0.12)]">
        <div className="mx-auto grid max-w-3xl grid-cols-3 gap-2">
          <button
            type="button"
            onClick={goBack}
            disabled={!finished && step === 0}
            className="flex min-h-[64px] items-center justify-center gap-1 rounded-2xl bg-slate-200 px-2 text-[20px] font-extrabold text-[#0F172A] disabled:opacity-45"
          >
            <ChevronLeft className="hidden h-6 w-6 sm:block" aria-hidden="true" />
            חזור
          </button>
          <button
            type="button"
            onClick={goNext}
            className="flex min-h-[64px] items-center justify-center gap-1 rounded-2xl bg-[#1D4ED8] px-2 text-[20px] font-extrabold text-white shadow-md"
          >
            {finished ? "התחל מחדש" : step === 2 ? "הגעתי ✓" : "הבא"}
            {!finished && step < 2 && <ArrowLeft className="h-6 w-6 shrink-0" aria-hidden="true" />}
          </button>
          <a href="tel:081234567" className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl bg-[#DC2626] px-2 text-[20px] font-extrabold text-white shadow-md">
            <Phone className="h-6 w-6 shrink-0" aria-hidden="true" />
            <span className="[overflow-wrap:anywhere]">התקשר למרפאה</span>
          </a>
        </div>
        <p className="mt-2 text-center text-[18px] font-bold text-slate-800">תביא איתך: ת.ז + כרטיס קופה + הפניה</p>
      </div>
    </div>
  );
}
