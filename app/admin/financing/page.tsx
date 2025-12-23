"use client";

import { useEffect, useMemo, useState } from "react";

type Mode = "CASH" | "OWN_FIN" | "CARD" | "BANK_FIN";
type Plan = {
  id: string;
  mode: Mode;
  name: string;
  installments: number;
  interestBps: number;
  minDownPctBps: number;
  active: boolean;
};

const MODES: { value: Mode; label: string }[] = [
  { value: "CASH", label: "Efectivo" },
  { value: "OWN_FIN", label: "Financ. Propia" },
  { value: "CARD", label: "Tarjeta" },
  { value: "BANK_FIN", label: "Financ. Empresa" },
];

export default function FinancingPlansPage() {
  const [mode, setMode] = useState<Mode>("CARD");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [installments, setInstallments] = useState<number>(1);
  const [interestBps, setInterestBps] = useState<number>(0);
  const [minDownPctBps, setMinDownPctBps] = useState<number>(0);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () => plans.filter((p) => p.mode === mode).sort((a, b) => a.installments - b.installments),
    [plans, mode]
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/financing-rates`);
      const j = await r.json();
      setPlans(Array.isArray(j) ? j : []);
    } catch (e: any) {
      setError(e?.message || "No se pudieron cargar los planes");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function resetForm(m: Mode = mode) {
    setEditingId(null);
    setName("");
    setInstallments(1);
    setInterestBps(0);
    setMinDownPctBps(0);
    setActive(true);
    setMode(m);
  }

  function onEdit(p: Plan) {
    setEditingId(p.id);
    setMode(p.mode);
    setName(p.name);
    setInstallments(p.installments);
    setInterestBps(p.interestBps);
    setMinDownPctBps(p.minDownPctBps ?? 0);
    setActive(p.active);
  }

  async function onDelete(id: string) {
    if (!confirm("¿Eliminar este plan?")) return;
    setSaving(true);
    setError(null);
    try {
      const r = await fetch(`/api/financing-rates?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error || "No se pudo eliminar");
      await load();
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        mode,
        name: name.trim(),
        installments: Number(installments),
        interestBps: Number(interestBps),
        minDownPctBps: Number(minDownPctBps),
        active: Boolean(active),
      };
      if (!payload.name) throw new Error("Completá el nombre");

      if (editingId) {
        const r = await fetch(`/api/financing-rates?id=${encodeURIComponent(editingId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.error || "No se pudo actualizar");
      } else {
        const r = await fetch(`/api/financing-rates`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j?.error || "No se pudo crear");
      }

      await load();
      resetForm(mode);
    } catch (e: any) {
      setError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  }

  // ===== estilos compactos / fondo oscuro
  const page: React.CSSProperties = { padding: 12, maxWidth: 720, margin: "0 auto", color: "#f1f5f9", background: "#0b1220", minHeight: "100vh" };
  const card: React.CSSProperties = { background: "#0f172a", padding: 12, borderRadius: 10, display: "grid", gap: 10 };
  const row: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" };
  const label: React.CSSProperties = { display: "grid", gap: 4, fontSize: 13, flex: 1, minWidth: 160 };
  const inputBase: React.CSSProperties = { height: 36, border: "1px solid #334155", background: "#111827", color: "#f1f5f9", borderRadius: 8, padding: "0 8px", fontSize: 14 };
  const btn = (bg: string): React.CSSProperties => ({ background: bg, color: "#fff", border: "none", borderRadius: 8, height: 36, padding: "0 12px" });

  return (
    <main style={page}>
      <h1 style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>Planes de financiación</h1>

      {error && (
        <div style={{ ...card, background: "#1f2937", color: "#fecaca" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* Tabs de modo */}
      <div style={{ ...row, marginBottom: 10 }}>
        {MODES.map((m) => (
          <button
            key={m.value}
            onClick={() => setMode(m.value)}
            style={{
              ...btn(mode === m.value ? "#2563eb" : "#334155"),
              height: 32,
              padding: "0 10px",
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Form */}
      <form onSubmit={onSubmit} style={card}>
        <div style={{ ...row }}>
          <label style={label}>
            Modo
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
              style={{ ...inputBase }}
            >
              {MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label style={label}>
            Nombre
            <input value={name} onChange={(e) => setName(e.target.value)} style={inputBase} />
          </label>
        </div>

        <div style={{ ...row }}>
          <label style={label}>
            Cuotas (installments)
            <input
              type="number"
              min={1}
              value={installments}
              onChange={(e) => setInstallments(Number(e.target.value || 0))}
              style={inputBase}
            />
          </label>

          <label style={label}>
            Interés (basis points)
            <input
              type="number"
              min={0}
              value={interestBps}
              onChange={(e) => setInterestBps(Number(e.target.value || 0))}
              style={inputBase}
            />
            <small style={{ opacity: 0.7, fontSize: 12 }}>
              { (interestBps/100).toFixed(2) }% (mostrado al usuario)
            </small>
          </label>
        </div>

        <div style={{ ...row }}>
          <label style={label}>
            Anticipo mínimo (bps)
            <input
              type="number"
              min={0}
              value={minDownPctBps}
              onChange={(e) => setMinDownPctBps(Number(e.target.value || 0))}
              style={inputBase}
            />
            <small style={{ opacity: 0.7, fontSize: 12 }}>
              { (minDownPctBps/100).toFixed(2) }%
            </small>
          </label>

          <label style={label}>
            Activo
            <select value={active ? "1" : "0"} onChange={(e) => setActive(e.target.value === "1")} style={inputBase}>
              <option value="1">Sí</option>
              <option value="0">No</option>
            </select>
          </label>
        </div>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          {editingId && (
            <button type="button" onClick={() => resetForm(mode)} style={btn("#64748b")}>
              Cancelar edición
            </button>
          )}
          <button disabled={saving} style={btn("#2563eb")}>
            {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear plan"}
          </button>
        </div>
      </form>

      {/* Lista */}
      <section style={{ ...card, marginTop: 12 }}>
        <div style={{ fontWeight: 700 }}>Planes en: {MODES.find((m) => m.value === mode)?.label}</div>

        {loading ? (
          <div>Cargando…</div>
        ) : filtered.length === 0 ? (
          <div style={{ opacity: 0.8 }}>No hay planes para este modo.</div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {filtered.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 8,
                  alignItems: "center",
                  border: "1px solid #334155",
                  borderRadius: 8,
                  padding: 10,
                  background: "#0b1220",
                }}
              >
                <div style={{ display: "grid", gap: 2, fontSize: 14 }}>
                  <div style={{ fontWeight: 700 }}>{p.name}</div>
                  <div style={{ opacity: 0.85 }}>
                    {p.installments} cuotas · {(p.interestBps / 100).toFixed(2)}% · anticipo mín. {(p.minDownPctBps / 100).toFixed(2)}% · {p.active ? "Activo" : "Inactivo"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => onEdit(p)} style={btn("#16a34a")}>Editar</button>
                  <button onClick={() => onDelete(p.id)} style={btn("#dc2626")}>Eliminar</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
