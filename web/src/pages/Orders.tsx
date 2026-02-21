import { useEffect, useMemo, useState } from "react";
import { collection, addDoc, getDocs, orderBy, query, serverTimestamp, doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { T } from "../lib/i18n";
import type { UserProfile } from "../lib/auth";
import type { PlanDoc, ProfileDoc } from "../lib/warehouse";
import { loadSlots, sumOnStock } from "../lib/warehouse";

export default function Orders({ me }: { me: UserProfile | null }) {
  const role = me?.role || "INSPECT";
  const canPlanner = role === "ADMIN" || role === "PLANNER";
  const canVersorger = role === "ADMIN" || role === "VERSORGER";

  const [plans, setPlans] = useState<Array<{ id: string; data: PlanDoc }>>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileDoc>>({});
  const [slots, setSlots] = useState<any[]>([]);
  const [msg, setMsg] = useState("");

  // create/edit
  const [profileArtikel, setProfileArtikel] = useState("");
  const [profileQty, setProfileQty] = useState(1);
  const [shift, setShift] = useState<"MORNING" | "DAY" | "NIGHT">("MORNING");
  const [etaSwitchMin, setEtaSwitchMin] = useState<number>(0);

  async function refresh() {
    setMsg("");
    const pSnap = await getDocs(query(collection(db, "plans"), orderBy("createdAt", "desc")));
    setPlans(pSnap.docs.map((d) => ({ id: d.id, data: d.data() as PlanDoc })));

    const profSnap = await getDocs(collection(db, "profiles"));
    const map: Record<string, ProfileDoc> = {};
    profSnap.docs.forEach((d) => {
      const pd = d.data() as ProfileDoc;
      map[pd.profileArtikel] = pd;
    });
    setProfiles(map);

    const s = await loadSlots();
    setSlots(s as any);
  }

  useEffect(() => {
    refresh();
  }, []);

  const current = plans.find((p) => p.data.status !== "CANCELLED")?.data || null;

  async function createPlan() {
    if (!canPlanner) return;
    const p = profiles[profileArtikel.trim()];
    if (!p) return setMsg("❌ Profile not found");
    const qty = Math.max(1, Number(profileQty || 1));

    const requiredSteg = p.components.map((c) => ({
      pa: c.pa,
      stegArtikel: c.stegArtikel,
      qty, // 1 per profile * qty (your base rule)
    }));

    await addDoc(collection(db, "plans"), {
      profileArtikel: p.profileArtikel,
      profileQty: qty,
      shift,
      etaSwitchMin: etaSwitchMin || 0,
      status: "OPEN",
      requiredSteg,
      prepared: false,
      producedQty: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdByUid: me?.uid || "",
    } satisfies PlanDoc);

    setMsg(`✅ ${T.createOrder}`);
    await refresh();
  }

  async function markPrepared(id: string, prepared: boolean) {
    if (!canVersorger) return;
    await updateDoc(doc(db, "plans", id), {
      prepared,
      updatedAt: serverTimestamp(),
      status: prepared ? "READY" : "OPEN",
    });
    await refresh();
  }

  async function setProduced(id: string, producedQty: number) {
    if (!canPlanner) return;
    await updateDoc(doc(db, "plans", id), {
      producedQty: Math.max(0, Number(producedQty || 0)),
      updatedAt: serverTimestamp(),
    });
    await refresh();
  }

  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>{T.tabOrders}</h2>

      {msg ? <div style={{ marginBottom: 10 }}>{msg}</div> : null}

      {canPlanner ? (
        <div style={card}>
          <div style={{ fontWeight: 900, marginBottom: 10 }}>{T.createOrder}</div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input value={profileArtikel} onChange={(e) => setProfileArtikel(e.target.value)} placeholder="Artikel Profile (6001-001)" style={inpWide} />
            <input type="number" min={1} value={profileQty} onChange={(e) => setProfileQty(Number(e.target.value))} placeholder="Qty" style={inp} />

            <select value={shift} onChange={(e) => setShift(e.target.value as any)} style={inp}>
              <option value="MORNING">{T.shiftMorning}</option>
              <option value="DAY">{T.shiftDay}</option>
              <option value="NIGHT">{T.shiftNight}</option>
            </select>

            <input
              type="number"
              min={0}
              value={etaSwitchMin}
              onChange={(e) => setEtaSwitchMin(Number(e.target.value))}
              placeholder={T.etaSwitch}
              style={inpWide}
            />

            <button onClick={createPlan} style={btnStrong}>{T.createOrder}</button>
          </div>

          <div style={{ opacity: 0.7, marginTop: 8 }}>
            Подсказка: профиль берётся из <code>profiles</code>, Steg — из компонентов PA.
          </div>
        </div>
      ) : null}

      <div style={{ marginTop: 12 }}>
        {plans.map((p) => (
          <div key={p.id} style={{ ...card, marginTop: 10 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ fontWeight: 900 }}>
                {p.data.profileArtikel} × {p.data.profileQty}
              </div>
              <div style={{ opacity: 0.8 }}>
                {T.shift}: <b>{p.data.shift}</b> • ETA: <b>{p.data.etaSwitchMin || 0} min</b>
              </div>
              <div style={{ marginLeft: "auto", opacity: 0.85 }}>
                {T.status}: <b>{p.data.status}</b> • {bi("Готово", "Bereit")}: <b>{p.data.prepared ? "YES" : "NO"}</b>
              </div>
            </div>

            <div style={{ marginTop: 10, overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 680 }}>
                <thead>
                  <tr style={{ textAlign: "left" }}>
                    <th style={th}>PA</th>
                    <th style={th}>Steg</th>
                    <th style={th}>{T.qty}</th>
                    <th style={th}>{bi("На складе", "Am Lager")}</th>
                    <th style={th}>{T.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {p.data.requiredSteg.map((r, idx) => {
                    const onStock = sumOnStock(slots as any, r.stegArtikel);
                    const ok = onStock >= r.qty;
                    return (
                      <tr key={idx}>
                        <td style={td}>{r.pa}</td>
                        <td style={{ ...td, fontWeight: 900 }}>{r.stegArtikel}</td>
                        <td style={td}><b>{r.qty}</b></td>
                        <td style={td}>{onStock}</td>
                        <td style={{ ...td, fontWeight: 900 }}>{ok ? `🟢 ${T.ok}` : `🔴 ${T.shortage}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
              {canVersorger ? (
                <>
                  <button onClick={() => markPrepared(p.id, true)} style={btnStrong}>
                    {bi("Steg заказ готов", "Steg bereit")}
                  </button>
                  <button onClick={() => markPrepared(p.id, false)} style={btn}>
                    {bi("Снять готовность", "Bereit entfernen")}
                  </button>
                </>
              ) : null}

              {canPlanner ? (
                <>
                  <div style={{ marginLeft: "auto", opacity: 0.8 }}>
                    {bi("Факт произведено", "Produziert")}:{" "}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={p.data.producedQty || 0}
                    onChange={(e) => setProduced(p.id, Number(e.target.value))}
                    style={inp}
                  />
                </>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <button onClick={refresh} style={{ ...btn, marginTop: 12 }}>{T.refresh}</button>
    </div>
  );
}

function bi(ru: string, de: string) {
  return `${ru} / ${de}`;
}

const card: React.CSSProperties = {
  padding: 12,
  borderRadius: 14,
  border: "1px solid #222",
  background: "#0f1116",
};

const btn: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#111",
  color: "#fff",
  fontWeight: 900,
};

const btnStrong: React.CSSProperties = {
  ...btn,
  background: "#1b2430",
};

const inp: React.CSSProperties = {
  padding: 10,
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#0b0c10",
  color: "#fff",
  minWidth: 140,
  outline: "none",
};

const inpWide: React.CSSProperties = {
  ...inp,
  minWidth: 220,
};

const th: React.CSSProperties = { padding: 8, borderBottom: "1px solid #222" };
const td: React.CSSProperties = { padding: 8, borderBottom: "1px solid #1c1c1c" };