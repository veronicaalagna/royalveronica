"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ProductForm({ initial, suppliers }:{ initial:any, suppliers:any[] })    const r = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [sku, setSku] = useState(initial?.sku ?? "");
  const [costNoVat, setCost] = useState(String(initial?.costNoVat ?? "0"));
  const [salePrice, setPrice] = useState(String(initial?.salePrice ?? "0"));
  const [supplierId, setSupplierId] = useState(initial?.supplierId ?? "");

  async function save(e:React.FormEvent)     e.preventDefault();
    const body:any = { name, sku, costNoVat: Number(costNoVat||0), salePrice: Number(salePrice||0), supplierId: supplierId || null };
    const res = await fetch(`/api/products/${initial.id}`, { method:"PATCH", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(body) });
    if (!res.ok) { const j = await res.json().catch(()=> ( )); alert(j?.error || "Error"); return; }
    r.push("/admin/products");
  }
  async function delIt()     if (!confirm("¿Eliminar producto?")) return;
    const res = await fetch(`/api/products/${initial.id}`, { method:"DELETE" });
    if (!res.ok) { const j = await res.json().catch(()=> ( )); alert(j?.error || "Error"); return; }
    r.push("/admin/products");
  }

  return (
  <form onSubmit={save} className="card" style={{padding:12, marginTop:12, display:"grid", gap:8}}>
      <div className="field"><span className="label">Nombre*</span>
        <input className="input" value={name} onChange={e=>setName(e.target.value)} required/>
      </div>
      <div className="field"><span className="label">SKU*</span>
        <input className="input" value={sku} onChange={e=>setSku(e.target.value)} required/>
      </div>
      <div className="form-grid">
        <div className="field"><span className="label">Costo s/IVA</span>
          <input className="input" type="number" inputMode="numeric" value={costNoVat} onChange={e=>setCost(e.target.value)}/>
        </div>
        <div className="field"><span className="label">Precio venta</span>
          <input className="input" type="number" inputMode="numeric" value={salePrice} onChange={e=>setPrice(e.target.value)}/>
        </div>
      </div>
      <div className="field"><span className="label">Proveedor</span>
        <select className="input" value={supplierId} onChange={e=>setSupplierId(e.target.value)}>
          <option value=""></option>
          {suppliers.map(s=> <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
        <button className="btn btn-primary" type="submit">Guardar</button>
        <button className="btn btn-danger" type="button" onClick={delIt}>Eliminar</button>
      </div>
    </form>
  );
}