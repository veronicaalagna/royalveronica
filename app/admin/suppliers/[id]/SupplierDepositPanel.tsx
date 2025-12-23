"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  supplierId: string;
  orderId: string;
  pending?: number; // saldo a cubrir (ARS enteros)
};

export default function SupplierDepositPanel({ supplierId, orderId, pending }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;

    const def = pending && pending > 0 ? String(Math.round(pending)) : "";
    const raw = prompt("Importe del depósito (ARS):", def);
    if (raw == null) return;

    const normalized = String(raw).replace(/\./g, "").replace(",", ".");
    const amount = Number(normalized);
    if (!isFinite(amount) || amount <= 0) {
      alert("Importe inválido.");
      return;
    }

    const note = prompt("Detalle / nota (opcional):", "Depósito") ?? "Depósito";

    setBusy(true);
    try {
      const res = await fetch(`/api/suppliers/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          orderId,
          amount: Math.round(amount), // ARS enteros
          note,
        }),
      });
      if (!res.ok) throw new Error(await res.text());

      router.refresh();
    } catch (err) {
      console.error(err);
      alert("No se pudo registrar el depósito.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={onClick} disabled={busy} className="btn btn-secondary">
      {busy ? "Guardando…" : "Depositar"}
    </button>
  );
}
