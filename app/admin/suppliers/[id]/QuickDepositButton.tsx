"use client";
import { useState } from "react";

export default function QuickDepositButton({
  supplierId, orderId, onCreated
}: { supplierId: string; orderId: string; onCreated?: () => void }) {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;
    const amountStr = prompt("Importe del depósito (ARS, ej: 125000):");
    if (!amountStr) return;
    const amount = Number(String(amountStr).replace(/\./g, "").replace(",", "."));
    if (!isFinite(amount) || amount <= 0) { alert("Importe inválido"); return; }
    const note = prompt("Nota (opcional):") || "";

    setBusy(true);
    try {
      const res = await fetch("/api/supplier-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ supplierId, orderId, amount, note })
      });
      if (!res.ok) throw new Error(await res.text());
      onCreated?.();
      if (typeof window !== "undefined") window.location.reload();
    } catch (e: any) {
      alert("No pude crear el depósito:\n" + (e?.message || String(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="btn btn-primary" onClick={onClick} disabled={busy}>
      {busy ? "Guardando…" : "Depositar"}
    </button>
  );
}
