import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  serverTimestamp,
  writeBatch,
  getDoc,
} from "firebase/firestore";
import { db } from "./firebase";

export type Role = "ADMIN" | "VERSORGER" | "PLANNER" | "INSPECT";

export type SlotItem = {
  artikel: string;     // "284790" OR "reste" OR "Profile" OR "Gesperrt" OR custom
  lengthMm?: number;
  qty?: number;
  date?: string;
  supplier?: string;
  palette?: string;
  bestellung?: string;
  note?: string;
  labelUrl?: string;
  createdAt?: any;
  updatedAt?: any;
};

export type SlotDoc = {
  row: number;   // 1..38
  floor: number; // 1..5
  zone?: "PICK" | "NORMAL"; // rows 1-4 highlighted by default but toggle-able
  items: SlotItem[];
  updatedAt?: any;
};

export type MoveType = "ADD" | "RETURN" | "NEW" | "MOVE" | "PRODUCE";
export type MovementDoc = {
  type: MoveType;
  from?: { row: number; floor: number };
  to?: { row: number; floor: number };
  itemSnapshot?: SlotItem[];
  note?: string;
  createdAt?: any;
  createdByUid?: string;
};

export type ProfileComponent = {
  pa: string;          // "PA1".."PA4"...
  stegArtikel: string; // 6-digit (or custom if needed)
};

export type ProfileDoc = {
  profileArtikel: string; // Artikel Profile
  lengthMm: number;       // fixed
  components: ProfileComponent[];
  updatedAt?: any;
};

export type PlanStatus = "OPEN" | "UPDATED" | "READY" | "SENT" | "CANCELLED";
export type PlanDoc = {
  profileArtikel: string;
  profileQty: number;
  shift: "MORNING" | "DAY" | "NIGHT";
  etaSwitchMin?: number;
  status: PlanStatus;

  requiredSteg: Array<{ pa: string; stegArtikel: string; qty: number }>;

  prepared?: boolean;
  producedQty?: number;
  note?: string;

  createdAt?: any;
  updatedAt?: any;
  createdByUid?: string;
};

export const SLOT_ID = (row: number, floor: number) => `${row}_${floor}`;

export function isForbiddenMix(text: string) {
  const t = (text || "").toLowerCase();
  return t.includes("mix");
}

export function parseSlotKey(s: string): { row: number; floor: number } | null {
  const m = s.trim().match(/^(\d{1,2})\s*[-:]\s*([1-5])$/);
  if (!m) return null;
  const row = Number(m[1]);
  const floor = Number(m[2]);
  if (row < 1 || row > 38) return null;
  return { row, floor };
}

export function isSixDigit(a: string) {
  return /^\d{6}$/.test((a || "").trim());
}

export async function ensureAllSlotsExist() {
  const batch = writeBatch(db);
  for (let row = 1; row <= 38; row++) {
    for (let floor = 1; floor <= 5; floor++) {
      batch.set(
        doc(db, "slots", SLOT_ID(row, floor)),
        { row, floor, zone: row <= 4 ? "PICK" : "NORMAL", items: [], updatedAt: serverTimestamp() },
        { merge: true }
      );
    }
  }
  await batch.commit();
}

export async function loadSlots(): Promise<SlotDoc[]> {
  const snap = await getDocs(collection(db, "slots"));
  const slots = snap.docs.map((d) => d.data() as SlotDoc);
  // warehouse view: rows 38..1, floors 1..5
  slots.sort((a, b) => (b.row - a.row) || (a.floor - b.floor));
  return slots;
}

