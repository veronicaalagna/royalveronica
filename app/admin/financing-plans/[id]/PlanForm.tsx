"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";

type Initial = {
  id?: string;
  name: string;
  installments: number;
  interestPct: number;
  minDownPct: number;
  active?: boolean;
};

export default function PlanForm({ initial }: { initial: Initial }) {
  const router = useRouter();
  const [name, setName] = useState(initial.name ?? "");
  const [installments, setInst] = useState(String(initial.installments ?? 0));
  const [interestPct, setInterestPct] = useState(String(initial.interestPct ?? 0));
  const [minDownPct, setMinDownPct] = useState(String(initial.minDownPct ?? 0));
  const [active, setActive] = useState<boolean>(Boolean(initial.active ?? true));
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);

    const payload = {
      name,
      installments: Number(installments || 0),
      interestPct: Number(interestPct || 0),
      minDownPct: Number(minDownPct || 0),
      active,
    };

    try {
      const res = await fetch(`/api/financing-plans${initial.id ? `/${initial.id}` : ""}`, {
        method: initial.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const j = await res.json().catch(() => ({} as { message?: string }));
        alert(j?.message ?? "No se pudo guardar el plan.");
        return;
      }

      router.push("/admin/financing-plans");
    } catch {
      alert("No se pudo guardar (error de red).");
    } finally {
      setSaving(false);
    }
  }

  async function delIt() {
    if (!initial.id) return;
    if (!confirm("¿Eliminar plan?")) return;

    const res = await fetch(`/api/financing-plans/${initial.id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json().catch(() => ({} as { message?: string }));
      alert(j?.message ?? "No se pudo eliminar.");
      return;
    }
    router.push("/admin/financing-plans");
  }

  return (
    <form onSubmit={save} className="space-y-4 max-w-lg">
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
          onChange={(e) => setInst(e.target.value)}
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

        {initial.id && (
          <button type="button" onClick={delIt} className="px-4 py-2 rounded bg-red-600 text-white">
            Eliminar
          </button>
        )}
      </div>
    </form>
  );
}
