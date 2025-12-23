"use client";
export default function DeleteOrderButton({ orderId }: { orderId: string })    async function del()      if (!confirm("¿Eliminar la orden? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    if (res.ok)        location.href = "/admin/orders";
    } else        const j = await res.json().catch(()=> (  as any));
      alert(j?.error || "No se pudo borrar");
    }
  }
  return <button type="button" className="btn btn-danger" onClick={del}>Borrar</button>;
}