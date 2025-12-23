"use client";

import React, { useEffect, useMemo, useState } from "react";

type VisitOutcome = "BOUGHT" | "NO_BUY";

type Visit = {
  id: string;
  clientId: string;
  seller?: { fullName: string } | null;
  visitedAt: string;
  outcome: VisitOutcome;
  purchaseDetail?: string | null;
  notes?: string | null;
  nextVisitAt?: string | null;
};

const API = {
  list: (clientId: string) => `/api/client-visits?clientId=${clientId}`,
  create: `/api/client-visits`,
  update: (id: string) => `/api/client-visits/${id}`,
  delete: (id: string) => `/api/client-visits/${id}`,
};

const fmtDateTimeLocal = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(Math.round(n || 0));

/** Genera un archivo ICS (evento de calendario) y lo descarga */
function downloadICS({ title, description, dtStart, dtEnd }: { title: string; description?: string; dtStart: Date; dtEnd?: Date }) {
  const uid = crypto.randomUUID();
  const dt = (d: Date) => {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const da = String(d.getUTCDate()).padStart(2, "0");
    const h = String(d.getUTCHours()).padStart(2, "0");
    const mi = String(d.getUTCMinutes()).padStart(2, "0");
    const s = String(d.getUTCSeconds()).padStart(2, "0");
    return `${y}${m}${da}T${h}${mi}${s}Z`;
  };
  const end = dtEnd ?? new Date(dtStart.getTime() + 60 * 60 * 1000);

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Royal Mobile//ClientVisit//ES",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dt(new Date())}`,
    `DTSTART:${dt(dtStart)}`,
    `DTEND:${dt(end)}`,
    `SUMMARY:${title.replace(/\n/g, " ")}`,
    `DESCRIPTION:${(description || "").replace(/\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `visita-${uid}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ClientVisits({ clientId, clientName }: { clientId: string; clientName?: string }) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState<{
    id?: string | null;
    visitedAt: string;
    outcome: VisitOutcome;
    purchaseDetail: string;
    notes: string;
    nextVisitAt: string;
  }>({
    visitedAt: fmtDateTimeLocal(new Date().toISOString()),
    outcome: "BOUGHT",
    purchaseDetail: "",
    notes: "",
    nextVisitAt: "",
  });

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch(API.list(clientId), { cache: "no-store" });
      const j = await r.json();
      setVisits(j.items || []);
    } catch (e: any) {
      setErr(e?.message || "No se pudieron cargar las visitas");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const resetForm = () =>
    setForm({
      id: null,
      visitedAt: fmtDateTimeLocal(new Date().toISOString()),
      outcome: "BOUGHT",
      purchaseDetail: "",
      notes: "",
      nextVisitAt: "",
    });

  const save = async () => {
    try {
      const body: any = {
        clientId,
        visitedAt: form.visitedAt ? new Date(form.visitedAt).toISOString() : undefined,
        outcome: form.outcome,
        purchaseDetail: form.outcome === "BOUGHT" ? form.purchaseDetail : undefined,
        notes: form.outcome === "NO_BUY" ? form.notes : undefined,
        nextVisitAt: form.nextVisitAt ? new Date(form.nextVisitAt).toISOString() : null,
      };

      const url = form.id ? API.update(form.id) : API.create;
      const method = form.id ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const txt = await r.text().catch(() => "");
        throw new Error(txt || `HTTP ${r.status}`);
      }
      await load();
      resetForm();
      alert("Visita guardada.");
    } catch (e: any) {
      alert(e?.message || "No se pudo guardar");
    }
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar visita?")) return;
    try {
      const r = await fetch(API.delete(id), { method: "DELETE" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await load();
    } catch (e: any) {
      alert(e?.message || "No se pudo eliminar");
    }
  };

  const page: React.CSSProperties = { display: "grid", gap: 10 };
  const card: React.CSSProperties = { background: "#0f172a", border: "1px solid #334155", borderRadius: 12, padding: 12, display: "grid", gap: 8 };
  const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 };
  const input: React.CSSProperties = { height: 36, borderRadius: 8, padding: "0 8px", border: "1px solid #334155", background: "#111827", color: "#f1f5f9", fontSize: 14 };

  return (
    <section style={page}>
      <div style={{ ...card, gap: 10 }}>
        <div style={{ fontWeight: 800 }}>Registrar visita</div>

        <label style={{ display: "grid", gap: 6 }}>
          Fecha y hora de visita
          <input
            style={input}
            type="datetime-local"
            value={form.visitedAt}
            onChange={(e) => setForm((s) => ({ ...s, visitedAt: e.target.value }))}
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          Resultado
          <select
            style={input}
            value={form.outcome}
            onChange={(e) => setForm((s) => ({ ...s, outcome: e.target.value as VisitOutcome }))}
          >
            <option value="BOUGHT">Compró</option>
            <option value="NO_BUY">No compró</option>
          </select>
        </label>

        {form.outcome === "BOUGHT" ? (
          <label style={{ display: "grid", gap: 6 }}>
            Detalle de compra
            <textarea
              style={{ ...input, height: 80 }}
              placeholder="Equipo/modelo, accesorios, importe, etc."
              value={form.purchaseDetail}
              onChange={(e) => setForm((s) => ({ ...s, purchaseDetail: e.target.value }))}
            />
          </label>
        ) : (
          <label style={{ display: "grid", gap: 6 }}>
            Motivo de no compra / notas
            <textarea
              style={{ ...input, height: 80 }}
              placeholder="Precio, stock, competencia, etc."
              value={form.notes}
              onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
            />
          </label>
        )}

        <label style={{ display: "grid", gap: 6 }}>
          Próxima visita (opcional)
          <input
            style={input}
            type="datetime-local"
            value={form.nextVisitAt}
            onChange={(e) => setForm((s) => ({ ...s, nextVisitAt: e.target.value }))}
          />
        </label>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            style={{ background: "#22c55e", color: "#052e16", padding: "8px 10px", borderRadius: 8, border: 0, fontWeight: 700 }}
            onClick={save}
          >
            Guardar
          </button>
          <button
            style={{ background: "#0ea5e9", color: "#082f49", padding: "8px 10px", borderRadius: 8, border: 0, fontWeight: 700 }}
            onClick={() => {
              if (!form.nextVisitAt) {
                alert("Primero ingresá la fecha/hora de la próxima visita.");
                return;
              }
              const start = new Date(form.nextVisitAt);
              downloadICS({
                title: `Visita a ${clientName || "cliente"}`,
                description:
                  form.outcome === "BOUGHT"
                    ? `Detalle compra: ${form.purchaseDetail || "-"}`
                    : `Motivo no compra: ${form.notes || "-"}`,
                dtStart: start,
                dtEnd: new Date(start.getTime() + 45 * 60 * 1000),
              });
            }}
          >
            Recordatorio (ICS)
          </button>
          {form.id && (
            <button
              style={{ background: "#334155", color: "#e2e8f0", padding: "8px 10px", borderRadius: 8, border: 0 }}
              onClick={resetForm}
            >
              Nueva visita
            </button>
          )}
        </div>
      </div>

      {/* Listado */}
      <div style={{ ...card, gap: 10 }}>
        <div style={{ fontWeight: 800 }}>Visitas anteriores</div>
        {loading && <div>Cargando…</div>}
        {err && <div style={{ color: "#fecaca" }}>{err}</div>}
        {!loading && visits.length === 0 && <div style={{ color: "#94a3b8" }}>Aún no hay visitas.</div>}

        <div style={{ display: "grid", gap: 8 }}>
          {visits.map((v) => (
            <div
              key={v.id}
              style={{
                border: "1px solid #1f2937",
                background: "#0b1220",
                borderRadius: 8,
                padding: 10,
                display: "grid",
                gap: 6,
              }}
            >
              <div style={row}>
                <div>
                  <div style={{ fontSize: 12, opacity: 0.8 }}>
                    {new Date(v.visitedAt).toLocaleString()}
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    {v.outcome === "BOUGHT" ? "Compró" : "No compró"}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    style={{ background: "#1f2937", color: "#e5e7eb", border: "1px solid #334155", borderRadius: 8, padding: "6px 8px" }}
                    onClick={() =>
                      setForm({
                        id: v.id,
                        visitedAt: fmtDateTimeLocal(v.visitedAt),
                        outcome: v.outcome,
                        purchaseDetail: v.purchaseDetail || "",
                        notes: v.notes || "",
                        nextVisitAt: fmtDateTimeLocal(v.nextVisitAt || "") || "",
                      })
                    }
                  >
                    Editar
                  </button>
                  <button
                    style={{ background: "#dc2626", color: "#fff", border: 0, borderRadius: 8, padding: "6px 8px" }}
                    onClick={() => remove(v.id)}
                  >
                    Eliminar
                  </button>
                </div>
              </div>

              {v.outcome === "BOUGHT" ? (
                <div style={{ fontSize: 13 }}>
                  <strong>Detalle compra:</strong> {v.purchaseDetail || "—"}
                </div>
              ) : (
                <div style={{ fontSize: 13 }}>
                  <strong>Motivo:</strong> {v.notes || "—"}
                </div>
              )}

              <div style={{ fontSize: 12, opacity: 0.85 }}>
                Próxima visita:{" "}
                <strong>{v.nextVisitAt ? new Date(v.nextVisitAt).toLocaleString() : "—"}</strong>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
