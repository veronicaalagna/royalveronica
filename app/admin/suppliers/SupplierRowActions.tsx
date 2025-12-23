"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SupplierRowActions({ supplier }:   supplier: { id:string; name:string; cuit?:string|null; phone?:string|null; address?:string|null; zip?:string|null; email?:string|null; bankName?:string|null; bankAccount?:string|null; }
})   const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(supplier.name ?? "");
  const [cuit, setCuit] = useState(supplier.cuit ?? "");
  const [phone, setPhone] = useState(supplier.phone ?? "");
  const [email, setEmail] = useState(supplier.email ?? "");
  const [address, setAddress] = useState(supplier.address ?? "");
  const [zip, setZip] = useState(supplier.zip ?? "");
  const [bankName, setBankName] = useState(supplier.bankName ?? "");
  const [bankAccount, setBankAccount] = useState(supplier.bankAccount ?? "");

  async function save()     if (busy) return;
    setBusy(true);
    try       const res = await fetch(`/api/suppliers/${supplier.id}`,          method:"PATCH",
        headers:{ "Content-Type":"application/json" },
        body: JSON.stringify({ name, cuit, phone, address, zip, email, bankName, bankAccount }),
      });
      if (!res.ok)         let m = "No se pudo guardar";
        try{ const j=await res.json(); if (j?.error) m=j.error; }catch 
        alert(m); return;
      }
      setEditing(false); router.refresh();
    } finally { setBusy(false); }
  }

  async function del()     if (busy) return;
    if (!confirm("¿Eliminar este proveedor?")) return;
    setBusy(true);
    try       const res = await fetch(`/api/suppliers/${supplier.id}`, { method:"DELETE" });
      if (!res.ok)         let m = "No se pudo eliminar";
        try{ const j=await res.json(); if (j?.error) m=j.error; }catch 
        alert(m); return;
      }
      router.refresh();
    } finally { setBusy(false); }
  }

  if (!editing)      return (
  <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
        <button onClick={()=>setEditing(true)} className="btn btn-success">Editar</button>
        <button onClick={del} disabled={busy} className="btn btn-danger">{busy? "Eliminando..." : "Eliminar"}</button>
      </div>
    );
  }

  return (
    <div className="card" style={{padding:10}}>
      <div style={{display:"grid", gap:8}}>
        <input className="input" placeholder="Nombre" value={name} onChange={e=>setName(e.target.value)} />
        <input className="input" placeholder="CUIT" value={cuit} onChange={e=>setCuit(e.target.value)} />
        <input className="input" placeholder="Telefono" value={phone} onChange={e=>setPhone(e.target.value)} />
        <input className="input" placeholder="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input className="input" placeholder="Direccion" value={address} onChange={e=>setAddress(e.target.value)} />
        <input className="input" placeholder="CP" value={zip} onChange={e=>setZip(e.target.value)} />
        <input className="input" placeholder="Banco" value={bankName} onChange={e=>setBankName(e.target.value)} />
        <input className="input" placeholder="Cuenta" value={bankAccount} onChange={e=>setBankAccount(e.target.value)} />
        <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
          <button onClick={save} disabled={busy} className="btn btn-primary">{busy? "Guardando..." : "Guardar"}</button>
          <button onClick={()=>setEditing(false)} className="btn btn-secondary">Cancelar</button>
        </div>
      </div>
    </div>
  );
}