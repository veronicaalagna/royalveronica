"use client";

import Link from "next/link";

export default function AdminHome() {
  const page: React.CSSProperties = {
    padding: 12,
    maxWidth: 560,
    margin: "0 auto",
    minHeight: "100vh",
    color: "#e5e7eb",
    background: "#0b1120",
  };
  const grid: React.CSSProperties = {
    display: "grid",
    gap: 10,
    gridTemplateColumns: "1fr 1fr",
  };
  const card: React.CSSProperties = {
    display: "grid",
    placeItems: "center",
    textAlign: "center",
    padding: 16,
    borderRadius: 12,
    background: "#0f172a",
    border: "1px solid #1f2937",
    color: "#e5e7eb",
    textDecoration: "none",
    fontWeight: 700,
    minHeight: 84,
  };
  const title: React.CSSProperties = { fontSize: 18, fontWeight: 800, marginBottom: 12 };

  return (
    <main style={page}>
      <h1 style={title}>Panel principal</h1>

      <div style={grid}>
        <Link href="/admin/orders" style={card}>Órdenes</Link>
        <Link href="/admin/clients" style={card}>Clientes</Link>
        <Link href="/admin/sellers" style={card}>Vendedores</Link>
        <Link href="/admin/alliances" style={card}>Alianzas</Link>
        <Link href="/admin/products" style={card}>Productos</Link>
        <Link href="/admin/suppliers" style={card}>Proveedores</Link>
        <Link href="/admin/reports" style={card}>Reportes</Link>
        <Link href="/admin/facturacion" style={card}>Facturar</Link>
        <Link href="/admin/financing" style={card}>Financiacion</Link>

        {/* 👇 NUEVO botón */}
        <Link href="/admin/banks" style={{ ...card, background: "#072b41" }}>
          Bancos
        </Link>
      </div>
    </main>
  );
}
