"use client";
import React from "react";

type Props = { id: string; className?: string };

export default function PlanDeleteButton({ id, className }: Props) {
  async function onDel() {
    if (!confirm("¿Eliminar plan? Esta acción no se puede deshacer.")) return;

    try {
      const res = await fetch(`/api/financing-plans/${id}`, { method: "DELETE" });
      if (res.ok) {
        // recargamos para ver la lista actualizada
        location.reload();
        return;
      }
      const j: unknown = await res.json().catch(() => ({}));
      const msg = (j as { message?: string })?.message ?? "No se pudo eliminar el plan.";
      alert(msg);
    } catch {
      alert("No se pudo eliminar el plan (error de red).");
    }
  }

  return (
    <button onClick={onDel} className={className ?? "px-3 py-2 rounded bg-red-600 text-white"}>
      Eliminar
    </button>
  );
}
