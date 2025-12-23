"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const pctToBps = (pct:number)=> Math.round((Number(pct)||0)*100);

export default function SellerRowActions(   seller
}:   seller: { id:string; fullName:string; phone?:string|null; email?:string|null; commissionBps:number }
})    const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(seller.fullName);
  const [phone, setPhone] = useState(seller.phone ?? "");
  const [email, setEmail] = useState(seller.email ?? "");
  const [commissionPct, setCommissionPct] = useState(String((seller.commissionBps||0)/100));
  const [busy, setBusy] = useState(false);

  async function save()      if (busy) return;
    setBusy(true);
    try        const res = await fetch(`/api/sellers/${seller.id}`,          method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(           name, phone, email,
          commissionBps: pctToBps(Number(commissionPct))
        })
      });
      if (!res.ok)          let m = "No se pudo guardar";
        try { const j=await res.json(); if (j?.error) m=j.error; } catch  
        alert(m);
        return;
      }
      setEditing(false);
      router.refresh();
    } finally { setBusy(false); }
  }

  async function del()      if (busy) return;
    if (!confirm("¿Eliminar este vendedor? Esta accion no se puede deshacer.")) return;
    setBusy(true);
    try        const res = await fetch(`/api/sellers/${seller.id}`, { method: "DELETE" });
      if (!res.ok)          let m = "No se pudo eliminar";
        try { const j=await res.json(); if (j?.error) m=j.error; } catch  
        alert(m);
        return;
      }
      router.refresh();
    } finally { setBusy(false); }
  }

  if (!editing)      return (
  <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
        <button onClick={()=>setEditing(true)} className="btn btn-success">Editar</button>
        <button onClick={del} className="btn btn-danger" disabled={busy}>
          {busy ? "Eliminando..." : "Eliminar"}
        </button>
      </div>
    );
  }

  return (
    <div className="card" style={{padding:10}}>
      <div style={{display:"grid", gap:8}}>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Nombre" className="input" />
        <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Telefono" inputMode="tel" className="input" />
        <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" type="email" className="input" />
        <input value={commissionPct} onChange={e=>setCommissionPct(e.target.value)} placeholder="% Comision" type="number" step="0.01" className="input" />
        <div style={{display:"flex", gap:8, flexWrap:"wrap"}}>
          <button onClick={save} disabled={busy} className="btn btn-primary">
            {busy ? "Guardando..." : "Guardar"}
          </button>
          <button onClick={()=>setEditing(false)} className="btn btn-secondary">Cancelar</button>
        </div>
      </div>
    </div>
  );
}