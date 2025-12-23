"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Alliance = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  commissionBps?: number | null;
};

export default function AllianceRowActions({ alliance }: { alliance: Alliance }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState(alliance.name || "");
  const [phone, setPhone] = useState(alliance.phone || "");
  const [email, setEmail] = useState(alliance.email || "");
  // Mostrar/editar en porcentaje, guardar en bps
  const [commissionPct, setCommissionPct] = useState(
    String((alliance.commissionBps ?? 0) / 100)
  );

  async function save() {
    setBusy(true);
    try {
      const body = {
        name,
        phone,
        email,
        commissionBps: Math.round((Number(commissionPct) || 0) * 100),
      };
      const res = await fetch(`/api/alliances/${alliance.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setEditing(false);
        router.refresh();
      } else {
        alert("No se pudo guardar la alianza.");
      }
    } catch {
      alert("Error guardando la alianza.");
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    if (!confirm("¿Eliminar alianza? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/alliances/${alliance.id}`, { method: "DELETE" });
      if (res.ok) {
        // Si estoy en el detalle, vuelvo al listado; si no, refresco la lista
        if (location.pathname.startsWith("/admin/alliances/")) {
          location.href = "/admin/alliances";
        } else {
          router.refresh();
        }
      } else {
        alert("No se pudo eliminar la alianza.");
      }
    } catch {
      alert("Error eliminando la alianza.");
    } finally {
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input placeholder="Nombre" value={name} onChange={e => setName(e.target.value)} />
        <input placeholder="Teléfono" value={phone} onChange={e => setPhone(e.target.value)} />
        <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        <input
          type="number"
          step="0.01"
          placeholder="% comisión"
          value={commissionPct}
          onChange={e => setCommissionPct(e.target.value)}
          style={{ width: 120 }}
        />
        <button onClick={save} disabled={busy} className="btn btn-success">
          {busy ? "Guardando..." : "Guardar"}
        </button>
        <button onClick={() => setEditing(false)} className="btn btn-secondary">Cancelar</button>
      </div>
    );
  }

  return (
    <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
      <Link href={`/admin/alliances/${alliance.id}`} className="btn btn-success">Ver</Link>
      <button onClick={() => setEditing(true)} className="btn btn-secondary">Editar</button>
      <button onClick={del} disabled={busy} className="btn btn-danger">
        {busy ? "Eliminando..." : "Eliminar"}
      </button>
    </span>
  );
}