"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

type ApiProduct = {
  id: string;
  name: string;
  salePrice: number;
};

type ApiItem = {
  id: string;
  qty: number;
  unitPrice: number;
  product?: ApiProduct | null;
};

type ApiClient = {
  id: string;
  fullName: string;
};

type ApiOrder = {
  id: string;
  code: string;
  discount: number | null;
  createdAt: string; // ISO
  client?: ApiClient | null;
  items?: ApiItem[] | null;
};

function toYYYYMMDD(d: Date) {
  return d.toISOString().slice(0, 10);
}
function monthStartEnd(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const start = new Date(Date.UTC(y, m, 1));
  const end = new Date(Date.UTC(y, m + 1, 0));
  return { start: toYYYYMMDD(start), end: toYYYYMMDD(end) };
}

export default function OrdersClient() {
  const router = useRouter();
  const sp = useSearchParams();

  const { start: defFrom, end: defTo } = useMemo(() => monthStartEnd(), []);
  const [from, setFrom] = useState<string>(sp.get("from") ?? defFrom);
  const [to, setTo] = useState<string>(sp.get("to") ?? defTo);

  const [orders, setOrders] = useState<ApiOrder[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    router.replace(`/admin/orders?${p.toString()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to]);

  useEffect(() => {
    let abort = false;
    async function load() {
      try {
        setLoading(true);
        setErr(null);
        const params = new URLSearchParams();
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const res = await fetch(`/api/orders?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`API /api/orders devolvió ${res.status}`);
        const data = (await res.json()) as ApiOrder[];
        if (!Array.isArray(data)) throw new Error("Respuesta inválida de /api/orders");
        if (!abort) setOrders(data);
      } catch (e: any) {
        if (!abort) setErr(e?.message ?? "Error al cargar órdenes");
      } finally {
        if (!abort) setLoading(false);
      }
    }
    load();
    return () => {
      abort = true;
    };
  }, [from, to]);

  const humanDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "2-digit", year: "numeric" });

  const calcBruto = (o: ApiOrder) =>
    (o.items ?? []).reduce((acc, it) => acc + (it.qty || 0) * (it.unitPrice || 0), 0);
  const calcNeto = (o: ApiOrder) => {
    const bruto = calcBruto(o);
    const desc = o.discount ?? 0;
    return bruto - desc;
  };
  const moneyARS = (n: number) =>
    n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });

  // ==== estilos (fondo NO blanco)
  const wrap: React.CSSProperties = { margin: "0 auto", maxWidth: 680, padding: 12 };
  const headerRow: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 };
  const bigButton: React.CSSProperties = {
    background: "#4f46e5",
    color: "#fff",
    padding: "10px 14px",
    borderRadius: 12,
    fontWeight: 700,
    fontSize: 14,
    textDecoration: "none",
    boxShadow: "0 1px 2px rgba(0,0,0,.15)",
  };
  const filterGrid: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 };
  const labelSm: React.CSSProperties = { fontSize: 11, color: "#64748b", fontWeight: 600 };
  const input: React.CSSProperties = { width: "100%", border: "1px solid #cbd5e1", borderRadius: 8, padding: "6px 8px", fontSize: 14 };

  // fondo gris claro y borde más notorio
  const whiteCard: React.CSSProperties = {
    border: "1px solid #cbd5e1",
    borderRadius: 14,
    background: "#f8fafc",
    padding: 12,
    boxShadow: "0 1px 2px rgba(0,0,0,.06)",
  };

  const twoCols: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: "4px 12px",
    fontSize: 13,
    alignItems: "center",
  };
  const k: React.CSSProperties = { color: "#64748b" };
  const v: React.CSSProperties = { color: "#0f172a", fontWeight: 600 };
  const vStrong: React.CSSProperties = { color: "#0f172a", fontWeight: 700 };
  const actionsRow: React.CSSProperties = { marginTop: 10, display: "flex", gap: 8, alignItems: "center" };
  const btnSm: React.CSSProperties = {
    padding: "6px 10px",
    borderRadius: 10,
    fontSize: 12,
    fontWeight: 700,
    color: "#fff",
    textDecoration: "none",
    display: "inline-flex",
    alignItems: "center",
  };
  const btnEdit: React.CSSProperties = { ...btnSm, background: "#16a34a" };
  const btnDel: React.CSSProperties = { ...btnSm, background: "#dc2626" };
  const helper: React.CSSProperties = { fontSize: 11, color: "#64748b", marginBottom: 8 };

  return (
    <div style={wrap}>
      <div style={headerRow}>
        <h1 style={{ fontSize: 18, fontWeight: 700, color: "#0f172a" }}>Órdenes</h1>
        <Link href="/admin/orders/new" className="btn btn-primary" style={bigButton}>
          + Nueva orden
        </Link>
      </div>

      <div style={filterGrid}>
        <div>
          <div style={labelSm}>Desde</div>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={input} />
        </div>
        <div>
          <div style={labelSm}>Hasta</div>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={input} />
        </div>
        <button
          onClick={() => {
            const { start, end } = monthStartEnd();
            setFrom(start);
            setTo(end);
          }}
          className="btn"
          style={{
            gridColumn: "1 / -1",
            border: "1px solid #cbd5e1",
            borderRadius: 8,
            background: "#fff",
            padding: "8px 10px",
            fontSize: 13,
            fontWeight: 600,
            color: "#334155",
          }}
        >
          Mes actual
        </button>
      </div>

      {loading && <div style={helper}>Cargando órdenes…</div>}
      {err && (
        <div style={{ ...whiteCard, background: "#fff1f2", borderColor: "#fecdd3", color: "#9f1239" }}>
          No se pudieron cargar las órdenes. {err}
        </div>
      )}

      {!loading && !err && (
        <div style={{ display: "grid", gap: 8 }}>
          {(orders ?? []).length === 0 && <div style={whiteCard}>No hay órdenes en el rango seleccionado.</div>}

          {(orders ?? []).map((o) => {
            const bruto = calcBruto(o);
            const neto = calcNeto(o);
            return (
              <div key={o.id} style={whiteCard}>
                <div style={{ ...labelSm, marginBottom: 6 }}>{humanDate(o.createdAt)}</div>

                <div style={twoCols}>
                  <div style={k}>Nro. de orden</div>
                  <div style={v}>{o.code}</div>

                  <div style={k}>Cliente</div>
                  <div style={v}>{o.client?.fullName ?? "—"}</div>

                  <div style={k}>Bruto</div>
                  <div style={vStrong}>
                    {bruto.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })}
                  </div>

                  <div style={k}>Descuento</div>
                  <div style={v}>
                    {(o.discount ?? 0).toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })}
                  </div>

                  <div style={k}>Neto</div>
                  <div style={vStrong}>
                    {neto.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 })}
                  </div>
                </div>

                <div style={actionsRow}>
                  <Link href={`/admin/orders/${o.id}/edit`} className="btn btn-success btn-sm" style={btnEdit}>
                    Editar
                  </Link>
                  <Link href={`/admin/orders/${o.id}`} className="btn btn-error btn-sm" style={btnDel}>
                    Eliminar
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
