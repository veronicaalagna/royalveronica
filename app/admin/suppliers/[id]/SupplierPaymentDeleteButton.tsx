"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  id: string;            // ID del pago a proveedor
  onDeleted?: () => void;
};

export default function SupplierPaymentDeleteButton({ id, onDeleted }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (busy) return;
    if (!confirm("¿Eliminar este pago al proveedor? Esta acción no se puede deshacer.")) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/suppliers/payments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text());

      onDeleted?.();
      if (location.pathname.startsWith("/admin/suppliers/")) {
        router.refresh();
      } else {
        location.reload();
      }
    } catch (err) {
      console.error(err);
      alert("No se pudo eliminar el pago.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={onDelete} disabled={busy} className="btn btn-danger">
      {busy ? "Eliminando..." : "Eliminar pago"}
    </button>
  );
}