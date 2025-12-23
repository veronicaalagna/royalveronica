"use client";

export default function SupplierInvoiceDeleteButton({ id }: { id: string }) {
  async function onDelete() {
    if (!confirm("¿Eliminar la factura del proveedor?")) return;
    try {
      const res = await fetch(`/api/supplier-invoices/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text());
      location.reload();
    } catch (e: any) {
      alert("No pude eliminar la factura:\n" + (e?.message || String(e)));
    }
  }

  return (
    <button className="btn btn-error btn-sm" onClick={onDelete}>
      Eliminar
    </button>
  );
}
