"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewAllianceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [commissionPct, setCommissionPct] = useState("0");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) { alert("Nombre requerido"); return; }
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        commissionBps: Math.round((Number(commissionPct) || 0) * 100),
      };
      const res = await fetch("/api/alliances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        router.push("/admin/alliances");
        router.refresh();
      } else {
        const t = await res.text();
        alert("No se pudo crear la alianza.\n" + t);
      }
    } catch {
      alert("Error de red creando la alianza.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-grid">
      <div className="field">
        <span className="label">Nombre</span>
        <input className="input" value={name} onChange={e => setName(e.target.value)} required />
      </div>
      <div className="field">
        <span className="label">Teléfono</span>
        <input className="input" value={phone} onChange={e => setPhone(e.target.value)} />
      </div>
      <div className="field">
        <span className="label">Email</span>
        <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} />
      </div>
      <div className="field">
        <span className="label">% Comisión</span>
        <input className="input" type="number" step="0.01" value={commissionPct} onChange={e => setCommissionPct(e.target.value)} />
      </div>

      <div className="actions" style={{ display: "flex", gap: 8 }}>
        <button disabled={busy} className="btn btn-primary">
          {busy ? "Guardando..." : "Guardar"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => router.push("/admin/alliances")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}