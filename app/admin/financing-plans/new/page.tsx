"use client";
import BackToAdmin from "../../../components/BackToAdmin";
import { useState } from "react";
import Link from "next/link";

export default function PlanNewPage() {
  const [name, setName] = useState("");
  const [installments, setInstallments] = useState("1");
  const [interestPct, setInterestPct] = useState("0");
  const [minDownPct, setMinDownPct] = useState("0");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/financing-plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        installments: Number(installments),
        interestPct: Number(interestPct),
        minDownPct: Number(minDownPct),
        active,
      }),
    });
    setBusy(false);
    if (res.ok) {
      location.href = "/admin/financing-plans";
    } else {
      const j = await res.json().catch(() => ({}));
      alert(j?.error || "Error al crear plan");
    }
  }

  return (
    <main style={{ padding: 16, maxWidth: 700, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 12 }}>
        Nuevo plan
      </h1>
      <form
        onSubmit={onSubmit}
        className="card"
        style={{ display: "grid", gap: 12 }}
      >
        <input
          placeholder="Nombre"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          type="number"
          min={1}
          step={1}
          placeholder="Cuotas"
          value={installments}
          onChange={(e) => setInstallments(e.target.value)}
          required
        />
        <input
          type="number"
          step="0.01"
          placeholder="% Interes"
          value={interestPct}
          onChange={(e) => setInterestPct(e.target.value)}
        />
        <input
          type="number"
          step="0.01"
          placeholder="% Anticipo minimo"
          value={minDownPct}
          onChange={(e) => setMinDownPct(e.target.value)}
        />
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Activo
        </label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Guardando..." : "Crear"}
          </button>
          <Link href="/admin/financing-plans" className="btn btn-secondary">
            Cancelar
          </Link>
        </div>
      </form>
    </main>
  );
}
