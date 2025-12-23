"use client";

import React, { useEffect, useState } from "react";

type Visit = {
  id: string;
  clientId: string;
  sellerId?: string | null;
  visitedAt: string; // ISO
  purchased: boolean;
  purchaseNotes?: string | null;
  noBuyReason?: string | null;
  nextVisitAt?: string | null; // ISO
  nextNotes?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

const fmtDateInput = (iso?: string | null) => {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const pad = (x: number) => String(x).padStart(2, "0");
    const y = d.getFullYear();
    const m = pad(d.getMonth() + 1);
    const da = pad(d.getDate());
    const hh = pad(d.getHours());
    const mm = pad(d.getMinutes());
    return `${y}-${m}-${da}T${hh}:${mm}`;
  } catch {
    return "";
  }
};

const parseLocalDT = (val: string) => {
  if (!val) return null;
  const d = new Date(val);
  return d.toISOString();
};

type Props = { clientId: string; clientName?: string };

export default function VisitsPanel({ clientId, clientName }: Props) {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [items, setItems] = useState<Visit[]>([]);

  // formulario alta/edición
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [visitedAt, setVisitedAt] = useState<string>("");
  const [purchased, setPurchased] = useState<boolean>(false);
  const [purchaseNotes, setPurchaseNotes] = useState<string>("");
  const [noBuyReason, setNoBuyReason] = useState<string>("");
  const [nextVisitAt, setNextVisitAt] = useState<string>("");
  const [nextNotes, setNextNotes] = useState<string>("");

  async function api<T = any>(input: RequestInfo, init?: RequestInit): Promise<T> {
    const res = await fetch(input, { cache: "no-store", ...init });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(txt || `HTTP ${res.status}`);
    }
    if (res.status === 204) return {} as any;
    const text = await res.text();
    try {
      return text ? JSON.parse(text) : ({} as any);
    } catch {
      return {} as any;
    }
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const data = await api<{ items?: Visit[]; data?: Visit[]; visits?: Visit[] }>(
        `/api/client-visits?clientId=${encodeURIComponent(clientId)}`
      );
      const arr = (data.items || data.data || data.visits || []) as Visit[];
      arr.sort((a, b) => (b.visitedAt || "").localeCompare(a.visitedAt || ""));
      setItems(arr);
    } catch (e: any) {
      setErr(e?.message || "No se pudieron cargar las visitas");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [clientId]);

  function openNew() {
    setEditingId(null);
    setVisitedAt(fmtDateInput(new Date().toISOString()));
    setPurchased(false);
    setPurchaseNotes("");
    setNoBuyReason("");
    setNextVisitAt("");
    setNextNotes("");
    setModalOpen(true);
  }

  function openEdit(v: Visit) {
    setEditingId(v.id);
    setVisitedAt(fmtDateInput(v.visitedAt));
    setPurchased(Boolean(v.purchased));
    setPurchaseNotes(v.purchaseNotes || "");
    setNoBuyReason(v.noBuyReason || "");
    setNextVisitAt(fmtDateInput(v.nextVisitAt || null));
    setNextNotes(v.nextNotes || "");
    setModalOpen(true);
  }

  async function save() {
    const body = {
      clientId,
      visitedAt: parseLocalDT(visitedAt),
      purchased,
      purchaseNotes: purchaseNotes || null,
      noBuyReason: purchased ? null : (noBuyReason || null),
      nextVisitAt: nextVisitAt ? parseLocalDT(nextVisitAt) : null,
      nextNotes: nextNotes || null,
    };
    try {
      if (editingId) {
        await api(`/api/client-visits/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await api(`/api/client-visits`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      await load();
    } catch (e: any) {
      alert(e?.message || "No se pudo guardar la visita");
    }
  }

  async function remove(id: string) {
    if (!confirm("¿Eliminar esta visita?")) return;
    try {
      await api(`/api/client-visits/${id}`, { method: "DELETE" });
      await load();
    } catch (e: any) {
      alert(e?.message || "No se pudo eliminar la visita");
    }
  }

  const card: React.CSSProperties = {
    background: "#0f172a",
    border: "1px solid #334155",
    borderRadius: 12,
    padding: 12,
  };
  const btn = (bg: string): React.CSSProperties => ({
    background: bg,
    border: 0,
    color: "#fff",
    borderRadius: 8,
    padding: "8px 10px",
    fontSize: 13,
    cursor: "pointer",
  });
  const input: React.CSSProperties = {
    height: 36,
    borderRadius: 8,
    padding: "0 8px",
    border: "1px solid #334155",
    background: "#111827",
    color: "#f1f5f9",
    fontSize: 14,
  };

  return (
    <div style={{ display: "grid", gap: 10 }}>
      {/* Botón alta */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 16 }}>
          Seguimiento de {clientName ?? "cliente"}
        </strong>
        <button style={btn("#22c55e")} onClick={openNew}>
          + Registrar visita
        </button>
      </div>

      {loading && <div style={{ color: "#94a3b8" }}>Cargando visitas…</div>}
      {err && (
        <div
          style={{
            background: "#1f2937",
            color: "#fecaca",
            border: "1px solid #7f1d1d",
            padding: 10,
            borderRadius: 8,
          }}
        >
          {err}
        </div>
      )}

      {items.length === 0 && !loading && !err && (
        <div style={{ color: "#94a3b8" }}>No hay visitas registradas.</div>
      )}

      {items.map((v) => {
        const visited = new Date(v.visitedAt);
        const next = v.nextVisitAt ? new Date(v.nextVisitAt) : null;
        const overdue = next && new Date(next) < new Date();

        return (
          <div key={v.id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ fontWeight: 700 }}>
                Visita: <span style={{ opacity: 0.85 }}>{visited.toLocaleString("es-AR")}</span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: v.purchased ? "#14532d" : "#3f1d05",
                  color: v.purchased ? "#bbf7d0" : "#fed7aa",
                }}
              >
                {v.purchased ? "Compró" : "No compró"}
              </div>
            </div>

            <div style={{ marginTop: 6, display: "grid", gap: 4, fontSize: 14 }}>
              {v.purchased && v.purchaseNotes && (
                <div>
                  <span style={{ opacity: 0.7 }}>Detalle compra:</span> {v.purchaseNotes}
                </div>
              )}
              {!v.purchased && v.noBuyReason && (
                <div>
                  <span style={{ opacity: 0.7 }}>Motivo:</span> {v.noBuyReason}
                </div>
              )}
              {next && (
                <div style={{ color: overdue ? "#f87171" : undefined }}>
                  <span style={{ opacity: 0.7 }}>Próxima visita:</span>{" "}
                  {next.toLocaleString("es-AR")} {v.nextNotes ? `· ${v.nextNotes}` : ""}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button style={btn("#0ea5e9")} onClick={() => openEdit(v)}>
                Editar
              </button>
              <button style={btn("#dc2626")} onClick={() => remove(v.id)}>
                Eliminar
              </button>
            </div>
          </div>
        );
      })}

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.5)",
            display: "grid",
            placeItems: "center",
            padding: 12,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: 12,
              padding: 12,
              width: "100%",
              maxWidth: 520,
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ fontWeight: 800 }}>
              {editingId ? "Editar visita" : "Nueva visita"}
            </div>

            <label style={{ display: "grid", gap: 6 }}>
              Fecha y hora de visita
              <input
                type="datetime-local"
                value={visitedAt}
                onChange={(e) => setVisitedAt(e.target.value)}
                style={input}
              />
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={purchased}
                onChange={(e) => setPurchased(e.target.checked)}
              />
              El cliente compró
            </label>

            {purchased ? (
              <label style={{ display: "grid", gap: 6 }}>
                Detalle de compra (opcional)
                <textarea
                  value={purchaseNotes}
                  onChange={(e) => setPurchaseNotes(e.target.value)}
                  style={{ ...input, height: 80 }}
                />
              </label>
            ) : (
              <label style={{ display: "grid", gap: 6 }}>
                Motivo por el que no compró (opcional)
                <textarea
                  value={noBuyReason}
                  onChange={(e) => setNoBuyReason(e.target.value)}
                  style={{ ...input, height: 80 }}
                />
              </label>
            )}

            <label style={{ display: "grid", gap: 6 }}>
              Próxima visita (opcional)
              <input
                type="datetime-local"
                value={nextVisitAt}
                onChange={(e) => setNextVisitAt(e.target.value)}
                style={input}
              />
            </label>

            <label style={{ display: "grid", gap: 6 }}>
              Notas próxima visita (opcional)
              <input
                type="text"
                value={nextNotes}
                onChange={(e) => setNextNotes(e.target.value)}
                style={input}
              />
            </label>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button style={btn("#334155")} onClick={() => setModalOpen(false)}>
                Cancelar
              </button>
              <button style={btn("#22c55e")} onClick={save}>
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
