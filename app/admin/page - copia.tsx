import Link from "next/link";
export const dynamic = "force-dynamic";

const cards = [
  { href: "/admin/orders",    title: "Ordenes de compra", desc: "Crea, lista y gestiona ordenes" },
  { href: "/admin/clients",   title: "Clientes",          desc: "Altas, edición y consulta de clientes" },
  { href: "/admin/sellers",   title: "Vendedores",        desc: "Altas, edición y comisiones" },
  { href: "/admin/alliances", title: "Alianzas",          desc: "Altas y edición de alianzas" },
  { href: "/admin/suppliers", title: "Proveedores",       desc: "Altas y edición de proveedores" },
  { href: "/admin/products",  title: "Productos",         desc: "Altas, edición y precios" },
  { href: "/admin/financing", title: "Financiación",      desc: "Planes y tasas (rates)" },

  // ✅ Nuevas secciones
  { href: "/admin/reports",   title: "Reportes",          desc: "Elegir fechas, totales y KPIs" },
  { href: "/admin/billing",   title: "Facturación",       desc: "Facturas a realizar por orden" },
];

export default function AdminHome() {
  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto" }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 6 }}>Panel principal</h1>
      <p style={{ margin: "4px 0 14px", opacity: 0.85 }}>Acceso rapido a todas las secciones</p>

      <div
        className="grid"
        style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}
      >
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card" style={{ textDecoration: "none" }}>
            <div style={{ padding: 14, display: "grid", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 16, color: "inherit" }}>{c.title}</span>
                <span style={{ fontSize: 13, opacity: 0.8, color: "inherit" }}>abrir →</span>
              </div>
              <div style={{ fontSize: 13, opacity: 0.9, color: "inherit" }}>{c.desc}</div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
