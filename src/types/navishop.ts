export type RouteKey = "A" | "B";
export type StepIndex = number;
export type StepKey = `${RouteKey}-${number}`;
export type MarkerType =
  | "arrow"
  | "no-entry"
  | "entrance"
  | "long-arrow"
  | "waypoint"
  | "free-arrow";
export type EditorTool = "select" | MarkerType;

export const DEFAULT_ROUTE_STEP_COUNT = 3;
export const MAX_STEPS_PER_ROUTE = 10;

export const FALLBACK_STEP_IMAGE =
  "/assets/aistudio/d3176974de039f5d-Screenshot_2026-12-15_195158_34afde8a.jpg";

export interface Pt {
  x: number;
  y: number;
}

export interface Marker {
  id: string;
  type: MarkerType;
  x: number;
  y: number;
  rotation: number;
  scale?: number;
  text?: string;
  color?: "green" | "dark";
  points?: Pt[];
}

export interface ClinicConfig {
  name: string;
  addressLine: string;
  floor: string;
  phone: string;
  parkingNote: string;
  wazeQuery: string;
  bringChecklist: string;
  routeALabel: string;
  routeAShort: string;
  routeAStepCount?: number;
  routeBLabel: string;
  routeBShort: string;
  routeBStepCount?: number;
  ownerUid?: string;
}

export interface StepGuideData {
  route: RouteKey;
  step: StepIndex;
  defaultImage: string;
  customImageDataUrl: string;
  text: string;
  alt: string;
  markers: Marker[];
}

export const CLINIC_ID = "haatzmaut-40";

export const STEP_KEYS: StepKey[] = ["A-0", "A-1", "A-2", "B-0", "B-1", "B-2"];

export const DEFAULT_CLINIC: ClinicConfig = {
  name: "מרפאת שיניים · העצמאות 40",
  addressLine: "העצמאות 40, באר שבע",
  floor: "קומה 2",
  phone: "08-1234567",
  parkingNote: "חניון מול הבניין או ברחוב",
  wazeQuery: "העצמאות 40 באר שבע",
  bringChecklist: "ת.ז · כרטיס קופה · הפניה",
  routeALabel: "מהשוק / העיר העתיקה",
  routeAShort: "מסלול א׳",
  routeAStepCount: DEFAULT_ROUTE_STEP_COUNT,
  routeBLabel: "מהתחנה המרכזית / רגר",
  routeBShort: "מסלול ב׳",
  routeBStepCount: DEFAULT_ROUTE_STEP_COUNT,
};

export const DEFAULT_STEPS: Record<StepKey, StepGuideData> = {
  "A-0": {
    route: "A",
    step: 0,
    defaultImage:
      "/assets/aistudio/259fb6023f5e6348-Screenshot_2026-12-15_195526_6e33a32a.jpg",
    customImageDataUrl: "",
    text: "בכיוון הנכון — הבניין הגבוה מולך",
    alt: "רחוב העצמאות והבניין הגבוה מולך",
    markers: [
      { id: "default-a0-noentry", type: "no-entry", x: 72, y: 48, rotation: 0, scale: 1 },
    ],
  },
  "A-1": {
    route: "A",
    step: 1,
    defaultImage:
      "/assets/aistudio/d3176974de039f5d-Screenshot_2026-12-15_195158_34afde8a.jpg",
    customImageDataUrl: "",
    text: "ישר על המדרכה לכיוון הכניסה",
    alt: "הליכה ישר על המדרכה לכיוון הכניסה",
    markers: [
      { id: "default-a1-long", type: "long-arrow", x: 50, y: 68, rotation: 0, scale: 1 },
      {
        id: "default-a1-free",
        type: "free-arrow",
        x: 28,
        y: 95,
        rotation: 0,
        scale: 1,
        points: [
          { x: 28, y: 95 },
          { x: 28, y: 62 },
          { x: 58, y: 62 },
          { x: 58, y: 36 },
        ],
      },
      {
        id: "default-a1-building",
        type: "waypoint",
        x: 66,
        y: 28,
        rotation: 0,
        scale: 1,
        text: "הבניין כאן",
        color: "green",
      },
    ],
  },
  "A-2": {
    route: "A",
    step: 2,
    defaultImage:
      "/assets/aistudio/da5705790566b67b-Screenshot_2026-12-15_194301_047d4ee5.jpg",
    customImageDataUrl: "",
    text: "הגעת — כניסה מספר 40, קומה 2",
    alt: "הבניין מספר 40, הכניסה",
    markers: [
      { id: "default-a2-enter", type: "entrance", x: 50, y: 46, rotation: 0, scale: 1 },
      {
        id: "default-a2-entrance",
        type: "waypoint",
        x: 50,
        y: 74,
        rotation: 0,
        scale: 1,
        text: "כניסה לבניין",
        color: "green",
      },
    ],
  },
  "B-0": {
    route: "B",
    step: 0,
    defaultImage:
      "/assets/aistudio/97d776028c01dfdb-Screenshot_2026-12-15_194456_f879fe60.jpg",
    customImageDataUrl: "",
    text: "הבניין עם בנק הפועלים למטה",
    alt: "הבניין עם בנק הפועלים למטה",
    markers: [
      {
        id: "default-b0-building",
        type: "waypoint",
        x: 50,
        y: 30,
        rotation: 0,
        scale: 1,
        text: "הבניין כאן",
        color: "green",
      },
    ],
  },
  "B-1": {
    route: "B",
    step: 1,
    defaultImage:
      "/assets/aistudio/3932cb4b2824da22-Screenshot_2026-12-15_194402_2973b6ac.jpg",
    customImageDataUrl: "",
    text: "ישר על המדרכה לאורך הבניין",
    alt: "הליכה ישר על המדרכה לאורך הבניין",
    markers: [
      { id: "default-b1-long", type: "long-arrow", x: 50, y: 70, rotation: 0, scale: 1 },
      {
        id: "default-b1-free",
        type: "free-arrow",
        x: 30,
        y: 92,
        rotation: 0,
        scale: 1,
        points: [
          { x: 30, y: 92 },
          { x: 30, y: 60 },
          { x: 62, y: 60 },
          { x: 62, y: 34 },
        ],
      },
      {
        id: "default-b1-building",
        type: "waypoint",
        x: 64,
        y: 28,
        rotation: 0,
        scale: 1,
        text: "הבניין כאן",
        color: "green",
      },
    ],
  },
  "B-2": {
    route: "B",
    step: 2,
    defaultImage:
      "/assets/aistudio/4fe84e9570bb98fd-Screenshot_2026-12-15_194125_07e78027.jpg",
    customImageDataUrl: "",
    text: "הגעת — כניסה מספר 40, קומה 2",
    alt: "הכניסה עם המספר 40",
    markers: [
      { id: "default-b2-enter", type: "entrance", x: 50, y: 48, rotation: 0, scale: 1 },
      {
        id: "default-b2-entrance",
        type: "waypoint",
        x: 48,
        y: 76,
        rotation: 0,
        scale: 1,
        text: "כניסה לבניין",
        color: "green",
      },
    ],
  },
};

