"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SellerEditForm({ initial }: { initial: any }) {
  const router = useRouter();

  const [name, setName] = useState<string>(initial.fullName || "");
  const [phone, setPhone] = useState<string>(initial.phone || "");
  const [email, setEmail] = useState<string>(initial.email || "");
  // Mostrar comisión en porcentaje: bps/100
  const [commissionPct, setCommissionPct] = useState<string>(
    ((Number(initial.commissionBps || 0) / 100)).toString()
  );

  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const body = {
        fullName: name,
        phone,
        email,
        commissionPct: Number(commissionPct || 0)
      };
      const res = await fetch(`/api/sellers/${initial.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const txt = await res.text().catch(()=> "");
        throw new Error(txt || "Error al guardar");
      }
      // Volver a la ficha del vendedor
      router.push(`/admin/sellers/${initial.id}`);
      router.refresh();
    } catch (err) {
      console.error(err);
      alert("No se pudo guardar el vendedor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-grid" style={{ display: "grid", gap: 12, maxWidth: 600 }}>
      <div className="field">
        <span className="label">Nombre</span>
        <input className="input" value={name} onChange={e=>setName(e.target.value)} required />
      </div>

      <div className="field">
        <span className="label">Teléfono</span>
        <input className="input" value={phone} onChange={e=>setPhone(e.target.value)} />
      </div>

      <div className="field">
        <span className="label">Email</span>
        <input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} />
      </div>

      <div className="field">
        <span className="label">Comisión (%)</span>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={commissionPct}
          onChange={e=>setCommissionPct(e.target.value)}
        />
        <small style={{ opacity: 0.7 }}>Ej.: 5 = cinco por ciento. Se guarda internamente en bps.</small>
      </div>

      <div style={{ display:"flex", gap:8, marginTop: 8 }}>
        <button type="submit" className="btn btn-success" disabled={saving}>
          {saving ? "Guardando..." : "Guardar cambios"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={()=>history.back()} disabled={saving}>
          Cancelar
        </button>
      </div>
    </form>
  );
}