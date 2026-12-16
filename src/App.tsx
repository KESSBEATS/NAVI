import React, { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Navigation,
  Phone,
  RotateCcw,
  Save,
  Settings2,
  Share2,
  Square,
  Volume2,
} from "lucide-react";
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
  DEFAULT_CLINIC,
  makeStepKey,
  type ClinicConfig,
  type Marker,
  type MarkerType,
  type Pt,
  type RouteKey,
  type StepGuideData,
  type StepIndex,
  type StepKey,
} from "./types/navishop";
import { uid } from "./utils/geometry";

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
  const [step, setStep] = useState<StepIndex>(0);

  const [clinic, setClinic] = useState<ClinicConfig>(DEFAULT_CLINIC);
  const [steps, setSteps] = useState<Record<StepKey, StepGuideData>>(() =>
    cloneDefaultSteps()
  );

  const [isEditing, setIsEditing] = useState(initial.edit);
  const [showClinicEdit, setShowClinicEdit] = useState(false);
  const [tool, setTool] = useState<MarkerType>("arrow");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ key: StepKey; id: string }>>(
    []
  );
  const [pendingWaypoint, setPendingWaypoint] = useState<Pt | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, route, step, isEditing]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const currentKey = makeStepKey(route, step);
  const currentStep = steps[currentKey];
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
      [currentKey]: { ...prev[currentKey], ...patch },
    }));
    setDirty(true);
  };

  const handleUpdateClinic = (patch: Partial<ClinicConfig>) => {
    setClinic((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleSave = async () => {
    setBusy(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      if (!auth.currentUser) {
        await signInClinicOwner();
      }
      await saveClinicGuideToCloud({
        clinicId: CLINIC_ID,
        clinic,
        steps,
      });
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

  // ==================== EDIT MODE ====================
  if (isEditing) {
    return (
      <div
        dir="rtl"
        lang="he"
        className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-[#0F172A]"
      >
        <header className="border-b border-slate-200 bg-white px-4 py-3">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["A", "B"] as RouteKey[]).map((r) => (
                <div
                  key={r}
                  className="flex items-center gap-1 rounded-xl bg-slate-100 p-1"
                >
                  <span className="px-2 text-xs font-extrabold text-slate-600">
                    {r === "A" ? "שוק" : "מרכזית"}
                  </span>
                  {([0, 1, 2] as StepIndex[]).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setRoute(r);
                        setStep(idx);
                        setSelectedId(null);
                      }}
                      className={`min-h-[34px] min-w-[34px] rounded-lg px-2 text-xs font-extrabold tabular-nums ${
                        route === r && step === idx
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowClinicEdit((v) => !v)}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                פרטי מרפאה
              </button>
              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-[#15803D] bg-[#F0FDF4] px-3 text-xs font-bold text-[#15803D]"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                ווטסאפ
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    הועתק
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    העתק קישור
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-green-800 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {busy ? "שומר…" : user ? "שמור" : "התחבר ושמור"}
                </span>
              </button>
              <button
                type="button"
                onClick={exitEditMode}
                className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
              >
                תצוגת לקוח
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-4">
          {saveError && (
            <p
              role="alert"
              className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-[#B91C1C]"
            >
              {saveError}
            </p>
          )}
          {saveNotice && (
            <p className="mb-3 rounded-xl bg-[#F0FDF4] px-3 py-2 text-sm font-bold text-[#15803D]">
              {saveNotice}
              {dirty ? " · יש שינויים חדשים" : ""}
            </p>
          )}

          {showClinicEdit && (
            <div className="mb-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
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
                onChange={(e) => handleUpdateClinic({ floor: e.target.value })}
                className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
              <input
                aria-label="טלפון"
                placeholder="טלפון"
                maxLength={30}
                value={clinic.phone}
                onChange={(e) => handleUpdateClinic({ phone: e.target.value })}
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
                className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
              <input
                aria-label="יעד Waze"
                placeholder="יעד Waze"
                maxLength={160}
                value={clinic.wazeQuery}
                onChange={(e) =>
                  handleUpdateClinic({ wazeQuery: e.target.value })
                }
                className="min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-bold"
              />
            </div>
          )}

          {pendingWaypoint && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-blue-200 bg-[#EFF6FF] p-3">
              <p className="min-w-0 flex-1 text-sm font-bold">
                נקודת ציון אחת לתמונה — להחליף את הקיימת?
              </p>
              <button
                type="button"
                onClick={confirmReplaceWaypoint}
                className="min-h-[36px] rounded-lg bg-[#15803D] px-3 text-xs font-bold text-white"
              >
                החלף
              </button>
              <button
                type="button"
                onClick={() => setPendingWaypoint(null)}
                className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold"
              >
                ביטול
              </button>
            </div>
          )}

          {/* Adjacent Elements Tray + Photo Stage */}
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[210px_1fr]">
            <EditorAdjacentTray
              tool={tool}
              selected={selected}
              undoCount={undoStack.length}
              hasCustomImage={Boolean(currentStep.customImageDataUrl)}
              onSelectTool={(t) => setTool(t)}
              onAddMarkerAtCenter={handleAddMarkerAtCenter}
              onUpdateMarker={handleUpdateMarker}
              onDeleteMarker={handleDeleteMarker}
              onUndo={handleUndo}
              onReplaceImage={(dataUrl) =>
                handleUpdateStep({ customImageDataUrl: dataUrl })
              }
              onRestoreImage={() =>
                handleUpdateStep({ customImageDataUrl: "" })
              }
            />

            <div className="space-y-3">
              <StreetPhotoStage
                imageSrc={activeImageSrc}
                alt={currentStep.alt}
                markers={currentStep.markers}
                isEditing={true}
                tool={tool}
                selectedId={selectedId}
                onSelectMarker={setSelectedId}
                onChangeMarkers={handleChangeMarkers}
                onRequestWaypointReplace={setPendingWaypoint}
              />

              <input
                aria-label="משפט קצר למטופל"
                type="text"
                maxLength={240}
                value={currentStep.text}
                onChange={(e) => handleUpdateStep({ text: e.target.value })}
                placeholder="משפט קצר ותכל'ס"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base font-bold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>
        </main>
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
      {/* SCREEN 0: START (WAZE + PARKING FIRST) */}
      {stage === "start" && (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between px-5 py-8">
          <div className="text-center">
            <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
              {clinic.name}
            </h1>
            <p className="mt-1 text-base font-semibold text-slate-600">
              {clinic.addressLine} · {clinic.floor}
            </p>
          </div>

          <div className="my-auto space-y-4 py-8">
            <p className="text-center text-base font-bold text-slate-700">
              חניה: {clinic.parkingNote}
            </p>

            <a
              href={wazeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1D4ED8] px-5 text-xl font-extrabold text-white shadow-sm hover:bg-blue-700"
            >
              <Navigation className="h-6 w-6" aria-hidden="true" />
              <span>נווט בווייז</span>
            </a>

            <button
              type="button"
              onClick={() => setStage("route")}
              className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#0F172A] bg-white px-5 text-xl font-extrabold text-[#0F172A] hover:bg-slate-50"
            >
              <span>הגעתי לרחוב</span>
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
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
                if (step > 0) setStep((step - 1) as StepIndex);
                else setStage("route");
              }}
              className="flex min-h-[44px] items-center gap-1 text-base font-bold text-slate-700"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
              חזור
            </button>

            <span className="text-sm font-extrabold tabular-nums text-slate-500">
              {step + 1} / 3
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
                if (step < 2) setStep((step + 1) as StepIndex);
                else setStage("done");
              }}
              onSwipePrev={() => {
                if (step > 0) setStep((step - 1) as StepIndex);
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
              if (step < 2) setStep((step + 1) as StepIndex);
              else setStage("done");
            }}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-5 text-xl font-extrabold text-white shadow-sm hover:bg-blue-700"
          >
            <span>{step === 2 ? "הגעתי" : "הבא"}</span>
            {step < 2 && <ArrowLeft className="h-5 w-5" aria-hidden="true" />}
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
