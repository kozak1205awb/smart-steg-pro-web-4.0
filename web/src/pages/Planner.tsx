import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "../lib/firebase";
import { T } from "../lib/i18n";
import type { UserProfile } from "../lib/auth";
import type { ProfileDoc } from "../lib/warehouse";
import { buildIndexByArtikel, isSixDigit, loadSlots, sumOnStock } from "../lib/warehouse";

export default function Planner({ me }: { me: UserProfile | null }) {
  const [profileArtikel, setProfileArtikel] = useState("");
  const [profile, setProfile] = useState<ProfileDoc | null>(null);
  const [slots, setSlots] = useState<any[]>([]);
  const [msg, setMsg] = useState("");

  async function refreshSlots() {
    const s = await loadSlots();
    setSlots(s as any);
  }

  useEffect(() => {
    refreshSlots();
  }, []);

  async function loadProfile() {
    setMsg("");
    setProfile(null);
    const code = profileArtikel.trim();
    if (!code) return;

    const snap = await getDoc(doc(db, "profiles", code));
    if (!snap.exists()) {
      setMsg(bi("Профиль не найден", "Profil nicht gefunden"));
      return;
    }
    setProfile(snap.data() as ProfileDoc);
    await refreshSlots();
  }

  const index = useMemo(() => buildIndexByArtikel(slots as any), [slots]);

  const lines = useMemo(() => {
    if (!profile) return [];
    return profile.components.map((c) => {
      const artikel = c.stegArtikel.trim();
      const onStock = isSixDigit(artikel) ? sumOnStock(slots as any, artikel) : 0;
      const locations = (index.get(artikel) || []).slice(0, 12); // short list
      return { ...c, artikel, onStock, locations };
    });
  }, [profile, slots, index]);

  return (
    <div style={{ padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>{T.tabPlanner}</h2>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div>
          <div style={{ opacity: 0.75 }}>{bi("Artikel Profile", "Artikel Profil")}</div>
          <input value={profileArtikel} onChange={(e) => setProfileArtikel(e.target.value)} placeholder="6001-001" style={inpWide} />
        </div>

        <button onClick={loadProfile} style={btnStrong}>
          {bi("Показать", "Anzeigen")}
        </button>

        <button onClick={refreshSlots} style={btn}>
          {T.refresh}
        </button>
      </div>

      {msg ? <div style={{ marginTop: 10 }}>{msg}</div> : null}

      {profile ? (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 900 }}>
            {bi("Профиль", "Profil")}: <b>{profile.profileArtikel}</b> • {T.length}: <b>{profile.lengthMm} mm</b>
          </div>

          <div style={{ marginTop: 10, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 820 }}>
              <thead>
                <tr style={{ textAlign: "left" }}>
                  <th style={th}>PA</th>
                  <th style={th}>Steg Artikel</th>
                  <th style={th}>{bi("На складе", "Am Lager")}</th>
                  <th style={th}>{bi("Где лежит (точное совпадение 6 цифр)", "Lagerplätze (exakt 6-stellig)")}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td style={td}>{l.pa}</td>
                    <td style={{ ...td, fontWeight: 900 }}>{l.artikel}</td>
                    <td style={td}>{l.onStock}</td>
                    <td style={td}>
                      {l.locations.length ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {l.locations.map((x, idx) => (
                            <span key={idx} style={pill}>
                              {x.row}-{x.floor} • {x.item.qty ?? "-"} STCK • {x.item.lengthMm ?? "-"} mm • {x.item.date ?? "-"}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ opacity: 0.7 }}>{bi("Нет точного совпадения", "Kein exakter Treffer")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function bi(ru: string, de: string) {
  return `${ru} / ${de}`;
}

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

const inpWide: React.CSSProperties = {
  padding: 10,
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#0b0c10",
  color: "#fff",
  minWidth: 220,
  outline: "none",
};

const th: React.CSSProperties = { padding: 8, borderBottom: "1px solid #222" };
const td: React.CSSProperties = { padding: 8, borderBottom: "1px solid #1c1c1c", verticalAlign: "top" };

const pill: React.CSSProperties = {
  border: "1px solid #2a2a2a",
  background: "#0b0c10",
  padding: "6px 8px",
  borderRadius: 999,
  fontSize: 12,
};