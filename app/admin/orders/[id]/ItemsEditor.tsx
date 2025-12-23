"use client";
import { useEffect, useMemo, useState } from "react";

type Product = { id:string; name:string; sku?:string|null; salePrice?:number|null };
type Item = { productId: string; qty: number; unitPrice: number };

export default function ItemsEditor({ orderId, initialItems }:{ orderId:string; initialItems: Item[] })    const [products, setProducts] = useState<Product[]>([]);
  const [items, setItems] = useState<Item[]>(initialItems || []);
  const [saving, setSaving] = useState(false);

  useEffect(() =>      fetch("/api/products", { cache:"no-store" })
      .then(r=>r.json())
      .then((arr:any[]) =>          const mapped = Array.isArray(arr) ? arr.map(p => (           id: String(p.id),
          name: String(p.name || p.title || p.sku || p.id),
          sku: p.sku ?? null,
          salePrice: Number(p.salePrice ?? 0)
        })) : [];
        setProducts(mapped);
      })
      .catch(()=>setProducts([]));
  }, []);

  function addRow()      setItems(it => [...it, { productId:"", qty:1, unitPrice:0 }]);
  }
  function removeRow(idx:number)      setItems(it => it.filter((_,i)=>i!==idx));
  }
  function setRow(idx:number, patch: Partial<Item>)      setItems(it =>        const c = it.slice();
      c[idx] = { ...c[idx], ...patch };
      // autocompletar precio cuando cambia producto
      if (Object.prototype.hasOwnProperty.call(patch, "productId"))          const p = products.find(pp=>pp.id === (patch.productId||""));
        if (p) c[idx].unitPrice = Math.round(Number(p.salePrice||0));
      }
      return c;
    });
  }

  const subtotal = useMemo(()=> items.reduce((a,it)=>a + Number(it.qty||0)*Number(it.unitPrice||0), 0), [items]);
  const fmt = (n:number) => n.toLocaleString("es-AR");

  async function onSave()      setSaving(true);
    const payload = { items };
    const res = await fetch(`/api/orders/${orderId}`, { method:"PUT", headers:{ "Content-Type":"application/json" }, body: JSON.stringify(payload) });
    setSaving(false);
    if (res.ok) location.reload();
    else        const j = await res.json().catch(()=>( ));
      alert(j?.error || "No se pudieron guardar los ítems");
    }
  }

  return (
  <div className="card" style={{ marginTop: 12, overflowX:"auto" }}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center", marginBottom:8}}>
        <strong>Items</strong>
        <div style={{display:"flex",gap:8}}>
          <button type="button" className="btn btn-secondary" onClick={addRow}>+ Agregar</button>
          <button type="button" className="btn btn-primary" onClick={onSave} disabled={saving}>{saving?"Guardando...":"Guardar items"}</button>
        </div>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th style={{minWidth:260}}>Item</th>
            <th style={{width:90, textAlign:"right"}}>Cant</th>
            <th style={{width:140, textAlign:"right"}}>Precio</th>
            <th style={{width:140, textAlign:"right"}}>Subtotal</th>
            <th style={{width:80}}></th>
          </tr>
        </thead>
        <tbody>
          {items.map((it,idx)=>             const q = Number(it.qty||0);
            const up = Number(it.unitPrice||0);
            return (
              <tr key={idx}>
                <td>
                  <select value={it.productId} onChange={e=>setRow(idx,{productId:e.target.value})} style={{minWidth:240}}>
                    <option value="">-- elegir --</option>
                    {products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </td>
                <td style={{textAlign:"right"}}>
                  <input type="number" min={1} step={1} value={it.qty} onChange={e=>setRow(idx,{qty:Number(e.target.value||0)})} style={{width:90, textAlign:"right"}}/>
                </td>
                <td style={{textAlign:"right"}}>
                  <input type="number" step={1} value={it.unitPrice} onChange={e=>setRow(idx,{unitPrice:Number(e.target.value||0)})} style={{width:120, textAlign:"right"}}/>
                </td>
                <td style={{textAlign:"right"}}>${fmt(q*up)}</td>
                <td><button className="btn btn-danger" type="button" onClick={()=>removeRow(idx)}>Quitar</button></td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} style={{textAlign:"right"}}>Subtotal</td>
            <td style={{textAlign:"right"}}><strong>${fmt(subtotal)}</strong></td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}