"use client";
import { useState } from "react";

export default function ProductDeleteButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (busy) return;
    if (!confirm("¿Eliminar producto? Esta acción no se puede deshacer.")) return;

    try {
      setBusy(true);
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        alert("No se pudo eliminar el producto." + (msg ? `\n\n${msg}` : ""));
        return;
      }

      // Si estás en el detalle de un producto, redirigimos al listado; si no, recargamos.
      if (typeof window !== "undefined") {
        if (location.pathname.startsWith("/admin/products/")) {
          location.href = "/admin/products";
        } else {
          location.reload();
        }
      }
    } catch (e: any) {
      alert("Error al eliminar: " + (e?.message || e));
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