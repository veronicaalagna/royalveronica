"use client";
import { useState } from "react";

export default function ClientDeleteButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!confirm("¿Eliminar cliente? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
      if (res.ok) {
        if (location.pathname.startsWith("/admin/clients/")) location.href = "/admin/clients";
        else location.reload();
      } else {
        alert("No se pudo eliminar.");
      }
    } catch {
      alert("Error de red.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={onDelete} disabled={busy} className="btn btn-danger">
      {busy ? "Eliminando..." : "Eliminar"}
    </button>
  );
}