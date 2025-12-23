"use client";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";

export default function ProductEditForm({ initial }: { initial: any }) {
  const id = String(initial?.id || "");
  const [name, setName] = useState<string>(initial?.name ?? "");
  const [sku, setSku] = useState<string>(initial?.sku ?? "");
  const [costNoVat, setCostNoVat] = useState<string>(String(initial?.costNoVat ?? "0"));
  const [salePrice, setSalePrice] = useState<string>(String(initial?.salePrice ?? "0"));
  const [supplierId, setSupplierId] = useState<string>(String(initial?.supplierId ?? ""));
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Traigo proveedores para el selector (si falla, no rompe el form)
    fetch("/api/suppliers").then(r => r.json()).then(setSuppliers).catch(() => {});
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;

    const payload = {
      name: name.trim(),
      sku: sku.trim(),
      costNoVat: Number(costNoVat || 0),  // valores en pesos, sin dividir por 100
      salePrice: Number(salePrice || 0),  // valores en pesos, sin dividir por 100
      supplierId: supplierId || null,
    };

    try {
      setSaving(true);
      const res = await fetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        alert("No se pudo guardar el producto." + (msg ? `\n\n${msg}` : ""));
        return;
      }
      // Vuelvo al detalle del producto
      if (typeof window !== "undefined") location.href = `/admin/products/${id}`;
    } catch (err: any) {
      alert("Error al guardar: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card" style={{ display: "grid", gap: 12, padding: 12, maxWidth: 720 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(220px, 1fr))", gap: 10 }}>
        <label>Nombre
          <input className="input" value={name} onChange={e => setName(e.target.value)} required />
        </label>

        <label>SKU
          <input className="input" value={sku} onChange={e => setSku(e.target.value)} />
        </label>

        <label>Costo sin IVA
          <input className="input" type="number" min="0" step="1" value={costNoVat} onChange={e => setCostNoVat(e.target.value)} />
        </label>

        <label>Precio de venta
          <input className="input" type="number" min="0" step="1" value={salePrice} onChange={e => setSalePrice(e.target.value)} />
        </label>

        <label>Proveedor
          <select className="input" value={supplierId} onChange={e => setSupplierId(e.target.value)}>
            <option value="">(sin proveedor)</option>
            {suppliers.map((s: any) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      </div>

      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <Link href={`/admin/products/${id}`} className="btn btn-secondary">Cancelar</Link>
        <button className="btn btn-primary" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</button>
      </div>
    </form>
  );
}