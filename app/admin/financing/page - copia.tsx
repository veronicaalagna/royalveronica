"use client";

import React, { useEffect, useMemo, useState } from "react";

/**
 * UI móvil, CRUD completo:
 * - Lista planes por Modo / Cuotas
 * - Crear / Editar (POST con o sin id)
 * - Borrar
 * - Maneja ambos endpoints: /api/financing-rates y /api/financiang-rates (alias)
 *
 * El backend que diste soporta:
 *  - POST /api/financing-rates  -> crea (sin id) o actualiza (con id)
 *  - GET  /api/financing-rates?mode=...
 *  - DELETE /api/financing-rates/[id]
 */

type PM = "CASH" | "CARD" | "OWN_FIN" | "BANK_FIN";
type Plan = {
  id: string;
  name: string;
  mode: PM;
  installments: number;
  interestBps: number;
  minDownPctBps: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
};

const MODES: PM[] = ["CASH", "CARD", "OWN_FIN", "BANK_FIN"];

const pageStyle: React.CSSProperties = {
  padding: 10,
  maxWidth: 520,
  margin: "0 auto",
};

const card: React.CSSProperties = {
  background: "#0f172a", // slate-900
  color: "#f1f5f9",
  border: "1px solid #1f2937",
  borderRadius: 12,
  padding: 12,
  display: "grid",
  gap: 10,
};

const label: React.CSSProperties = { display: "grid", gap: 6, fontSize: 13 };
const ctrlBase: React.CSSProperties = {
  height: 38,
  borderRadius: 8,
  padding: "0 10px",
  border: "1px solid #334155",
  background: "#111827",
  color: "#f1f5f9",
  fontSize: 14,
};
const input = { ...ctrlBase } as React.CSSProperties;
const select = { ...ctrlBase } as React.CSSProperties;
const row = { display: "flex", justifyContent: "space-between", alignItems: "center" } as React.CSSProperties;
const btn = (bg: string, fg = "#fff"): React.CSSProperties => ({
  background: bg,
  color: fg,
  border: "none",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 14,
  lineHeight: 1,
});
const btnPrimary = btn("#2563eb");
const btnGhost = btn("#334155");
const btnDanger = btn("#dc2626");

