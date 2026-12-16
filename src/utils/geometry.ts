import type { Pt } from "../types/navishop";

export function uid(): string {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Deviation from a straight line at p (0 = straight through, 90 = right-angle turn). */
export function turnDeviationDeg(a: Pt, p: Pt, b: Pt, aspect: number): number {
  const v1x = (a.x - p.x) * aspect;
  const v1y = a.y - p.y;
  const v2x = (b.x - p.x) * aspect;
  const v2y = b.y - p.y;
  const l1 = Math.hypot(v1x, v1y) || 1;
  const l2 = Math.hypot(v2x, v2y) || 1;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
  return 180 - (Math.acos(cos) * 180) / Math.PI;
}

export function smoothPoints(pts: Pt[], aspect: number): Pt[] {
  let cur = pts.map((p) => ({ ...p }));
  for (let pass = 0; pass < 2; pass++) {
    cur = cur.map((p, i) => {
      if (i === 0 || i === cur.length - 1) return { ...p };
      if (turnDeviationDeg(cur[i - 1], p, cur[i + 1], aspect) > 70) return { ...p };
      const a = cur[i - 1];
      const b = cur[i + 1];
      return { x: (a.x + p.x * 2 + b.x) / 4, y: (a.y + p.y * 2 + b.y) / 4 };
    });
  }
  return cur;
}

export function findCornerIndex(pts: Pt[], aspect: number): number {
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

function distToSegment(p: Pt, a: Pt, b: Pt, aspect: number): number {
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

export function cleanDrawnPoints(raw: Pt[], aspect: number): Pt[] | null {
  const filtered: Pt[] = [];
  for (const p of raw) {
    const last = filtered[filtered.length - 1];
    if (!last || Math.hypot((p.x - last.x) * aspect, p.y - last.y) > 0.4) {
      filtered.push({ ...p });
    }
  }
  if (filtered.length < 3) return null;
  const smoothed = smoothPoints(filtered, aspect);
  const simplified = rdp(smoothed, 1.8, aspect);
  if (simplified.length < 2) return null;
  while (simplified.length > 2) {
    const a = simplified[simplified.length - 2];
    const b = simplified[simplified.length - 1];
    if (Math.hypot((b.x - a.x) * aspect, b.y - a.y) < 3) simplified.pop();
    else break;
  }
  if (simplified.length < 2) return null;
  return simplified;
}

export function freeArrowParts(points: Pt[], aspect: number, scale: number = 1) {
  if (!points || points.length < 2) return null;
  const tip = points[points.length - 1];
  const prev = points[points.length - 2];
  let dx = (tip.x - prev.x) * aspect;
  let dy = tip.y - prev.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const px = -dy;
  const py = dx;
  const s = Math.min(2.2, Math.max(0.5, scale));
  const arrowLen = 6.2 * s;
  const halfW = 2.6 * s;
  const baseU = tip.x * aspect - dx * arrowLen;
  const baseV = tip.y - dy * arrowLen;
  const toPct = (u: number, v: number): Pt => ({ x: u / aspect, y: v });
  const tipP = { x: tip.x, y: tip.y };
  const left = toPct(baseU + px * halfW, baseV + py * halfW);
  const right = toPct(baseU - px * halfW, baseV - py * halfW);
  const base = toPct(baseU, baseV);
  const shaft = [...points.slice(0, -1), base];
  return { shaft, head: [tipP, left, right], base };
}

/**
 * Compresses an uploaded photo on an offscreen canvas to fit safely under
 * Firestore document payload limits (target <= 280KB base64 data URL).
 */
export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("יש לבחור קובץ תמונה בלבד");
  }

  const bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("לא ניתן לקרוא את התמונה שנבחרה"));
    };
    img.src = url;
  });

  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(bitmap.naturalWidth, bitmap.naturalHeight));
  let width = Math.max(1, Math.round(bitmap.naturalWidth * scale));
  let height = Math.max(1, Math.round(bitmap.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("הדפדפן לא תומך בעיבוד תמונה");

  const qualities = [0.8, 0.68, 0.54, 0.42];
  for (let attempt = 0; attempt < qualities.length; attempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", qualities[attempt]);
    if (dataUrl.length <= 320_000) {
      return dataUrl;
    }
    width = Math.round(width * 0.8);
    height = Math.round(height * 0.8);
  }

  throw new Error("התמונה גדולה מדי לשמירה בענן, נסה תמונה קטנה יותר");
}
