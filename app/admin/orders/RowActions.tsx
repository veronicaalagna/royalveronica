// app/admin/orders/RowActions.tsx
"use client";

import Link from "next/link";
import { useCallback, useState } from "react";

export default function RowActions({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  const onDelete = useCallback(async () => {
    if (busy) return;
    if (!confirm("¿Eliminar la orden? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/orders/${id}`, { method: "DELETE" });
      if (r.ok) {
        location.reload();
      } else {
        const j = await r.json().catch(() => ({} as any));
        alert(j?.error || "No se pudo eliminar la orden");
      }
    } finally {
      setBusy(false);
    }
  }, [busy, id]);

  return (
    <div className="flex items-center gap-2 shrink-0">
      <Link href={`/admin/orders/${id}/edit`} className="px-2 py-1.5 rounded-md border text-xs">
        Editar
      </Link>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="px-2 py-1.5 rounded-md bg-red-600 text-white text-xs active:opacity-80 disabled:opacity-50"
      >
        Borrar
      </button>
    </div>
  );
}
