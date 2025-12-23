"use client";
import { useState, useEffect } from "react";
import { safeJson } from "@/lib/http";
import Link from "next/link";

type Supplier = { id:string; name:string };

export default function NewProductPage() {
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [costNoVat, setCost] = useState("");
  const [salePrice, setPrice] = useState("");
  const [supplierId, setSupplierId] = useState<string>("");

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/suppliers");
      const data = (await safeJson(res)) as any[];
      setSuppliers(data?.map(d => ({ id:d.id, name:d.name })) ?? []);
    })();
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name, sku,
        costNoVat: Number(costNoVat || 0),
        salePrice: Number(salePrice || 0),
        supplierId: supplierId || null
      })
    });
    if (res.ok) {
      alert("Producto creado");
      location.href = "/admin/products";
    } else {
      const j = await safeJson(res);
      alert((j as any)?.error || "Error");
    }
  };

  return (
    <main style={{padding:12, maxWidth: 600, margin:"0 auto"}}>
      
      <div style={{display:"flex", justifyContent:"space-between", alignItems:"center"}}>
        <h1 style={{fontSize:20, fontWeight:700, margin:0, color:"#e5e7eb"}}>Nuevo producto</h1>
        <Link href="/admin/products" className="btn btn-secondary">← Volver</Link>
      </div>

      <form onSubmit={onSubmit} style={{marginTop:12, display:"grid", gridTemplateColumns:"1fr", gap:8}}>
        <input placeholder="Nombre" value={name} onChange={e=>setName(e.target.value)} required />
        <input placeholder="SKU" value={sku} onChange={e=>setSku(e.target.value)} required />
        <input type="number" placeholder="Costo sin IVA" value={costNoVat} onChange={e=>setCost(e.target.value)} />
        <input type="number" placeholder="Precio de venta" value={salePrice} onChange={e=>setPrice(e.target.value)} />
        <select value={supplierId} onChange={e=>setSupplierId(e.target.value)} >
          <option value="">(Sin proveedor)</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="btn btn-primary" type="submit">Crear</button>
      </form>
    </main>
  );
}