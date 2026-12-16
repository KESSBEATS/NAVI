import React, { useEffect, useRef, useState } from "react";
import type { Marker, MarkerType, Pt } from "../types/navishop";
import {
  cleanDrawnPoints,
  findCornerIndex,
  smoothPoints,
  uid,
} from "../utils/geometry";
import { FreeArrowSvg, MarkerView } from "./MarkersOverlay";

interface StreetPhotoStageProps {
  imageSrc: string;
  alt: string;
  markers: Marker[];
  isEditing: boolean;
  tool: MarkerType;
  selectedId: string | null;
  onSelectMarker: (id: string | null) => void;
  onChangeMarkers: (nextMarkers: Marker[], addedId?: string) => void;
  onRequestWaypointReplace: (pt: Pt) => void;
  onSwipeNext?: () => void;
  onSwipePrev?: () => void;
}

export function StreetPhotoStage({
  imageSrc,
  alt,
  markers,
  isEditing,
  tool,
  selectedId,
  onSelectMarker,
  onChangeMarkers,
  onRequestWaypointReplace,
  onSwipeNext,
  onSwipePrev,
}: StreetPhotoStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [imageAspect, setImageAspect] = useState<number>(16 / 9);
  const [imgFailed, setImgFailed] = useState(false);

  const [dragId, setDragId] = useState<string | null>(null);
  const [resizeState, setResizeState] = useState<{
    id: string;
    startY: number;
    startScale: number;
  } | null>(null);
  const [handleDrag, setHandleDrag] = useState<{
    id: string;
    index: number;
  } | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [drawPoints, setDrawPoints] = useState<Pt[]>([]);

  const drawingRef = useRef(false);
  const drawPointsRef = useRef<Pt[]>([]);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  // Drag marker position
  useEffect(() => {
    if (!dragId) return;
    const onMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));

      const target = markers.find((m) => m.id === dragId);
      if (!target) return;

      if (target.type === "free-arrow" && target.points?.length) {
        const dx = x - target.x;
        const dy = y - target.y;
        onChangeMarkers(
          markers.map((m) =>
            m.id === dragId
              ? {
                  ...m,
                  x,
                  y,
                  points: (m.points ?? []).map((p) => ({
                    x: Math.min(98, Math.max(2, p.x + dx)),
                    y: Math.min(98, Math.max(2, p.y + dy)),
                  })),
                }
              : m
          )
        );
      } else {
        onChangeMarkers(
          markers.map((m) => (m.id === dragId ? { ...m, x, y } : m))
        );
      }
    };
    const onUp = () => setDragId(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragId, markers, onChangeMarkers]);

  // Drag corner resize handle
  useEffect(() => {
    if (!resizeState) return;
    const onMove = (e: PointerEvent) => {
      const delta = (e.clientY - resizeState.startY) / 90;
      const nextScale = Number(
        Math.min(2.2, Math.max(0.5, resizeState.startScale + delta)).toFixed(2)
      );
      onChangeMarkers(
        markers.map((m) =>
          m.id === resizeState.id ? { ...m, scale: nextScale } : m
        )
      );
    };
    const onUp = () => setResizeState(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [resizeState, markers, onChangeMarkers]);

  // Drag free-arrow handles
  useEffect(() => {
    if (!handleDrag) return;
    const onMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(96, Math.max(4, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(94, Math.max(6, ((e.clientY - rect.top) / rect.height) * 100));

      onChangeMarkers(
        markers.map((m) => {
          if (m.id !== handleDrag.id || !m.points?.length) return m;
          const points = m.points.map((pt, i) =>
            i === handleDrag.index ? { x, y } : pt
          );
          return { ...m, x: points[0].x, y: points[0].y, points };
        })
      );
    };
    const onUp = () => {
      onChangeMarkers(
        markers.map((m) => {
          if (m.id !== handleDrag.id || !m.points?.length) return m;
          const cleaned = cleanDrawnPoints(m.points, imageAspect);
          if (!cleaned) return m;
          return { ...m, x: cleaned[0].x, y: cleaned[0].y, points: cleaned };
        })
      );
      setHandleDrag(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [handleDrag, markers, imageAspect, onChangeMarkers]);

  const pointFromEvent = (
    e: React.PointerEvent | React.MouseEvent,
    el: HTMLElement
  ): Pt => {
    const rect = el.getBoundingClientRect();
    return {
      x: Math.min(98, Math.max(2, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.min(98, Math.max(2, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditing || dragId || resizeState || drawingRef.current) {
      drawingRef.current = false;
      return;
    }
    if (tool === "free-arrow") return;
    const p = pointFromEvent(e, e.currentTarget);
    if (tool === "waypoint" && markers.some((m) => m.type === "waypoint")) {
      onRequestWaypointReplace(p);
      return;
    }
    const base: Marker = {
      id: uid(),
      type: tool,
      x: p.x,
      y: p.y,
      rotation: 0,
      scale: 1,
    };
    const next: Marker =
      tool === "waypoint"
        ? { ...base, text: "הבניין כאן", color: "green" }
        : base;
    onChangeMarkers([...markers, next], next.id);
    onSelectMarker(next.id);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditing) {
      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      return;
    }
    if (tool !== "free-arrow") return;
    e.preventDefault();
    const p = pointFromEvent(e, e.currentTarget);
    drawingRef.current = true;
    drawPointsRef.current = [p];
    setDrawPoints([p]);
    setDrawing(true);
    onSelectMarker(null);
    try {
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore capture issues
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current) return;
    const p = pointFromEvent(e, e.currentTarget);
    drawPointsRef.current = [...drawPointsRef.current, p];
    setDrawPoints(drawPointsRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditing && swipeStartRef.current) {
      const dx = e.clientX - swipeStartRef.current.x;
      const dy = e.clientY - swipeStartRef.current.y;
      swipeStartRef.current = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        if (dx < 0) onSwipeNext?.();
        else onSwipePrev?.();
      }
      return;
    }
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setDrawing(false);
    const raw = drawPointsRef.current;
    drawPointsRef.current = [];
    setDrawPoints([]);
    const cleaned = cleanDrawnPoints(raw, imageAspect);
    if (!cleaned) return;
    const next: Marker = {
      id: uid(),
      type: "free-arrow",
      x: cleaned[0].x,
      y: cleaned[0].y,
      rotation: 0,
      scale: 1,
      points: cleaned,
    };
    onChangeMarkers([...markers, next], next.id);
    onSelectMarker(next.id);
  };

  const startDrag = (m: Marker) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectMarker(m.id);
    setDragId(m.id);
  };

  const startResize = (m: Marker) => (e: React.PointerEvent) => {
    onSelectMarker(m.id);
    setResizeState({
      id: m.id,
      startY: e.clientY,
      startScale: m.scale ?? 1,
    });
  };

  const startHandleDrag = (id: string, index: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onSelectMarker(id);
    setHandleDrag({ id, index });
  };

  const selected = markers.find((m) => m.id === selectedId) ?? null;
  const freeMarkers = markers.filter((m) => m.type === "free-arrow");

  const liveDrawPoints =
    drawPoints.length > 2 ? smoothPoints(drawPoints, imageAspect) : drawPoints;
  const drawPreviewD =
    liveDrawPoints.length > 1
      ? liveDrawPoints
          .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
          .join(" ")
      : "";

  return (
    <div
      ref={stageRef}
      onClick={handleStageClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        aspectRatio: String(imageAspect),
        touchAction: isEditing && tool === "free-arrow" ? "none" : "pan-y",
      }}
      className={`relative w-full overflow-hidden rounded-2xl bg-slate-900 ${
        isEditing
          ? "cursor-crosshair ring-2 ring-[#15803D]"
          : "ring-1 ring-slate-200"
      }`}
    >
      {!imgFailed ? (
        <img
          src={imageSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth, naturalHeight } = e.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) {
              setImageAspect(naturalWidth / naturalHeight);
            }
          }}
          onError={() => setImgFailed(true)}
          className="block h-full w-full select-none object-fill"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-slate-800 p-6 text-center text-white">
          <p className="text-base font-bold">לא ניתן לטעון את התמונה</p>
        </div>
      )}

      {freeMarkers.map((m) => (
        <FreeArrowSvg
          key={m.id}
          points={m.points ?? []}
          aspect={imageAspect}
          scale={m.scale ?? 1}
          selected={m.id === selectedId}
          editing={isEditing}
          onSelect={startDrag(m)}
        />
      ))}

      {markers.map((m) => (
        <MarkerView
          key={m.id}
          marker={m}
          editing={isEditing}
          selected={m.id === selectedId}
          onSelect={startDrag(m)}
          onStartResize={startResize(m)}
        />
      ))}

      {isEditing &&
        selected?.type === "free-arrow" &&
        selected.points &&
        selected.points.length > 1 &&
        (() => {
          const ci = findCornerIndex(selected.points, imageAspect);
          const cornerIdx = ci >= 0 ? ci : Math.floor(selected.points.length / 2);
          const endIdx = selected.points.length - 1;
          const handles = [
            { idx: cornerIdx, label: "ידית פנייה" },
            { idx: endIdx, label: "ידית קצה" },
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
                className="absolute z-40 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing"
                style={{ left: `${pt.x}%`, top: `${pt.y}%`, touchAction: "none" }}
              >
                <span className="h-4 w-4 rounded-full border-2 border-white bg-[#15803D] shadow" />
              </button>
            );
          });
        })()}

      {drawing && drawPoints.length > 1 && (
        <div className="pointer-events-none absolute inset-0 z-30" aria-hidden="true">
          <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path
              d={drawPreviewD}
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={drawPreviewD}
              fill="none"
              stroke="#15803D"
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      )}

      {isEditing && tool === "free-arrow" && (
        <p className="pointer-events-none absolute inset-x-3 top-3 z-30 rounded-lg bg-black/65 px-3 py-1.5 text-center text-xs font-bold text-white sm:text-sm">
          {drawing ? "שחרר את האצבע לסיום" : "צייר קו באצבע על התמונה"}
        </p>
      )}
    </div>
  );
}
