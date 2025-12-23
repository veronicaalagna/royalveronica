"use client";
import { useState } from "react";

export default function SellerDeleteButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (busy) return;
    if (!confirm("¿Eliminar vendedor? Esta acción no se puede deshacer.")) return;

    try {
      setBusy(true);
      const res = await fetch(`/api/sellers/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || "Error al eliminar");
      }
      // Si estoy en el detalle, voy al listado; si estoy en el listado, recargo.
      if (location.pathname.startsWith("/admin/sellers/")) {
        location.href = "/admin/sellers";
      } else {
        location.reload();
      }
    } catch (err) {
      console.error(err);
      alert("No se pudo eliminar el vendedor.");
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