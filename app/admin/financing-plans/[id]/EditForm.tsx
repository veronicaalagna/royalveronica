"use client";
import React, { useState } from "react";
import Link from "next/link";

type Plan = {
  id: string;
  name: string;
  installments: number;
  interestPct: number;   // porcentaje, ej 5 = 5%
  minDownPct: number;    // porcentaje de anticipo, ej 20 = 20%
  active: boolean;
};

export default function EditForm({ plan }: { plan: Plan }) {
  const [name, setName] = useState(plan.name);
  const [installments, setInstallments] = useState(String(plan.installments));
  const [interestPct, setInterestPct] = useState(String(plan.interestPct));
  const [minDownPct, setMinDownPct] = useState(String(plan.minDownPct));
  const [active, setActive] = useState<boolean>(plan.active);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    try {
      const res = await fetch(`/api/financing-plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          installments: Number(installments),
          interestPct: Number(interestPct),
          minDownPct: Number(minDownPct),
          active,
        }),
      });

      if (res.ok) {
        alert("Plan guardado.");
        location.assign("/admin/financing-plans");
      } else {
        const j = await res.json().catch(() => ({} as { message?: string }));
        alert(j?.message ?? "No se pudo guardar el plan.");
      }
    } catch {
      alert("No se pudo guardar (error de red).");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 max-w-lg">
      <div>
        <label className="block text-sm font-medium">Nombre</label>
        <input className="border p-2 w-full" value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div>
        <label className="block text-sm font-medium">Cuotas</label>
        <input
          type="number"
          className="border p-2 w-full"
          value={installments}
          onChange={(e) => setInstallments(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium">% Interés</label>
          <input
            type="number"
            step="0.01"
            className="border p-2 w-full"
            value={interestPct}
            onChange={(e) => setInterestPct(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium">% Anticipo mínimo</label>
          <input
            type="number"
            step="0.01"
            className="border p-2 w-full"
            value={minDownPct}
            onChange={(e) => setMinDownPct(e.target.value)}
          />
        </div>
      </div>

      <label className="inline-flex items-center gap-2">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Activo
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded bg-blue-600 text-white disabled:opacity-50"
        >
          {saving ? "Guardando..." : "Guardar"}
        </button>
        <Link href="/admin/financing-plans" className="px-4 py-2 rounded border">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
