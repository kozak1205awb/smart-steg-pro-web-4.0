import { useEffect, useMemo, useState } from "react";
import { T } from "../lib/i18n";
import type { UserProfile } from "../lib/auth";
import {
  ensureAllSlotsExist,
  loadSlots,
  type SlotDoc,
  type SlotItem,
  parseSlotKey,
  opMove,
  opProduce,
  opUpsertItem,
  setSlotZone,
} from "../lib/warehouse";
import LabelCapture from "../ui/LabelCapture";
import QRScanner from "../ui/QRScanner";
import SlotModal from "../ui/SlotModal";

export default function Storage({ me }: { me: UserProfile | null }) {
  const role = me?.role || "INSPECT";
  const canVersorger = role === "ADMIN" || role === "VERSORGER";

  const [slots, setSlots] = useState<SlotDoc[]>([]);
  const [selected, setSelected] = useState<{ row: number; floor: number } | null>(null);
  const [toast, setToast] = useState("");

  const [opType, setOpType] = useState<"ADD" | "RETURN" | "NEW">("ADD");
  const [toSlot, setToSlot] = useState("1-1");
  const [artikel, setArtikel] = useState("");
  const [lengthMm, setLengthMm] = useState<string>("");
  const [qty, setQty] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [labelUrl, setLabelUrl] = useState<string>("");

  const [moveFrom, setMoveFrom] = useState("1-1");
  const [moveTo, setMoveTo] = useState("1-2");

  const [confirmProduce, setConfirmProduce] = useState(false);
  const [produceSlot, setProduceSlot] = useState("1-1");

  async function refresh() {
    await ensureAllSlotsExist();
    setSlots(await loadSlots());
  }

  useEffect(() => {
    refresh();
  }, []);

  function getCell(row: number, floor: number) {
    const found = slots.find((s) => s.row === row && s.floor === floor);
    return found || ({ row, floor, items: [], zone: row <= 4 ? "PICK" : "NORMAL" } as SlotDoc);
  }

  async function doUpsert() {
    if (!canVersorger) return;

    const p = parseSlotKey(toSlot);
    if (!p) return setToast("❌ Slot format: row-floor, e.g. 6-1");

    const a = artikel.trim();
    if (!a) return setToast("❌ Artikel required");

    const item: SlotItem = {
      artikel: a,
      lengthMm: lengthMm.trim() ? Number(lengthMm) : undefined,
      qty: qty.trim() ? Number(qty) : undefined,
      date: date.trim() ? date.trim() : undefined,
      note: note.trim() ? note.trim() : undefined,
      labelUrl: labelUrl || undefined,
    };

    try {
      await opUpsertItem({ type: opType, to: p, item, uid: me?.uid });
      setToast("✅ OK");
      await refresh();
    } catch (e: any) {
      if (e?.message === "FORBIDDEN_MIX") setToast(`❌ ${T.noMix}`);
      else setToast(`❌ ${e?.message || "error"}`);
    }
  }

  async function doMove() {
    if (!canVersorger) return;
    const f = parseSlotKey(moveFrom);
    const t = parseSlotKey(moveTo);
    if (!f || !t) return setToast("❌ Slot format: row-floor");
    await opMove({ from: f, to: t, uid: me?.uid });
    setToast("✅ MOVE OK");
    await refresh();
  }

  async function doProduce() {
    if (!canVersorger) return;
    const f = parseSlotKey(produceSlot);
    if (!f) return setToast("❌ Slot format: row-floor");
    try {
      await opProduce({ from: f, uid: me?.uid, confirmed: confirmProduce });
      setToast("✅ PRODUCE OK");
      setConfirmProduce(false);
      await refresh();
    } catch {
      setToast("❌ NEED CONFIRM");
    }
  }

  async function toggleRowZone(row: number) {
    if (!canVersorger) return;
    const any = getCell(row, 1);
    const next = any.zone === "PICK" ? "NORMAL" : "PICK";
    await setSlotZone(row, next);
    await refresh();
  }

  return (
    <div style={{ padding: 14 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>{T.tabStorage}</h2>
        <button onClick={refresh} style={btn}>{T.refresh}</button>
        <div style={{ marginLeft: "auto", opacity: 0.85 }}>
          {T.emptyFloorRule}: <b>ON</b> • {T.lastPhotoRule}: <b>ON</b> • {T.noMix}: <b>ON</b>
        </div>
      </div>

      {toast ? <div style={{ marginTop: 10 }}>{toast}</div> : null}

      <div style={card}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ fontWeight: 900 }}>{canVersorger ? bi("Операции склада", "Lager Aktionen") : bi("Просмотр", "Ansicht")}</div>

          <select value={opType} onChange={(e) => setOpType(e.target.value as any)} disabled={!canVersorger} style={sel}>
            <option value="ADD">{T.add}</option>
            <option value="RETURN">{T.ret}</option>
            <option value="NEW">{T.nw}</option>
          </select>

          <input value={toSlot} onChange={(e) => setToSlot(e.target.value)} placeholder="Куда / Ziel (row-floor)" disabled={!canVersorger} style={inp} />
          <QRScanner disabled={!canVersorger} onDetected={(v) => setToSlot(v)} />

          <input value={artikel} onChange={(e) => setArtikel(e.target.value)} placeholder="Artikel (284790 / reste / Profile / Gesperrt)" disabled={!canVersorger} style={inpWide} />

          <input value={lengthMm} onChange={(e) => setLengthMm(e.target.value)} placeholder={`${T.length} optional`} disabled={!canVersorger} style={inp} />
          <input value={qty} onChange={(e) => setQty(e.target.value)} placeholder={`${T.qty} optional`} disabled={!canVersorger} style={inp} />
          <input value={date} onChange={(e) => setDate(e.target.value)} placeholder={`${T.date} optional`} disabled={!canVersorger} style={inp} />

          <LabelCapture
            disabled={!canVersorger}
            onUploaded={(url) => {
              setLabelUrl(url);
              setToast(`✅ ${T.labelOk}`);
            }}
          />

          <button onClick={doUpsert} disabled={!canVersorger} style={btnStrong}>
            {T.confirm}
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={`${T.note} optional`} disabled={!canVersorger} style={{ ...inpWide, flex: 1 }} />
          <div style={{ opacity: 0.8 }}>
            Формат / Format: <b>6-1</b>
          </div>
        </div>
      </div>

      {canVersorger ? (
        <div style={{ ...card, marginTop: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div style={{ fontWeight: 900 }}>{bi("Перемещение", "Verschieben")}</div>
            <input value={moveFrom} onChange={(e) => setMoveFrom(e.target.value)} placeholder="Откуда / Von" style={inp} />
            <QRScanner onDetected={(v) => setMoveFrom(v)} />
            <input value={moveTo} onChange={(e) => setMoveTo(e.target.value)} placeholder="Куда / Nach" style={inp} />
            <QRScanner onDetected={(v) => setMoveTo(v)} />
            <button onClick={doMove} style={btnStrong}>{T.move}</button>

            <div style={{ width: 16 }} />

            <div style={{ fontWeight: 900 }}>{bi("Списание", "Produktion")}</div>
            <input value={produceSlot} onChange={(e) => setProduceSlot(e.target.value)} placeholder="Слот / Slot" style={inp} />
            <QRScanner onDetected={(v) => setProduceSlot(v)} />

            <label style={{ display: "flex", alignItems: "center", gap: 8, opacity: 0.9 }}>
              <input type="checkbox" checked={confirmProduce} onChange={(e) => setConfirmProduce(e.target.checked)} />
              {bi("Подтверждаю € и очистку этажей выше", "Bestätige € und leere Etagen darüber")}
            </label>

            <button onClick={doProduce} style={{ ...btnStrong, borderColor: "#5a2a2a" }}>{T.produce}</button>
          </div>
        </div>
      ) : null}

      <div style={{ marginTop: 12, overflowX: "hidden" }}>
        <div style={{ display: "grid", gap: 8 }}>
          {[5, 4, 3, 2, 1].map((floor) => (
            <div key={floor} style={{ display: "grid", gridTemplateColumns: "54px 1fr 54px", gap: 8, alignItems: "center" }}>
              <div style={floorBadge}>{floor}</div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(38, minmax(0, 1fr))", gap: 4 }}>
                {Array.from({ length: 38 }, (_, i) => 38 - i).map((row) => {
                  const cell = getCell(row, floor);
                  const occ = (cell.items || []).length > 0;
                  const isPick = cell.zone === "PICK";
                  return (
                    <button
                      key={`${row}-${floor}`}
                      onClick={() => setSelected({ row, floor })}
                      style={{
                        height: 34,
                        borderRadius: 8,
                        border: "1px solid #2a2a2a",
                        background: occ ? "#1b2430" : "#0f1116",
                        color: "#fff",
                        fontWeight: 900,
                        position: "relative",
                        outline: "none",
                        boxShadow: isPick ? "0 0 0 1px rgba(0,200,120,0.55) inset" : "none",
                      }}
                      title={`${row}-${floor}`}
                    >
                      {row}
                      <span style={{ position: "absolute", right: 6, bottom: 4, opacity: 0.6, fontSize: 10 }}>
                        {occ ? "●" : "○"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={floorBadge}>{floor}</div>
            </div>
          ))}

          <div style={{ display: "grid", gridTemplateColumns: "54px 1fr 54px", gap: 8, marginTop: 2, alignItems: "center" }}>
            <div />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(38, minmax(0, 1fr))", gap: 4 }}>
              {Array.from({ length: 38 }, (_, i) => 38 - i).map((row) => {
                const isPick = getCell(row, 1).zone === "PICK";
                return (
                  <button
                    key={`rowtoggle-${row}`}
                    onClick={() => toggleRowZone(row)}
                    disabled={!canVersorger}
                    style={{
                      height: 28,
                      borderRadius: 8,
                      border: "1px solid #2a2a2a",
                      background: isPick ? "rgba(0,200,120,0.15)" : "#0f1116",
                      color: "#fff",
                      fontWeight: 800,
                      opacity: canVersorger ? 1 : 0.6,
                    }}
                    title={bi("Переключить зону ряда", "Reihen-Zone umschalten")}
                  >
                    {row}
                  </button>
                );
              })}
            </div>
            <div />
          </div>
        </div>
      </div>

      {selected ? (
        <SlotModal
          me={me}
          row={selected.row}
          floor={selected.floor}
          slot={getCell(selected.row, selected.floor)}
          onClose={() => setSelected(null)}
          onChanged={refresh}
        />
      ) : null}
    </div>
  );
}

function bi(ru: string, de: string) {
  return `${ru} / ${de}`;
}

const card: React.CSSProperties = {
  marginTop: 12,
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
  minWidth: 240,
};

const sel: React.CSSProperties = {
  ...inp,
  minWidth: 160,
};

const floorBadge: React.CSSProperties = {
  width: 54,
  height: 34,
  borderRadius: 10,
  border: "1px solid #2a2a2a",
  display: "grid",
  placeItems: "center",
  fontWeight: 900,
  background: "#111",
};