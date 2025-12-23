"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

export default function OrderActionsFloating()   const router = useRouter();
  const pathname = usePathname();
  const id = pathname?.split("/").filter(Boolean).pop() || "";

  async function onDelete()     if (!id) return;
    if (!confirm("Eliminar esta orden?")) return;
    const res = await fetch(`/api/orders/${id}`, { method: "DELETE" });
    if (res.ok)        alert("Orden eliminada");
      router.push("/admin/orders");
      router.refresh();
    } else        const j = await res.json().catch(()=>( ));
      alert(j?.error || "No se pudo eliminar");
    }
  }

  return (
  <div style={{display:"flex", gap:8, marginBottom:8}}>
      <Link href={`/admin/orders/${id}/edit`} className="btn btn-success">Editar</Link>
      <button className="btn btn-danger" onClick={onDelete}>Eliminar</button>
    </div>
  );
}