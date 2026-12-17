import React, { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Navigation,
  Phone,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Share2,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { BuildingSceneDiagram } from "./components/BuildingSceneDiagram";
import { EditorAdjacentTray } from "./components/EditorAdjacentTray";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { StreetPhotoStage } from "./components/StreetPhotoStage";
import {
  auth,
  loadClinicGuide,
  saveClinicGuideToCloud,
  signInClinicOwner,
  testConnection,
} from "./lib/firebase";
import {
  CLINIC_ID,
  cloneDefaultSteps,
  createAddedStep,
  DEFAULT_CLINIC,
  DEFAULT_STEPS,
  getRouteStepCount,
  makeStepKey,
  MAX_STEPS_PER_ROUTE,
  type ClinicConfig,
  type EditorTool,
  type Marker,
  type MarkerType,
  type Pt,
  type RouteKey,
  type StepGuideData,
  type StepKey,
} from "./types/navishop";
import { compressImageFile, uid } from "./utils/geometry";

type PatientStage = "start" | "route" | "step" | "done";

function parseInitialParams(): {
  route: RouteKey;
  hasExplicitRoute: boolean;
  edit: boolean;
} {
  if (typeof window === "undefined") {
    return { route: "A", hasExplicitRoute: false, edit: false };
  }
  const params = new URLSearchParams(window.location.search);
  const routeParam = params.get("route");
  const editParam = params.get("edit");
  return {
    route: routeParam === "B" ? "B" : "A",
    hasExplicitRoute: routeParam === "A" || routeParam === "B",
    edit: editParam === "1" || editParam === "true",
  };
}

function NaviShopApp() {
  const initial = parseInitialParams();

  const [stage, setStage] = useState<PatientStage>(
    initial.hasExplicitRoute ? "step" : "start"
  );
  const [route, setRoute] = useState<RouteKey>(initial.route);
  const [step, setStep] = useState<number>(0);

  const [clinic, setClinic] = useState<ClinicConfig>(DEFAULT_CLINIC);
  const [steps, setSteps] = useState<Record<StepKey, StepGuideData>>(() =>
    cloneDefaultSteps()
  );

  const [isEditing, setIsEditing] = useState(initial.edit);
  const [showClinicEdit, setShowClinicEdit] = useState(false);
  const [tool, setTool] = useState<EditorTool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ key: StepKey; id: string }>>(
    []
  );
  const [pendingWaypoint, setPendingWaypoint] = useState<Pt | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [cloudStepKeys, setCloudStepKeys] = useState<StepKey[]>([]);
  const [addingPhotosRoute, setAddingPhotosRoute] = useState<RouteKey | null>(
    null
  );
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [moveNotice, setMoveNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [speaking, setSpeaking] = useState(false);
  const speechSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    return unsub;
  }, []);

  useEffect(() => {
    testConnection();
    loadClinicGuide(CLINIC_ID)
      .then((loaded) => {
        setClinic(loaded.clinic);
        setSteps(loaded.steps);
        setCloudStepKeys(loaded.existingStepKeys);
      })
      .catch(() => {
        // Fallback to bundled Haatzmaut 40 defaults
      });
  }, []);

  const stopSpeech = () => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    stopSpeech();
    setPendingWaypoint(null);
    setMoveNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, route, step, isEditing]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeRouteCount = getRouteStepCount(clinic, route);
  const lastStepIndex = Math.max(0, activeRouteCount - 1);
  const safeStep = Math.min(Math.max(0, step), lastStepIndex);
  const currentKey = makeStepKey(route, safeStep);
  const currentStep =
    steps[currentKey] ?? createAddedStep(route, safeStep);
  const activeImageSrc =
    currentStep.customImageDataUrl || currentStep.defaultImage;
  const selected =
    currentStep.markers.find((m) => m.id === selectedId) ?? null;

  const telHref = `tel:${clinic.phone.replace(/\s+/g, "")}`;
  const wazeHref = `https://waze.com/ul?q=${encodeURIComponent(clinic.wazeQuery)}`;

  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "";
  const patientUrl = baseUrl;
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${clinic.name} (${clinic.addressLine}, ${clinic.floor})\nהנה קישור הגעה קצר:\n${patientUrl}`
  )}`;

  const toggleSpeak = () => {
    if (!speechSupported) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(currentStep.text);
    utterance.lang = "he-IL";
    utterance.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const heVoice = voices.find((v) => v.lang.toLowerCase().startsWith("he"));
    if (heVoice) utterance.voice = heVoice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const enterEditMode = () => {
    setIsEditing(true);
    setSaveError(null);
    setSaveNotice(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("edit", "1");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const exitEditMode = () => {
    setIsEditing(false);
    setSelectedId(null);
    setPendingWaypoint(null);
    setShowClinicEdit(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("edit");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleChangeMarkers = (nextMarkers: Marker[], addedId?: string) => {
    setSteps((prev) => ({
      ...prev,
      [currentKey]: { ...prev[currentKey], markers: nextMarkers },
    }));
    if (addedId) {
      setUndoStack((prev) => [...prev, { key: currentKey, id: addedId }]);
    }
    setPendingWaypoint(null);
    setDirty(true);
    setSaveNotice(null);
  };

  const handleAddMarkerAtCenter = (t: MarkerType) => {
    if (t === "waypoint" && currentStep.markers.some((m) => m.type === "waypoint")) {
      setPendingWaypoint({ x: 50, y: 46 });
      setTool("select");
      return;
    }
    const next: Marker = {
      id: uid(),
      type: t,
      x: 50,
      y: 50,
      rotation: 0,
      scale: 1,
      ...(t === "waypoint" ? { text: "הבניין כאן", color: "green" } : {}),
    };
    handleChangeMarkers([...currentStep.markers, next], next.id);
    setSelectedId(next.id);
    setTool("select");
  };

  const handleUpdateMarker = (id: string, patch: Partial<Marker>) => {
    setSteps((prev) => ({
      ...prev,
      [currentKey]: {
        ...prev[currentKey],
        markers: prev[currentKey].markers.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      },
    }));
    setDirty(true);
  };

  const handleDeleteMarker = (id: string) => {
    setSteps((prev) => ({
      ...prev,
      [currentKey]: {
        ...prev[currentKey],
        markers: prev[currentKey].markers.filter((m) => m.id !== id),
      },
    }));
    if (selectedId === id) setSelectedId(null);
    setDirty(true);
  };

  const handleUndo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((prev) => prev.slice(0, -1));
    setSteps((prev) => ({
      ...prev,
      [last.key]: {
        ...prev[last.key],
        markers: prev[last.key].markers.filter((m) => m.id !== last.id),
      },
    }));
    if (selectedId === last.id) setSelectedId(null);
    setDirty(true);
  };

  const confirmReplaceWaypoint = () => {
    if (!pendingWaypoint) return;
    const next: Marker = {
      id: uid(),
      type: "waypoint",
      x: pendingWaypoint.x,
      y: pendingWaypoint.y,
      rotation: 0,
      scale: 1,
      text: "הבניין כאן",
      color: "green",
    };
    const filtered = currentStep.markers.filter((m) => m.type !== "waypoint");
    handleChangeMarkers([...filtered, next], next.id);
    setSelectedId(next.id);
    setPendingWaypoint(null);
  };

  const handleUpdateStep = (patch: Partial<StepGuideData>) => {
    setSteps((prev) => ({
      ...prev,
      [currentKey]: {
        ...(prev[currentKey] ?? createAddedStep(route, safeStep)),
        ...patch,
      },
    }));
    setDirty(true);
    setSaveNotice(null);
  };

  const handleUpdateClinic = (patch: Partial<ClinicConfig>) => {
    setClinic((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setSaveNotice(null);
  };

  const handleAddPhotosToRoute = async (
    targetRoute: RouteKey,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    const existingCount = getRouteStepCount(clinic, targetRoute);
    const availableSlots = MAX_STEPS_PER_ROUTE - existingCount;
    if (availableSlots <= 0) {
      setSaveError(`ניתן להוסיף עד ${MAX_STEPS_PER_ROUTE} תמונות למסלול`);
      return;
    }

    const picked = Array.from(files).slice(0, availableSlots);
    const insertAt =
      targetRoute === route
        ? Math.min(existingCount, safeStep + 1)
        : existingCount;

    setAddingPhotosRoute(targetRoute);
    setSaveError(null);
    setSaveNotice(null);

    try {
      const compressedUrls: string[] = [];
      for (const file of picked) {
        const dataUrl = await compressImageFile(file);
        compressedUrls.push(dataUrl);
      }

      if (compressedUrls.length === 0) return;
      const insertedCount = compressedUrls.length;
      const newCount = existingCount + insertedCount;

      setSteps((prev) => {
        const next = { ...prev };
        for (let i = existingCount - 1; i >= insertAt; i--) {
          const oldKey = makeStepKey(targetRoute, i);
          const newIdx = i + insertedCount;
          const newKey = makeStepKey(targetRoute, newIdx);
          const source = prev[oldKey] ?? createAddedStep(targetRoute, i);
          next[newKey] = {
            ...source,
            route: targetRoute,
            step: newIdx,
          };
        }
        compressedUrls.forEach((url, offset) => {
          const idx = insertAt + offset;
          const k = makeStepKey(targetRoute, idx);
          next[k] = createAddedStep(targetRoute, idx, url);
        });
        return next;
      });

      setClinic((prev) => ({
        ...prev,
        ...(targetRoute === "A"
          ? { routeAStepCount: newCount }
          : { routeBStepCount: newCount }),
      }));

      setUndoStack((prev) =>
        prev.filter((entry) => !entry.key.startsWith(`${targetRoute}-`))
      );
      setRoute(targetRoute);
      setStep(insertAt);
      setSelectedId(null);
      setDirty(true);
      if (files.length > availableSlots) {
        setSaveError(
          `נוספו ${compressedUrls.length} תמונות (הגבלה של ${MAX_STEPS_PER_ROUTE} תמונות למסלול)`
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "שגיאה בטעינת התמונות"
      );
    } finally {
      setAddingPhotosRoute(null);
    }
  };

  const handleMoveCurrentStep = (delta: -1 | 1) => {
    const targetIdx = safeStep + delta;
    if (targetIdx < 0 || targetIdx >= activeRouteCount) return;

    const fromKey = makeStepKey(route, safeStep);
    const toKey = makeStepKey(route, targetIdx);

    setSteps((prev) => {
      const fromData = prev[fromKey] ?? createAddedStep(route, safeStep);
      const toData = prev[toKey] ?? createAddedStep(route, targetIdx);
      return {
        ...prev,
        [fromKey]: { ...toData, route, step: safeStep },
        [toKey]: { ...fromData, route, step: targetIdx },
      };
    });

    setUndoStack((prev) =>
      prev.map((entry) => {
        if (entry.key === fromKey) return { ...entry, key: toKey };
        if (entry.key === toKey) return { ...entry, key: fromKey };
        return entry;
      })
    );

    setStep(targetIdx);
    setSelectedId(null);
    setDirty(true);
    setSaveNotice(null);
    window.setTimeout(() => {
      setMoveNotice(`התמונה הועברה לשלב ${targetIdx + 1}`);
    }, 0);
  };

  const handleDeleteCurrentStep = () => {
    if (activeRouteCount <= 1) return;
    const newCount = activeRouteCount - 1;
    setSteps((prev) => {
      const next = { ...prev };
      for (let i = safeStep; i < newCount; i++) {
        const curK = makeStepKey(route, i);
        const nextK = makeStepKey(route, i + 1);
        const source = prev[nextK] ?? createAddedStep(route, i + 1);
        next[curK] = {
          ...source,
          route,
          step: i,
        };
      }
      delete next[makeStepKey(route, newCount)];
      return next;
    });
    setClinic((prev) => ({
      ...prev,
      ...(route === "A"
        ? { routeAStepCount: newCount }
        : { routeBStepCount: newCount }),
    }));
    setUndoStack((prev) =>
      prev.filter((entry) => !entry.key.startsWith(`${route}-`))
    );
    setStep(Math.min(safeStep, newCount - 1));
    setSelectedId(null);
    setDirty(true);
    setSaveNotice(null);
  };

  const handleSave = async () => {
    setBusy(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      if (!auth.currentUser) {
        await signInClinicOwner();
      }
      const saved = await saveClinicGuideToCloud({
        clinicId: CLINIC_ID,
        clinic,
        steps,
        previousStepKeys: cloudStepKeys,
      });
      setCloudStepKeys(saved.existingStepKeys);
      setDirty(false);
      setSaveNotice("נשמר בענן");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "השמירה לא הצליחה";
      setSaveError(
        msg.includes("Missing or insufficient permissions")
          ? "אין הרשאת שמירה מחשבון זה"
          : msg
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(patientUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // ==================== EDIT MODE (ZERO-SCROLL STUDIO) ====================
  if (isEditing) {
    return (
      <div
        dir="rtl"
        lang="he"
        className="flex h-dvh flex-col overflow-hidden bg-[#F8FAFC] text-[#0F172A]"
      >
        {/* Single-Row Compact Studio Top Bar */}
        <header className="shrink-0 border-b border-slate-200 bg-white px-3 py-2">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
            {/* Active Route Segmented Control */}
            <div className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(["A", "B"] as RouteKey[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRoute(r);
                    setStep(0);
                    setSelectedId(null);
                    setTool("select");
                  }}
                  className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 text-xs font-extrabold transition-colors ${
                    route === r
                      ? "bg-[#1D4ED8] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {r === "A" ? "שוק" : "מרכזית"}
                </button>
              ))}
            </div>

            {/* Compact Actions */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowClinicEdit(true)}
                className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">פרטים ושיתוף</span>
                <span className="sm:hidden">פרטים</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-xl bg-[#15803D] px-3 text-xs font-extrabold text-white shadow-sm hover:bg-green-800 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {busy
                    ? "שומר…"
                    : user
                    ? dirty
                      ? "שמור*"
                      : "שמור"
                    : "התחבר ושמור"}
                </span>
              </button>
              <button
                type="button"
                onClick={exitEditMode}
                className="min-h-[36px] whitespace-nowrap rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                תצוגת לקוח
              </button>
            </div>
          </div>
        </header>

        {/* Locked Studio Body (Zero Vertical Page Scroll) */}
        <main className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-2 px-3 py-2">
          {/* Filmstrip: Live Thumbnails + Insert After + Reorder */}
          <div className="flex shrink-0 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
              {Array.from({ length: activeRouteCount }, (_, idx) => {
                const k = makeStepKey(route, idx);
                const item = steps[k] ?? createAddedStep(route, idx);
                const thumb = item.customImageDataUrl || item.defaultImage;
                const active = safeStep === idx;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setStep(idx);
                      setSelectedId(null);
                      setTool("select");
                    }}
                    aria-label={`שלב ${idx + 1}`}
                    aria-current={active ? "step" : undefined}
                    className={`relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-900 transition-transform ${
                      active
                        ? "ring-2 ring-[#1D4ED8] ring-offset-1"
                        : "opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={thumb}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute top-0.5 right-0.5 rounded px-1 text-[10px] font-extrabold tabular-nums ${
                        active
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-black/70 text-white"
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </button>
                );
              })}

              {activeRouteCount < MAX_STEPS_PER_ROUTE && (
                <label className="flex h-11 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-dashed border-[#15803D]/60 bg-[#F0FDF4] px-2.5 text-xs font-extrabold text-[#15803D] hover:bg-green-100">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {addingPhotosRoute === route
                      ? "מעלה…"
                      : `אחרי ${safeStep + 1}`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={addingPhotosRoute !== null}
                    onChange={(e) => {
                      const files = e.target.files;
                      void handleAddPhotosToRoute(route, files);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {activeRouteCount > 1 && (
              <div className="flex shrink-0 items-center gap-1 border-r border-slate-200 pr-2">
                {safeStep > 0 && (
                  <button
                    type="button"
                    onClick={() => handleMoveCurrentStep(-1)}
                    aria-label={`הקדם לשלב ${safeStep}`}
                    className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">הקדם</span>
                  </button>
                )}
                {safeStep < activeRouteCount - 1 && (
                  <button
                    type="button"
                    onClick={() => handleMoveCurrentStep(1)}
                    aria-label={`הזז לשלב ${safeStep + 2}`}
                    className="flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <span className="hidden sm:inline">הזז</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Inline Compact Notices (Only When Relevant) */}
          {(saveError || saveNotice || moveNotice || pendingWaypoint) && (
            <div className="shrink-0 space-y-1.5">
              {saveError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-bold text-[#B91C1C]"
                >
                  {saveError}
                </p>
              )}
              {(saveNotice || moveNotice) && !saveError && (
                <p className="rounded-xl bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D]">
                  {moveNotice || saveNotice}
                  {saveNotice && dirty ? " · יש שינויים חדשים" : ""}
                </p>
              )}
              {pendingWaypoint && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-[#EFF6FF] px-3 py-1.5">
                  <p className="min-w-0 flex-1 text-xs font-bold">
                    נקודת ציון אחת לתמונה — להחליף את הקיימת?
                  </p>
                  <button
                    type="button"
                    onClick={confirmReplaceWaypoint}
                    className="min-h-[32px] rounded-lg bg-[#15803D] px-2.5 text-xs font-bold text-white"
                  >
                    החלף
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingWaypoint(null)}
                    className="min-h-[32px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold"
                  >
                    ביטול
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Auto-Fit Center Photo Stage (Takes All Remaining Vertical Space) */}
          <div className="flex min-h-0 flex-1 flex-col">
            <StreetPhotoStage
              imageSrc={activeImageSrc}
              alt={currentStep.alt}
              markers={currentStep.markers}
              isEditing={true}
              tool={tool}
              selectedId={selectedId}
              fitContainer={true}
              onSelectMarker={setSelectedId}
              onChangeMarkers={handleChangeMarkers}
              onRequestWaypointReplace={setPendingWaypoint}
              onToolUsed={() => setTool("select")}
            />
          </div>

          {/* Caption Input Anchored Below Photo */}
          <input
            aria-label="משפט קצר למטופל"
            type="text"
            maxLength={240}
            value={currentStep.text}
            onChange={(e) => handleUpdateStep({ text: e.target.value })}
            placeholder="משפט קצר ותכל'ס למטופל"
            className="min-h-[42px] w-full shrink-0 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none sm:text-base"
          />

          {/* Contextual Bottom Dock (Switches In-Place When Selecting a Marker) */}
          <EditorAdjacentTray
            tool={tool}
            selected={selected}
            undoCount={undoStack.length}
            hasCustomImage={Boolean(currentStep.customImageDataUrl)}
            hasDefaultImage={Boolean(DEFAULT_STEPS[currentKey])}
            canDeleteStep={activeRouteCount > 1}
            onSelectTool={(t) => setTool(t)}
            onAddMarkerAtCenter={handleAddMarkerAtCenter}
            onUpdateMarker={handleUpdateMarker}
            onDeleteMarker={handleDeleteMarker}
            onDoneSelecting={() => {
              setSelectedId(null);
              setTool("select");
            }}
            onUndo={handleUndo}
            onReplaceImage={(dataUrl) =>
              handleUpdateStep({ customImageDataUrl: dataUrl })
            }
            onRestoreImage={() =>
              handleUpdateStep({ customImageDataUrl: "" })
            }
            onDeleteStep={handleDeleteCurrentStep}
          />
        </main>

        {/* Secondary Clinic Info & Sharing Modal */}
        {showClinicEdit && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="פרטי מרפאה ושיתוף"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
            onClick={() => setShowClinicEdit(false)}
          >
            <div
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  פרטי מרפאה ושיתוף
                </h2>
                <button
                  type="button"
                  onClick={() => setShowClinicEdit(false)}
                  aria-label="סגור"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mb-4 flex flex-wrap gap-2">
                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3 text-xs font-extrabold text-[#15803D] hover:bg-green-100"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  שלח בווטסאפ
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
                      הקישור הועתק
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      העתק קישור למטופלים
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  aria-label="שם מרפאה"
                  placeholder="שם מרפאה"
                  maxLength={120}
                  value={clinic.name}
                  onChange={(e) => handleUpdateClinic({ name: e.target.value })}
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
                <input
                  aria-label="כתובת"
                  placeholder="כתובת"
                  maxLength={140}
                  value={clinic.addressLine}
                  onChange={(e) =>
                    handleUpdateClinic({ addressLine: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
                <input
                  aria-label="קומה"
                  placeholder="קומה"
                  maxLength={60}
                  value={clinic.floor}
                  onChange={(e) =>
                    handleUpdateClinic({ floor: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
                <input
                  aria-label="טלפון"
                  placeholder="טלפון"
                  maxLength={30}
                  value={clinic.phone}
                  onChange={(e) =>
                    handleUpdateClinic({ phone: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
                <input
                  aria-label="חניה"
                  placeholder="חניה"
                  maxLength={200}
                  value={clinic.parkingNote}
                  onChange={(e) =>
                    handleUpdateClinic({ parkingNote: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold sm:col-span-2"
                />
                <input
                  aria-label="יעד Waze"
                  placeholder="יעד Waze"
                  maxLength={160}
                  value={clinic.wazeQuery}
                  onChange={(e) =>
                    handleUpdateClinic({ wazeQuery: e.target.value })
                  }
                  className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold sm:col-span-2"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowClinicEdit(false)}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0F172A] text-sm font-extrabold text-white"
              >
                סגור
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== PATIENT TUNNEL FLOW (ONE FOCUS PER SCREEN) ====================
  return (
    <div
      dir="rtl"
      lang="he"
      className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      {/* SCREEN 0: START (VISUAL BUILDING + WAZE + PARKING) */}
      {stage === "start" && (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between px-5 py-6">
          <div className="text-center">
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
              {clinic.name}
            </h1>
            <p className="mt-1 text-base font-semibold text-slate-600">
              {clinic.addressLine} · {clinic.floor}
            </p>
          </div>

          <div className="my-auto grid grid-cols-1 items-center gap-6 py-5 md:grid-cols-[1.25fr_1fr]">
            <BuildingSceneDiagram
              clinicName={clinic.name}
              addressLine={clinic.addressLine}
              floor={clinic.floor}
              parkingNote={clinic.parkingNote}
            />

            <div className="space-y-4">
              <p className="text-center text-base font-bold text-slate-700 md:text-right">
                חניה: {clinic.parkingNote}
              </p>

              <a
                href={wazeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1D4ED8] px-5 text-xl font-extrabold text-white shadow-sm hover:bg-blue-700"
              >
                <Navigation className="h-6 w-6" aria-hidden="true" />
                <span>נווט בווייז</span>
              </a>

              <button
                type="button"
                onClick={() => setStage("route")}
                className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0F172A] bg-white px-5 text-xl font-extrabold text-[#0F172A] hover:bg-slate-50"
              >
                <span>הגעתי לרחוב</span>
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <footer className="flex items-center justify-between text-sm text-slate-500">
            <a href={telHref} className="font-bold text-slate-700 underline underline-offset-4">
              {clinic.phone}
            </a>
            <button
              type="button"
              onClick={enterEditMode}
              className="min-h-[40px] text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              כניסת עסק
            </button>
          </footer>
        </main>
      )}

      {/* SCREEN 1: CHOOSE DIRECTION */}
      {stage === "route" && (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between px-5 py-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStage("start")}
              className="flex min-h-[44px] items-center gap-1 text-base font-bold text-slate-700"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
              חזור
            </button>
            <a
              href={telHref}
              className="flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#B91C1C]"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              התקשר
            </a>
          </div>

          <div className="my-auto space-y-4">
            <h1 className="font-display text-center text-2xl font-extrabold">
              מאיזה כיוון הגעת?
            </h1>

            <button
              type="button"
              onClick={() => {
                setRoute("A");
                setStep(0);
                setStage("step");
              }}
              className="flex min-h-[72px] w-full items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-xl font-extrabold text-[#0F172A] shadow-sm hover:border-[#1D4ED8]"
            >
              {clinic.routeALabel}
            </button>

            <button
              type="button"
              onClick={() => {
                setRoute("B");
                setStep(0);
                setStage("step");
              }}
              className="flex min-h-[72px] w-full items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 text-xl font-extrabold text-[#0F172A] shadow-sm hover:border-[#1D4ED8]"
            >
              {clinic.routeBLabel}
            </button>
          </div>

          <div className="h-6" aria-hidden="true" />
        </main>
      )}

      {/* SCREENS 2-4: PURE VISUAL PHOTO STEP (100% FOCUS) */}
      {stage === "step" && (
        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between px-4 py-4 sm:py-6">
          {/* Minimal top bar */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (safeStep > 0) setStep(safeStep - 1);
                else setStage("route");
              }}
              className="flex min-h-[44px] items-center gap-1 text-base font-bold text-slate-700"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
              חזור
            </button>

            <span className="text-sm font-extrabold tabular-nums text-slate-500">
              {safeStep + 1} / {activeRouteCount}
            </span>

            <a
              href={telHref}
              className="flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#B91C1C]"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              התקשר
            </a>
          </div>

          {/* Center Visual Anchor */}
          <div className="my-auto py-3">
            <StreetPhotoStage
              imageSrc={activeImageSrc}
              alt={currentStep.alt}
              markers={currentStep.markers}
              isEditing={false}
              tool={tool}
              selectedId={null}
              onSelectMarker={() => {}}
              onChangeMarkers={() => {}}
              onRequestWaypointReplace={() => {}}
              onSwipeNext={() => {
                if (safeStep < lastStepIndex) setStep(safeStep + 1);
                else setStage("done");
              }}
              onSwipePrev={() => {
                if (safeStep > 0) setStep(safeStep - 1);
              }}
            />

            {/* Minimal Spoken Prompt */}
            <div className="mt-4 flex items-center justify-center gap-2 text-center">
              <p className="text-xl font-extrabold leading-snug text-[#0F172A] sm:text-2xl [overflow-wrap:anywhere]">
                {currentStep.text}
              </p>
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleSpeak}
                  aria-label={speaking ? "עצור הקראה" : "הקרא בקול"}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${
                    speaking
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D]"
                      : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {speaking ? (
                    <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Single Primary Forward Action */}
          <button
            type="button"
            onClick={() => {
              if (safeStep < lastStepIndex) setStep(safeStep + 1);
              else setStage("done");
            }}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xl font-extrabold text-white shadow-sm hover:bg-blue-700"
          >
            <span>{safeStep === lastStepIndex ? "הגעתי" : "הבא"}</span>
            {safeStep < lastStepIndex && (
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </main>
      )}

      {/* SCREEN 5: ARRIVED */}
      {stage === "done" && (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F0FDF4] text-[#15803D]">
            <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
          </div>
          <h1 className="font-display mt-4 text-3xl font-extrabold">
            הגעת · {clinic.floor}
          </h1>
          <p className="mt-2 text-base font-bold text-slate-600">
            {clinic.bringChecklist}
          </p>

          <a
            href={telHref}
            className="mt-8 flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#B91C1C] px-5 text-xl font-extrabold text-white shadow-sm"
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
            התקשר למרפאה
          </a>

          <button
            type="button"
            onClick={() => {
              setStep(0);
              setStage("start");
            }}
            className="mt-3 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 text-base font-bold text-slate-700"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            התחל מחדש
          </button>
        </main>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NaviShopApp />
    </ErrorBoundary>
  );
}
