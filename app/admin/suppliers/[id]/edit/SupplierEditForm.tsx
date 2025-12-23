"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SupplierEditForm({ initial }: { initial: any }) {
  const router = useRouter();
  const [name, setName] = useState<string>(initial?.name || "");
  const [cuit, setCuit] = useState<string>(initial?.cuit || "");
  const [phone, setPhone] = useState<string>(initial?.phone || "");
  const [email, setEmail] = useState<string>(initial?.email || "");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);

    const res = await fetch(`/api/suppliers/${initial.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, cuit, phone, email })
    });

    if (res.ok) {
      // Volver al detalle del proveedor y refrescar datos
      router.push(`/admin/suppliers/${initial.id}`);
      router.refresh();
    } else {
      const text = await res.text().catch(()=>"");
      alert("No se pudo guardar los cambios.\n" + (text || ""));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="form-grid">
      <div className="field">
        <span className="label">Nombre</span>
        <input className="input" value={name} onChange={e=>setName(e.target.value)} required />
      </div>

      <div className="field">
        <span className="label">CUIT</span>
        <input className="input" value={cuit} onChange={e=>setCuit(e.target.value)} />
      </div>

      <div className="field">
        <span className="label">Teléfono</span>
        <input className="input" value={phone} onChange={e=>setPhone(e.target.value)} />
      </div>

      <div className="field">
        <span className="label">Email</span>
        <input type="email" className="input" value={email} onChange={e=>setEmail(e.target.value)} />
      </div>

      <div style={{display:"flex", gap:8, marginTop:12}}>
        <button type="submit" disabled={busy} className="btn btn-primary">
          {busy ? "Guardando..." : "Guardar cambios"}
        </button>
        <a href={`/admin/suppliers/${initial.id}`} className="btn btn-secondary">Cancelar</a>
      </div>
    </form>
  );
}