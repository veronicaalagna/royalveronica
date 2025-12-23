"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  id: string;
  name?: string | null;
  onDeleted?: (id: string) => void;
  small?: boolean; // para usar estilos más compactos si hace falta
};

export default function SupplierDeleteButton({ id, name, onDeleted, small }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onDelete() {
    if (loading) return;
    const label = name ? `“${name}”` : "este proveedor";
    const ok = confirm(`¿Eliminar ${label}? Esta acción no se puede deshacer.`);
    if (!ok) return;

    setLoading(true);
    try {
      const r = await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        throw new Error(txt || "No se pudo eliminar el proveedor");
      }
      onDeleted?.(id);
      // refresco la lista
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Error al eliminar");
    } finally {
      setLoading(false);
    }
  }

  const style: React.CSSProperties = small
    ? { background: "#dc2626", color: "#fff", border: "none", borderRadius: 8, padding: "6px 8px", fontSize: 12 }
    : { background: "#dc2626", color: "#fff", border: "none", borderRadius: 8, padding: "8px 12px", fontSize: 14 };

  return (
    <button onClick={onDelete} style={style} disabled={loading} title="Eliminar proveedor">
      {loading ? "Eliminando..." : "Borrar"}
    </button>
  );
}
