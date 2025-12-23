"use client";
import { useRouter } from "next/navigation";

export default function OrderDangerButtons({ id }: { id: string })    const router = useRouter();
  async function remove()      if (!confirm("¿Eliminar la orden?")) return;
    const r = await fetch(`/api/orders/${id}`, { method: "DELETE" });
    if (r.ok) router.push("/admin/orders");
    else        const j = await r.json().catch(()=>( ));
      alert(j?.error || "No se pudo eliminar");
    }
  }
  return (
  <div style={{ display: "flex", gap: 8, margin: "8px 0" }}>
      <a className="btn btn-secondary" href={`/admin/orders/${id}/edit`}>Editar</a>
      <button className="btn btn-danger" onClick={remove}>Eliminar</button>
    </div>
  );
}