import { useRef, useState } from "react";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../lib/firebase";
import { T } from "../lib/i18n";

export default function LabelCapture(props: { disabled?: boolean; onUploaded: (url: string) => void }) {
  const { disabled, onUploaded } = props;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(file: File | null) {
    if (!file) return;
    setBusy(true);
    try {
      const path = `labels/${Date.now()}_${file.name.replace(/\s+/g, "_")}`;
      const r = ref(storage, path);
      await uploadBytes(r, file);
      const url = await getDownloadURL(r);
      onUploaded(url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: "none" }}
        onChange={(e) => onPick(e.target.files?.[0] || null)}
      />
      <button
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
        style={{
          padding: "10px 12px",
          borderRadius: 12,
          border: "1px solid #2a2a2a",
          background: "#111",
          color: "#fff",
          fontWeight: 900,
          opacity: disabled ? 0.6 : 1,
        }}
      >
        {busy ? "..." : T.labelScan}
      </button>
    </>
  );
}