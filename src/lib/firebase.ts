import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import {
  clampStepCount,
  CLINIC_ID,
  cloneDefaultSteps,
  createAddedStep,
  DEFAULT_CLINIC,
  DEFAULT_STEPS,
  FALLBACK_STEP_IMAGE,
  getRouteStepCount,
  getRouteStepKeys,
  type ClinicConfig,
  type Marker,
  type RouteKey,
  type StepGuideData,
  type StepKey,
} from "../types/navishop";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export async function signInClinicOwner() {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutClinicOwner() {
  await signOut(auth);
}

function sanitizeStr(value: string, fallback: string, maxLen: number): string {
  const trimmed = value.trim();
  const safe = trimmed.length > 0 ? trimmed : fallback;
  return safe.slice(0, maxLen);
}

function sanitizeMarkers(markers: Marker[]): Marker[] {
  return markers.slice(0, 25).map((m) => {
    const clean: Marker = {
      id: String(m.id).slice(0, 80),
      type: m.type,
      x: Number(m.x.toFixed(2)),
      y: Number(m.y.toFixed(2)),
      rotation: Number(m.rotation),
    };
    if (typeof m.scale === "number" && Number.isFinite(m.scale)) {
      clean.scale = Number(Math.min(2.2, Math.max(0.5, m.scale)).toFixed(2));
    }
    if (m.type === "waypoint") {
      clean.text = sanitizeStr(m.text ?? "נקודת ציון", "נקודת ציון", 60);
      clean.color = m.color === "dark" ? "dark" : "green";
    }
    if (m.type === "free-arrow" && Array.isArray(m.points)) {
      clean.points = m.points.slice(0, 40).map((p) => ({
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
      }));
    }
    return clean;
  });
}

export interface LoadedGuide {
  clinic: ClinicConfig;
  steps: Record<StepKey, StepGuideData>;
  existsInCloud: boolean;
  existingStepKeys: StepKey[];
}

export async function loadClinicGuide(clinicId: string = CLINIC_ID): Promise<LoadedGuide> {
  const steps = cloneDefaultSteps();
  const clinicPath = `clinics/${clinicId}`;
  let clinic: ClinicConfig = { ...DEFAULT_CLINIC };
  let existsInCloud = false;
  const existingStepKeys: StepKey[] = [];

  try {
    const clinicSnap = await getDoc(doc(db, "clinics", clinicId));
    if (clinicSnap.exists()) {
      existsInCloud = true;
      const d = clinicSnap.data();
      clinic = {
        name: typeof d.name === "string" ? d.name : DEFAULT_CLINIC.name,
        addressLine: typeof d.addressLine === "string" ? d.addressLine : DEFAULT_CLINIC.addressLine,
        floor: typeof d.floor === "string" ? d.floor : DEFAULT_CLINIC.floor,
        phone: typeof d.phone === "string" ? d.phone : DEFAULT_CLINIC.phone,
        parkingNote: typeof d.parkingNote === "string" ? d.parkingNote : DEFAULT_CLINIC.parkingNote,
        wazeQuery: typeof d.wazeQuery === "string" ? d.wazeQuery : DEFAULT_CLINIC.wazeQuery,
        bringChecklist: typeof d.bringChecklist === "string" ? d.bringChecklist : DEFAULT_CLINIC.bringChecklist,
        routeALabel: typeof d.routeALabel === "string" ? d.routeALabel : DEFAULT_CLINIC.routeALabel,
        routeAShort: typeof d.routeAShort === "string" ? d.routeAShort : DEFAULT_CLINIC.routeAShort,
        routeAStepCount: clampStepCount(d.routeAStepCount),
        routeBLabel: typeof d.routeBLabel === "string" ? d.routeBLabel : DEFAULT_CLINIC.routeBLabel,
        routeBShort: typeof d.routeBShort === "string" ? d.routeBShort : DEFAULT_CLINIC.routeBShort,
        routeBStepCount: clampStepCount(d.routeBStepCount),
        ownerUid: typeof d.ownerUid === "string" ? d.ownerUid : undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, clinicPath);
  }

  const keysToFetch: StepKey[] = [
    ...getRouteStepKeys(clinic, "A"),
    ...getRouteStepKeys(clinic, "B"),
  ];

  try {
    const snaps = await Promise.all(
      keysToFetch.map((key) => getDoc(doc(db, "clinics", clinicId, "steps", key)))
    );
    snaps.forEach((snap, idx) => {
      const key = keysToFetch[idx];
      const [routeStr, stepStr] = key.split("-");
      const route = (routeStr === "B" ? "B" : "A") as RouteKey;
      const stepNum = Number(stepStr);
      const baseStep =
        steps[key] ?? DEFAULT_STEPS[key] ?? createAddedStep(route, stepNum);

      if (!snap.exists()) {
        steps[key] = baseStep;
        return;
      }
      existingStepKeys.push(key);
      const d = snap.data();
      steps[key] = {
        ...baseStep,
        route,
        step: stepNum,
        defaultImage: baseStep.defaultImage || FALLBACK_STEP_IMAGE,
        text: typeof d.text === "string" ? d.text : baseStep.text,
        alt: typeof d.alt === "string" ? d.alt : baseStep.alt,
        customImageDataUrl:
          typeof d.customImageDataUrl === "string" ? d.customImageDataUrl : "",
        markers: Array.isArray(d.markers)
          ? (d.markers as Marker[])
          : baseStep.markers,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${clinicPath}/steps`);
  }

  return { clinic, steps, existsInCloud, existingStepKeys };
}

export async function saveClinicGuideToCloud(params: {
  clinicId?: string;
  clinic: ClinicConfig;
  steps: Record<StepKey, StepGuideData>;
  previousStepKeys?: StepKey[];
}): Promise<{ existingStepKeys: StepKey[] }> {
  const clinicId = params.clinicId ?? CLINIC_ID;
  const user = auth.currentUser;
  if (!user) {
    throw new Error("יש להתחבר עם חשבון Google כדי לשמור שינויים בענן");
  }
  if (!user.emailVerified) {
    throw new Error("כתובת האימייל בחשבון אינה מאומתת");
  }

  const clinicRef = doc(db, "clinics", clinicId);
  const clinicPath = `clinics/${clinicId}`;
  const cleanPhone = params.clinic.phone.replace(/[^0-9+\-\s()]/g, "").trim();
  const safePhone = cleanPhone.length >= 3 ? cleanPhone.slice(0, 30) : DEFAULT_CLINIC.phone;
  const countA = getRouteStepCount(params.clinic, "A");
  const countB = getRouteStepCount(params.clinic, "B");

  const clinicPayload = {
    name: sanitizeStr(params.clinic.name, DEFAULT_CLINIC.name, 120),
    addressLine: sanitizeStr(params.clinic.addressLine, DEFAULT_CLINIC.addressLine, 140),
    floor: sanitizeStr(params.clinic.floor, DEFAULT_CLINIC.floor, 60),
    phone: safePhone,
    parkingNote: sanitizeStr(params.clinic.parkingNote, DEFAULT_CLINIC.parkingNote, 200),
    wazeQuery: sanitizeStr(params.clinic.wazeQuery, DEFAULT_CLINIC.wazeQuery, 160),
    bringChecklist: sanitizeStr(params.clinic.bringChecklist, DEFAULT_CLINIC.bringChecklist, 160),
    routeALabel: sanitizeStr(params.clinic.routeALabel, DEFAULT_CLINIC.routeALabel, 80),
    routeAShort: sanitizeStr(params.clinic.routeAShort, DEFAULT_CLINIC.routeAShort, 40),
    routeAStepCount: countA,
    routeBLabel: sanitizeStr(params.clinic.routeBLabel, DEFAULT_CLINIC.routeBLabel, 80),
    routeBShort: sanitizeStr(params.clinic.routeBShort, DEFAULT_CLINIC.routeBShort, 40),
    routeBStepCount: countB,
  };

  let existingClinicSnap;
  try {
    existingClinicSnap = await getDoc(clinicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, clinicPath);
  }

  if (!existingClinicSnap.exists()) {
    try {
      await setDoc(clinicRef, {
        ...clinicPayload,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, clinicPath);
    }
  } else {
    try {
      await updateDoc(clinicRef, {
        ...clinicPayload,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, clinicPath);
    }
  }

  const activeKeys: StepKey[] = [
    ...getRouteStepKeys(params.clinic, "A"),
    ...getRouteStepKeys(params.clinic, "B"),
  ];
  const activeKeySet = new Set<StepKey>(activeKeys);

  for (const key of activeKeys) {
    const [routeStr, stepStr] = key.split("-");
    const route = (routeStr === "B" ? "B" : "A") as RouteKey;
    const stepNum = Number(stepStr);
    const stepData = params.steps[key] ?? createAddedStep(route, stepNum);
    const stepRef = doc(db, "clinics", clinicId, "steps", key);
    const stepPath = `${clinicPath}/steps/${key}`;
    const customUrl =
      stepData.customImageDataUrl && stepData.customImageDataUrl.length <= 350000
        ? stepData.customImageDataUrl
        : "";

    let existingStepSnap;
    try {
      existingStepSnap = await getDoc(stepRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, stepPath);
    }

    if (!existingStepSnap.exists()) {
      try {
        await setDoc(stepRef, {
          route,
          step: stepNum,
          text: sanitizeStr(stepData.text, "המשך לפי החץ", 240),
          alt: sanitizeStr(stepData.alt, "תמונת רחוב בדרך למרפאה", 200),
          customImageDataUrl: customUrl,
          markers: sanitizeMarkers(stepData.markers),
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, stepPath);
      }
    } else {
      try {
        await updateDoc(stepRef, {
          text: sanitizeStr(stepData.text, "המשך לפי החץ", 240),
          alt: sanitizeStr(stepData.alt, "תמונת רחוב בדרך למרפאה", 200),
          customImageDataUrl: customUrl,
          markers: sanitizeMarkers(stepData.markers),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, stepPath);
      }
    }
  }

  const removedKeys = (params.previousStepKeys ?? []).filter(
    (k) => !activeKeySet.has(k)
  );
  for (const removedKey of removedKeys) {
    const removedPath = `${clinicPath}/steps/${removedKey}`;
    try {
      await deleteDoc(doc(db, "clinics", clinicId, "steps", removedKey));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, removedPath);
    }
  }

  return { existingStepKeys: [...activeKeys] };
}
