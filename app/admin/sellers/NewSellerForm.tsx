"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewSellerForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [commissionBps, setCommissionBps] = useState("0");
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      setSaving(true);
      const body = {
        fullName,
        phone,
        email,
        commissionBps: Number(commissionBps || 0)
      };
      const res = await fetch("/api/sellers", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const msg = await res.text().catch(()=>"");
        throw new Error(msg || "Error al crear vendedor");
      }
      router.push("/admin/sellers");
      router.refresh?.();
    } catch (err:any) {
      alert(err?.message || "Error al crear vendedor");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-grid">
      <div className="field">
        <span className="label">Nombre</span>
        <input
          className="input"
          value={fullName}
          onChange={e=>setFullName(e.target.value)}
          placeholder="Nombre y apellido"
          required
        />
      </div>

      <div className="field">
        <span className="label">Teléfono</span>
        <input
          className="input"
          value={phone}
          onChange={e=>setPhone(e.target.value)}
          placeholder="Ej: 11 5555-5555"
        />
      </div>

      <div className="field">
        <span className="label">Email</span>
        <input
          className="input"
          type="email"
          value={email}
          onChange={e=>setEmail(e.target.value)}
          placeholder="nombre@dominio.com"
        />
      </div>

      <div className="field">
        <span className="label">Comisión (bps)</span>
        <input
          className="input"
          type="number"
          min="0"
          step="1"
          value={commissionBps}
          onChange={e=>setCommissionBps(e.target.value)}
          placeholder="Ej: 300 (3%)"
        />
      </div>

      <div style={{display:"flex", gap:8}}>
        <button className="btn btn-primary" disabled={saving}>
          {saving ? "Guardando..." : "Crear vendedor"}
        </button>
        <a href="/admin/sellers" className="btn btn-secondary">Cancelar</a>
      </div>
    </form>
  );
}