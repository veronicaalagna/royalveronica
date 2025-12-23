import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NewSupplierInvoice({ searchParams }:{ searchParams: Record<string,string|undefined> }) {
  const orderId = searchparams?.id as string | undefined;
  const type = (searchParams?.type as string) || "PRODUCTS";

  if (!orderId) {
    redirect("/admin/supplier-invoices");
  }

  // Crear e ir a editar
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/supplier-invoices/init-from-order`, {
    method: "POST",
    headers: { "Content-Type":"application/json" },
    // @ts-ignore - esta ruta corre en el server
    body: JSON.stringify({ orderId, type }),
    cache: "no-store",
  });

  if (!res.ok) {
    // Si falla, volvemos a listado
    redirect(`/admin/supplier-invoices?orderId=${orderId}`);
  }

  const inv = await res.json();
  redirect(`/admin/supplier-invoices/${inv.id}?orderId=${orderId}`);
}