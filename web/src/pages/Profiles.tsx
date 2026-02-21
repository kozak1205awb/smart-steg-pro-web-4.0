import { useEffect, useState } from "react";
import { collection, doc, getDocs, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../lib/firebase";
import { T } from "../lib/i18n";
import type { UserProfile } from "../lib/auth";
import type { ProfileDoc } from "../lib/warehouse";

export default function Profiles({ me }: { me: UserProfile | null }) {
  const [all, setAll] = useState<ProfileDoc[]>([]);
  const [msg, setMsg] = useState("");

  const [profileArtikel, setProfileArtikel] = useState("");
  const [lengthMm, setLengthMm] = useState<number>(6500);
  const [componentsJson, setComponentsJson] = useState(
    JSON.stringify([{ pa: "PA1", stegArtikel: "284790" }], null, 2)
  );

  async function refresh() {
    const snap = await getDocs(collection(db, "profiles"));
    const list = snap.docs.map((d) => d.data() as ProfileDoc);
    list.sort((a, b) => a.profileArtikel.localeCompare(b.profileArtikel));
    setAll(list);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function save() {
    setMsg("");
    const key = profileArtikel.trim();
    if (!key) return setMsg("❌ Profile Artikel required");

    let components: any[] = [];
    try {
      components = JSON.parse(componentsJson);
      if (!Array.isArray(components)) throw new Error("components must be array");
    } catch {
      return setMsg("❌ JSON error");
    }

    const docData: ProfileDoc = {
      profileArtikel: key,
      lengthMm: Number(lengthMm || 0),
      components: components.map((c) => ({
        pa: String(c.pa || "").trim(),
        stegArtikel: String(c.stegArtikel || "").trim(),
      })),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, "profiles", key), docData, { merge: true });
    setMsg("✅ SAVED");
    await refresh();
  }

  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>{T.tabProfiles}</h2>

      {msg ? <div style={{ marginBottom: 10 }}>{msg}</div> : null}

      <div style={card}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input value={profileArtikel} onChange={(e) => setProfileArtikel(e.target.value)} placeholder="Artikel Profile (6001-001)" style={inpWide} />
          <input type="number" value={lengthMm} onChange={(e) => setLengthMm(Number(e.target.value))} placeholder="Länge mm" style={inp} />
          <button onClick={save} style={btnStrong}>{T.save}</button>
          <button onClick={refresh} style={btn}>{T.refresh}</button>
        </div>

        <div style={{ marginTop: 10, opacity: 0.85 }}>{bi("Компоненты PA (JSON)", "PA Komponenten (JSON)")}</div>
        <textarea value={componentsJson} onChange={(e) => setComponentsJson(e.target.value)} style={ta} />
      </div>

      <div style={{ marginTop: 12, opacity: 0.85 }}>
        {bi("Всего профилей", "Profile gesamt")}: <b>{all.length}</b>
      </div>

      <div style={{ marginTop: 10 }}>
        {all.slice(0, 60).map((p) => (
          <div key={p.profileArtikel} style={{ ...card, marginTop: 8 }}>
            <div style={{ fontWeight: 900 }}>
              {p.profileArtikel} • {p.lengthMm} mm
            </div>
            <div style={{ opacity: 0.8, marginTop: 6 }}>
              {p.components.map((c) => `${c.pa}:${c.stegArtikel}`).join(" | ")}
            </div>
          </div>
        ))}
      </div>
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

const inpWide: React.CSSProperties = { ...inp, minWidth: 240 };

const ta: React.CSSProperties = {
  width: "100%",
  minHeight: 220,
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#0b0c10",
  color: "#fff",
  padding: 12,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  fontSize: 12,
  outline: "none",
};