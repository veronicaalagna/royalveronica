"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Product = {
  id: string;
  name: string;
  sku: string;
  salePrice: number;
  costNoVat: number;
  supplier: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
};

const money = (n: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));

export default function ProductsPage() {
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<Product[]>([]);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ===== cargar productos =====
  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const r = await fetch("/api/products", { cache: "no-store" });
      if (!r.ok) throw new Error(`API /api/products devolvió ${r.status}`);
      const j = await r.json();
      if (!Array.isArray(j)) throw new Error("Respuesta inesperada de productos");
      setRows(j as Product[]);
    } catch (e: any) {
      setErr(e?.message || "No se pudieron cargar los productos");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  // ===== importar CSV =====
  async function handlePickFile() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/products/import", {
        method: "POST",
        body: fd,
      });
      if (!r.ok) {
        let msg = `La importación falló (${r.status})`;
        try {
          const j = await r.json();
          if (j?.error) msg = j.error;
        } catch {}
        throw new Error(msg);
      }
      const j = await r.json().catch(() => ({}));
      // mensajes útiles si la API devuelve algo tipo {insertados, procesados, errores}
      const okCount = j?.insertados ?? j?.inserted ?? j?.ok ?? null;
      const processed = j?.procesados ?? j?.processed ?? null;
      setImportMsg(
        `Importación completa${processed ? `: ${processed} procesados` : ""}${
          okCount !== null ? `, ${okCount} insertados` : ""
        }`
      );
      await load();
    } catch (e: any) {
      setImportMsg(e?.message || "No se pudo importar el archivo");
    } finally {
      setImporting(false);
      // limpiar input para permitir volver a subir el mismo archivo si hace falta
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  // ===== estilos =====
  const page: React.CSSProperties = { padding: 12, maxWidth: 520, margin: "0 auto" };
  const header: React.CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  };
  const rightBtns: React.CSSProperties = { display: "flex", gap: 8, alignItems: "center" };
  const btnPrimary: React.CSSProperties = {
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 14,
    fontWeight: 700,
    textDecoration: "none",
  };
  const btnGhost: React.CSSProperties = {
    background: "#334155",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
  };
  const card: React.CSSProperties = {
    background: "#0f172a",
    color: "#f1f5f9",
    border: "1px solid #1f2937",
    borderRadius: 12,
    padding: 12,
    display: "grid",
    gap: 6,
  };
  const row: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 14 };
  const label: React.CSSProperties = { opacity: 0.7 };

  return (
    <main style={page}>
      <div style={header}>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a" }}>Productos</h1>
        <div style={rightBtns}>
          <button onClick={handlePickFile} style={btnGhost} disabled={importing}>
            {importing ? "Importando..." : "Elegir archivo"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <Link href="/admin/products/new" style={btnPrimary}>
            + Nuevo
          </Link>
        </div>
      </div>

      {importMsg && (
        <div style={{ ...card, background: "#1f2937", color: "#e2e8f0" }}>{importMsg}</div>
      )}
      {loading && <div>Cargando...</div>}
      {err && (
        <div style={{ ...card, background: "#1f2937", color: "#fecaca" }}>
          <strong>Error:</strong> {err}
        </div>
      )}

      <div style={{ display: "grid", gap: 10 }}>
        {rows.map((p) => (
          <div key={p.id} style={card}>
            <div style={row}>
              <div>
                <div style={label}>Nombre</div>
                <div style={{ fontWeight: 700 }}>{p.name}</div>
              </div>
              <div>
                <div style={label}>SKU</div>
                <div>{p.sku}</div>
              </div>
            </div>
            <div style={row}>
              <div>
                <div style={label}>Precio venta</div>
                <div>{money(p.salePrice)}</div>
              </div>
              <div>
                <div style={label}>Costo (sin IVA)</div>
                <div>{money(p.costNoVat)}</div>
              </div>
            </div>
            <div style={row}>
              <div>
                <div style={label}>Proveedor</div>
                <div>{p.supplier?.name ?? "—"}</div>
              </div>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "end" }}>
                <Link
                  href={`/admin/products/${p.id}`}
                  style={{
                    background: "#10b981",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    padding: "8px 12px",
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  Editar
                </Link>
                <Link
                  href={`/admin/products/${p.id}/delete`}
                  style={{
                    background: "#dc2626",
                    color: "#fff",
                    border: "none",
                    borderRadius: 10,
                    padding: "8px 12px",
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  Eliminar
                </Link>
              </div>
            </div>
          </div>
        ))}
        {!loading && !err && rows.length === 0 && (
          <div style={{ ...card, color: "#e2e8f0" }}>No hay productos.</div>
        )}
      </div>
    </main>
  );
}
