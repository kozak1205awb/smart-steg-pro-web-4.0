import { useMemo, useState } from "react";
import { T } from "../lib/i18n";
import type { UserProfile } from "../lib/auth";
import type { SlotDoc, SlotItem } from "../lib/warehouse";
import { opMove, opProduce, parseSlotKey } from "../lib/warehouse";
import LabelCapture from "./LabelCapture";
import QRScanner from "./QRScanner";

export default function SlotModal(props: {
  me: UserProfile | null;
  row: number;
  floor: number;
  slot: SlotDoc;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { me, row, floor, slot, onClose, onChanged } = props;

  const role = me?.role || "INSPECT";
  const canEdit = role === "ADMIN" || role === "VERSORGER";

  const [toast, setToast] = useState("");
  const [moveTo, setMoveTo] = useState(`${row}-${floor}`);
  const [confirmProduce, setConfirmProduce] = useState(false);

  const items = useMemo(() => (slot.items || []).filter(Boolean), [slot.items]);

  function fmtItem(it: SlotItem) {
    const a = it.artikel || "—";
    const l = it.lengthMm != null ? `${it.lengthMm} mm` : "—";
    const q = it.qty != null ? `${it.qty} STCK` : "—";
    const d = it.date || "—";
    const n = it.note || "";
    return { a, l, q, d, n };
  }

  async function doMove() {
    if (!canEdit) return;
    const to = parseSlotKey(moveTo);
    if (!to) return setToast("❌ Slot format: row-floor (e.g. 6-1)");
    await opMove({ from: { row, floor }, to, uid: me?.uid });
    setToast("✅ MOVE OK");
    await onChanged();
    onClose();
  }

  async function doProduce() {
    if (!canEdit) return;
    try {
      await opProduce({ from: { row, floor }, uid: me?.uid, confirmed: confirmProduce });
      setToast("✅ PRODUCE OK");
      setConfirmProduce(false);
      await onChanged();
      onClose();
    } catch {
      setToast("❌ NEED CONFIRM");
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.72)",
        display: "grid",
        placeItems: "center",
        zIndex: 200,
        padding: 12,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(720px, calc(100% - 12px))",
          background: "#0f1116",
          border: "1px solid #222",
          borderRadius: 16,
          padding: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <div style={{ fontWeight: 900, fontSize: 18 }}>
            {T.slot}: <b>{row}-{floor}</b>
          </div>
          <div style={{ marginLeft: "auto", opacity: 0.75 }}>
            {T.row}: {row} • {T.floor}: {floor}
          </div>
          <button
            onClick={onClose}
            style={{
              padding: "8px 10px",
              borderRadius: 12,
              border: "1px solid #2a2a2a",
              background: "#111",
              color: "#fff",
              fontWeight: 900,
            }}
          >
            ✕
          </button>
        </div>

        {toast ? <div style={{ marginTop: 10 }}>{toast}</div> : null}

        <div style={{ marginTop: 12, display: "grid", gap: 10 }}>
          <div style={{ opacity: 0.8, fontWeight: 900 }}>{T.content}:</div>

          {items.length === 0 ? (
            <div style={{ opacity: 0.7 }}>— EMPTY —</div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {items.map((it, idx) => {
                const f = fmtItem(it);
                return (
                  <div
                    key={idx}
                    style={{
                      padding: 10,
                      borderRadius: 14,
                      border: "1px solid #222",
                      background: "#0b0c10",
                      display: "grid",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                      <div style={{ fontWeight: 1000 }}>{f.a}</div>
                      <div style={{ opacity: 0.85 }}>{f.l}</div>
                      <div style={{ opacity: 0.85 }}>{f.q}</div>
                      <div style={{ opacity: 0.7 }}>{T.date}: {f.d}</div>
                    </div>
                    {f.n ? <div style={{ opacity: 0.8 }}>{T.note}: {f.n}</div> : null}
                    {it.labelUrl ? (
                      <a href={it.labelUrl} target="_blank" rel="noreferrer" style={{ opacity: 0.9 }}>
                        {T.label}: URL
                      </a>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {canEdit ? (
          <div style={{ marginTop: 14, borderTop: "1px solid #1f1f1f", paddingTop: 12, display: "grid", gap: 10 }}>
            <div style={{ fontWeight: 900 }}>{T.move}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                value={moveTo}
                onChange={(e) => setMoveTo(e.target.value)}
                placeholder="to (row-floor)"
                style={inp}
              />
              <QRScanner onDetected={(v) => setMoveTo(v)} />
              <button onClick={doMove} style={btnStrong}>
                {T.confirm}
              </button>

              <div style={{ width: 18 }} />

              <LabelCapture
                onUploaded={(url) => {
                  // В SlotModal фото просто показываем, а запись делаем в ADD/RETURN/NEW в Storage
                  setToast(`✅ ${T.labelOk}: ${url}`);
                }}
              />
            </div>

            <div style={{ fontWeight: 900, marginTop: 6 }}>{T.produce}</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, opacity: 0.9 }}>
                <input
                  type="checkbox"
                  checked={confirmProduce}
                  onChange={(e) => setConfirmProduce(e.target.checked)}
                />
                {" "}
                {`(${row}-${floor})`} {`— ${T.confirm}: € + очистка этажей выше`}
              </label>

              <button onClick={doProduce} style={{ ...btnStrong, borderColor: "#5a2a2a" }}>
                {T.produce}
              </button>
            </div>

            <div style={{ opacity: 0.7, marginTop: 4 }}>
              ⚠️ {T.emptyFloorRule}: если очистили этаж, все этажи выше в этом ряду становятся пустыми.
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 14, opacity: 0.75 }}>
            Доступ только просмотр / Nur Ansicht
          </div>
        )}
      </div>
    </div>
  );
}

const inp: React.CSSProperties = {
  padding: 10,
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#0b0c10",
  color: "#fff",
  minWidth: 160,
  outline: "none",
};

const btnStrong: React.CSSProperties = {
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid #2a2a2a",
  background: "#1b2430",
  color: "#fff",
  fontWeight: 900,
};