function bpsToPct(bps: number) {
  return (Number(bps || 0) / 100).toFixed(2);
}
function pctToFloat(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export default function FinancingPlansPage() {
  const [apiBase, setApiBase] = useState<"/api/financing-rates" | "/api/financiang-rates">("/api/financing-rates");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [plans, setPlans] = useState<Plan[]>([]);

  // Form state
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<PM>("CASH");
  const [installments, setInstallments] = useState<number>(1);
  const [interestPct, setInterestPct] = useState<string>("0"); // en %
  const [minDownPct, setMinDownPct] = useState<string>("0"); // en %
  const [active, setActive] = useState<boolean>(true);

  // ========= Carga inicial (detecta endpoint bueno) =========
  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        let r = await fetch("/api/financing-rates", { cache: "no-store" });
        if (!r.ok) {
          // pruebo alias con typo
          const r2 = await fetch("/api/financiang-rates", { cache: "no-store" });
          if (!r2.ok) {
            const j = await r.json().catch(() => ({}));
            const j2 = await r2.json().catch(() => ({}));
            throw new Error(String(j?.error || j2?.error || "No se pudieron cargar los planes"));
          }
          setApiBase("/api/financiang-rates");
          r = r2;
        }
        const j = await r.json();
        setPlans(Array.isArray(j) ? j : []);
      } catch (e: any) {
        setError(e?.message || "Error cargando planes");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const grouped = useMemo(() => {
    const g: Record<string, Plan[]> = {};
    for (const m of MODES) g[m] = [];
    for (const p of plans) {
      (g[p.mode] ||= []).push(p);
    }
    for (const m of MODES) {
      g[m].sort((a, b) => a.installments - b.installments || a.name.localeCompare(b.name));
    }
    return g;
  }, [plans]);

  function resetForm() {
    setEditId(null);
    setName("");
    setMode("CASH");
    setInstallments(1);
    setInterestPct("0");
    setMinDownPct("0");
    setActive(true);
  }

  function onEdit(p: Plan) {
    setEditId(p.id);
    setName(p.name);
    setMode(p.mode);
    setInstallments(p.installments);
    setInterestPct(String(Number(p.interestBps || 0) / 100)); // a %
    setMinDownPct(String(Number(p.minDownPctBps || 0) / 100)); // a %
    setActive(Boolean(p.active));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function onDelete(p: Plan) {
    if (!confirm(`¿Borrar plan "${p.name}" (${p.mode} ${p.installments} cuotas)?`)) return;
    setError(null);
    setOkMsg(null);
    try {
      const r = await fetch(`${apiBase}/${p.id}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || "No se pudo borrar");
      }
      setPlans((arr) => arr.filter((x) => x.id !== p.id));
      setOkMsg("Plan borrado.");
      if (editId === p.id) resetForm();
    } catch (e: any) {
      setError(e?.message || "Error al borrar");
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setOkMsg(null);
    try {
      // Armamos payload aceptado por el backend (idempotente)
      const payload: any = {
        id: editId ?? undefined,
        name: name.trim(),
        mode,
        installments: Number(installments || 0),
        // El backend acepta interestPct / minDownPct y los convierte a BPS
        interestPct: pctToFloat(interestPct),
        minDownPct: pctToFloat(minDownPct),
        active,
      };

      const r = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        throw new Error(j?.error || "No se pudo guardar el plan");
      }

      // Actualizo lista local
      setPlans((arr) => {
        const copy = [...arr];
        const idx = copy.findIndex((x) => x.id === j.id);
        if (idx >= 0) copy[idx] = j;
        else copy.push(j);
        return copy;
      });
      setOkMsg(editId ? "Plan actualizado." : "Plan creado.");
      resetForm();
    } catch (e: any) {
      setError(e?.message || "Error guardando el plan");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main style={pageStyle}>
      <div style={{ ...row, marginBottom: 8 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "#f8fafc" }}>Planes de financiación</h1>
      </div>

      {(error || okMsg) && (
        <div
          style={{
            ...card,
            background: error ? "#3f1f22" : "#11291a",
            color: error ? "#fecaca" : "#bbf7d0",
          }}
        >
          {error ? <>⚠️ {error}</> : <>✅ {okMsg}</>}
        </div>
      )}

      {/* Formulario */}
      <form onSubmit={onSubmit} style={{ ...card, marginBottom: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>
          {editId ? "Editar plan" : "Nuevo plan"}
        </div>

        <label style={label}>
          Nombre
          <input
            style={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: 12 cuotas banco X"
            required
          />
        </label>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label style={label}>
            Modo
            <select style={select} value={mode} onChange={(e) => setMode(e.target.value as PM)}>
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m === "CASH" ? "Efectivo" : m === "CARD" ? "Tarjeta" : m === "OWN_FIN" ? "Fin. propia" : "Fin. empresa"}
                </option>
              ))}
            </select>
          </label>

          <label style={label}>
            Cuotas
            <input
              style={input}
              type="number"
              min={1}
              step={1}
              value={installments}
              onChange={(e) => setInstallments(Number(e.target.value || 0))}
              required
            />
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <label style={label}>
            Interés (%)
            <input
              style={input}
              type="number"
              step="0.01"
              value={interestPct}
              onChange={(e) => setInterestPct(e.target.value)}
              placeholder="Ej: 12.5"
            />
          </label>

          <label style={label}>
            Anticipo mín. (%)
            <input
              style={input}
              type="number"
              step="0.01"
              value={minDownPct}
              onChange={(e) => setMinDownPct(e.target.value)}
              placeholder="Ej: 10"
            />
          </label>
        </div>

        <label style={{ ...label, alignItems: "center", gridTemplateColumns: "auto 1fr" }}>
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            style={{ width: 18, height: 18 }}
          />
          Activo
        </label>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              style={btnGhost}
              disabled={saving}
              title="Cancelar edición"
            >
              Cancelar
            </button>
          )}
          <button style={btnPrimary} disabled={saving}>
            {saving ? "Guardando..." : editId ? "Guardar cambios" : "Crear plan"}
          </button>
        </div>
      </form>

      {/* Listas por modo */}
      <section style={{ display: "grid", gap: 10 }}>
        {MODES.map((m) => {
          const arr = grouped[m] || [];
          return (
            <div key={m} style={card}>
              <div style={{ fontWeight: 700, fontSize: 14, opacity: 0.9 }}>
                {m === "CASH" ? "Efectivo" : m === "CARD" ? "Tarjeta" : m === "OWN_FIN" ? "Financiación propia" : "Financiación empresa"}
              </div>

              {arr.length === 0 ? (
                <div style={{ opacity: 0.7, fontSize: 13 }}>Sin planes</div>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {arr.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        border: "1px solid #334155",
                        borderRadius: 8,
                        padding: 10,
                        display: "grid",
                        gap: 6,
                        background: "#0b1220",
                      }}
                    >
                      <div style={{ ...row }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{p.name}</div>
                        <div style={{ fontSize: 12, opacity: 0.8 }}>{p.active ? "Activo" : "Inactivo"}</div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13 }}>
                        <div>Cuotas: <b>{p.installments}</b></div>
                        <div>Interés: <b>{bpsToPct(p.interestBps)}%</b></div>
                        <div>Anticipo mín.: <b>{bpsToPct(p.minDownPctBps)}%</b></div>
                      </div>
                      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                        <button style={btnGhost} onClick={() => onEdit(p)}>Editar</button>
                        <button style={btnDanger} onClick={() => onDelete(p)}>Eliminar</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {loading && <div style={{ marginTop: 10, opacity: 0.8 }}>Cargando...</div>}
    </main>
  );
}
