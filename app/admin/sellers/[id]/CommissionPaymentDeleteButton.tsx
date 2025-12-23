"use client";
import { useState } from "react";

export default function CommissionPaymentDeleteButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!confirm("¿Eliminar este pago de comisión?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/sellers/payments/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(()=>({}));
        alert(data?.error || "No pude eliminar el pago.");
        setBusy(false);
        return;
      }
      location.reload();
    } catch {
      alert("Error eliminando el pago.");
      setBusy(false);
    }
  }

  return (
    <button onClick={onDelete} disabled={busy} className="btn btn-danger">
      {busy ? "Eliminando..." : "Eliminar"}
    </button>
  );
}