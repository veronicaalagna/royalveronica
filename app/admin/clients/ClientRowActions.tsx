"use client";

import { useState } from "react";
import Link from "next/link";

export default function ClientRowActions({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);

  async function del() {
    if (!confirm("¿Eliminar cliente?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("DELETE /api/clients/:id falló");
      if (typeof window !== "undefined") window.location.reload();
    } catch (e) {
      console.error(e);
      alert("No se pudo eliminar el cliente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Link href={`/admin/clients/${id}`} className="btn btn-success">Ver</Link>
      <Link href={`/admin/clients/${id}?edit=1`} className="btn btn-primary">Editar</Link>
      <button onClick={del} disabled={busy} className="btn btn-danger">
        {busy ? "Eliminando..." : "Eliminar"}
      </button>
    </div>
  );
}