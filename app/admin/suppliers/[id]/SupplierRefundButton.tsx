"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  supplierId: string;
  onCreated?: () => void;
};

export default function SupplierRefundButton({ supplierId, onCreated }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (busy) return;

    const rawAmount = prompt("Importe del reintegro (ARS):", "");
    if (rawAmount == null) return;

    // Normalizar número (permite coma o punto)
    const normalized = String(rawAmount).replace(/\./g, "").replace(",", ".");
    const amount = Number(normalized);
    if (!isFinite(amount) || amount <= 0) {
      alert("Importe inválido.");
      return;
    }

    const note = prompt("Detalle / nota (opcional):", "") ?? "";

    setBusy(true);
    try {
      // Ajusta esta ruta si tu API difiere:
      const res = await fetch(`/api/suppliers/refunds`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          amount: Math.round(amount), // entero ARS
          note,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || "Error HTTP");
      }

      onCreated?.();
      // Si estoy en el detalle del proveedor, refresco; si no, recargo
      if (location.pathname.startsWith("/admin/suppliers/")) {
        router.refresh();
      } else {
        location.reload();
      }
    } catch (err) {
      console.error(err);
      alert("No se pudo registrar el reintegro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={onClick} disabled={busy} className="btn btn-warning">
      {busy ? "Guardando..." : "Reintegro"}
    </button>
  );
}