export const WAYPOINT_PRESETS = [
  "כניסה לבניין",
  "הבניין כאן",
  "הכניסה כאן",
  "חניה כאן",
];

export const TOOL_LABELS: Record<MarkerType, string> = {
  arrow: "חץ",
  "no-entry": "אין כניסה",
  entrance: "כניסה",
  "long-arrow": "חץ מדרכה",
  waypoint: "נקודת ציון",
  "free-arrow": "צייר חץ",
};

export function makeStepKey(route: RouteKey, step: StepIndex): StepKey {
  return `${route}-${step}`;
}

export function clampStepCount(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return DEFAULT_ROUTE_STEP_COUNT;
  }
  return Math.min(MAX_STEPS_PER_ROUTE, Math.max(1, Math.round(raw)));
}

export function getRouteStepCount(clinic: ClinicConfig, route: RouteKey): number {
  return route === "A"
    ? clampStepCount(clinic.routeAStepCount)
    : clampStepCount(clinic.routeBStepCount);
}

export function getRouteStepKeys(clinic: ClinicConfig, route: RouteKey): StepKey[] {
  const count = getRouteStepCount(clinic, route);
  return Array.from({ length: count }, (_, idx) => makeStepKey(route, idx));
}

export function createAddedStep(
  route: RouteKey,
  step: StepIndex,
  customImageDataUrl: string = ""
): StepGuideData {
  return {
    route,
    step,
    defaultImage: FALLBACK_STEP_IMAGE,
    customImageDataUrl,
    text: "ממשיכים ישר לפי הסימון",
    alt: `תמונת הכוונה שלב ${step + 1}`,
    markers: [],
  };
}

export function cloneDefaultSteps(): Record<StepKey, StepGuideData> {
  return {
    "A-0": {
      ...DEFAULT_STEPS["A-0"],
      markers: DEFAULT_STEPS["A-0"].markers.map((m) => ({ ...m })),
    },
    "A-1": {
      ...DEFAULT_STEPS["A-1"],
      markers: DEFAULT_STEPS["A-1"].markers.map((m) => ({
        ...m,
        points: m.points?.map((p) => ({ ...p })),
      })),
    },
    "A-2": {
      ...DEFAULT_STEPS["A-2"],
      markers: DEFAULT_STEPS["A-2"].markers.map((m) => ({ ...m })),
    },
    "B-0": {
      ...DEFAULT_STEPS["B-0"],
      markers: DEFAULT_STEPS["B-0"].markers.map((m) => ({ ...m })),
    },
    "B-1": {
      ...DEFAULT_STEPS["B-1"],
      markers: DEFAULT_STEPS["B-1"].markers.map((m) => ({
        ...m,
        points: m.points?.map((p) => ({ ...p })),
      })),
    },
    "B-2": {
      ...DEFAULT_STEPS["B-2"],
      markers: DEFAULT_STEPS["B-2"].markers.map((m) => ({ ...m })),
    },
  };
}