export async function setSlotZone(row: number, zone: "PICK" | "NORMAL") {
  const batch = writeBatch(db);
  for (let floor = 1; floor <= 5; floor++) {
    batch.set(doc(db, "slots", SLOT_ID(row, floor)), { zone, updatedAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();
}

export async function applyEmptyFloorRule(row: number, emptiedFloor: number) {
  const batch = writeBatch(db);
  for (let f = emptiedFloor + 1; f <= 5; f++) {
    batch.set(doc(db, "slots", SLOT_ID(row, f)), { items: [], updatedAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();
}

export async function addMovement(m: MovementDoc) {
  await addDoc(collection(db, "movements"), { ...m, createdAt: serverTimestamp() });
}

export async function opUpsertItem(params: {
  type: MoveType; // ADD/RETURN/NEW
  to: { row: number; floor: number };
  item: SlotItem;
  uid?: string;
}) {
  const { type, to, item, uid } = params;

  if (isForbiddenMix(item.artikel) || isForbiddenMix(item.note || "")) {
    throw new Error("FORBIDDEN_MIX");
  }

  const ref = doc(db, "slots", SLOT_ID(to.row, to.floor));
  const snap = await getDoc(ref);
  const current = snap.exists() ? (snap.data() as SlotDoc) : ({ row: to.row, floor: to.floor, items: [] } as SlotDoc);

  const nextItems = [...(current.items || []), { ...item, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }];
  await setDoc(ref, { row: to.row, floor: to.floor, items: nextItems, updatedAt: serverTimestamp() }, { merge: true });

  await addMovement({
    type,
    to,
    itemSnapshot: nextItems,
    createdByUid: uid,
  });
}

export async function opMove(params: {
  from: { row: number; floor: number };
  to: { row: number; floor: number };
  uid?: string;
}) {
  const { from, to, uid } = params;

  const fromRef = doc(db, "slots", SLOT_ID(from.row, from.floor));
  const toRef = doc(db, "slots", SLOT_ID(to.row, to.floor));

  const fromSnap = await getDoc(fromRef);
  if (!fromSnap.exists()) return;

  const fromDoc = fromSnap.data() as SlotDoc;
  const movedItems = fromDoc.items || [];

  const toSnap = await getDoc(toRef);
  const toDoc = toSnap.exists() ? (toSnap.data() as SlotDoc) : ({ row: to.row, floor: to.floor, items: [] } as SlotDoc);

  const batch = writeBatch(db);
  batch.set(toRef, { row: to.row, floor: to.floor, items: [...(toDoc.items || []), ...movedItems], updatedAt: serverTimestamp() }, { merge: true });
  batch.set(fromRef, { items: [], updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();

  await addMovement({ type: "MOVE", from, to, itemSnapshot: movedItems, createdByUid: uid });

  await applyEmptyFloorRule(from.row, from.floor);
}

export async function opProduce(params: {
  from: { row: number; floor: number };
  uid?: string;
  confirmed: boolean;
}) {
  const { from, uid, confirmed } = params;
  if (!confirmed) throw new Error("NEED_CONFIRM");

  const ref = doc(db, "slots", SLOT_ID(from.row, from.floor));
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const docData = snap.data() as SlotDoc;
  const snapshotItems = docData.items || [];

  const batch = writeBatch(db);
  for (let f = from.floor; f <= 5; f++) {
    batch.set(doc(db, "slots", SLOT_ID(from.row, f)), { items: [], updatedAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();

  await addMovement({ type: "PRODUCE", from, itemSnapshot: snapshotItems, createdByUid: uid });
}

export function sumOnStock(slots: SlotDoc[], artikelSixDigit: string) {
  const a = artikelSixDigit.trim();
  let total = 0;
  for (const s of slots) {
    for (const it of s.items || []) {
      if (isSixDigit(it.artikel) && it.artikel.trim() === a) {
        total += Number(it.qty || 0);
      }
    }
  }
  return total;
}

export function buildIndexByArtikel(slots: SlotDoc[]) {
  const map = new Map<string, Array<{ row: number; floor: number; item: SlotItem }>>();
  for (const s of slots) {
    for (const it of s.items || []) {
      const k = (it.artikel || "").trim();
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push({ row: s.row, floor: s.floor, item: it });
    }
  }
  return map;
}