import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

// ---------- helpers ----------
function moneyCents(n: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS" })
    .format((Number(n || 0)) / 100);
}
function parsePesosToCents(v: FormDataEntryValue | null): number {
  const s = String(v ?? "").trim().replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return isNaN(n) ? 0 : Math.round(n * 100);
}
function splitInvoiceTotals(
  type: "PRODUCTS" | "SERVICES" | "JV",
  items: { qty: number | null; unitPrice: number | null }[]
) {
  // unitPrice = NETO (sin IVA) en centavos
  const net = items.reduce(
    (acc, it) => acc + Math.round(Number(it.qty || 0) * Number(it.unitPrice || 0)),
    0
  );
  const iva = type === "JV" ? 0 : Math.round(net * 21 / 100);
  return { net, iva, total: net + iva };
}

export default async function SupplierOrderInvoicesPage({
  params,
}: {
  params: Promise<{ id: string; orderId: string }>;
}) {
  // Next 15: params es Promise
  const { id: supplierId, orderId } = await params;

  // 1) Orden con ítems (precios de orden en PESOS, IVA incluido)
  const order = await prisma.purchaseOrder.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      items: {
        select: {
          id: true,
          qty: true,
          unitPrice: true, // precio de la orden (PESOS, IVA incluido)
          product: {
            select: { id: true, name: true, costNoVat: true } // costo NETO en PESOS
          }
        }
      }
    }
  });

  if (!order) {
    return (
      <main className="container" style={{ padding: 16 }}>
        <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <Link href={`/admin/suppliers/${supplierId}`} className="btn btn-secondary">← Volver</Link>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Orden no encontrada</h1>
        </div>
      </main>
    );
  }

  // 2) Subtotal de la orden (con IVA) en PESOS -> a centavos para mostrar
  const subtotalPesos =
    order.items.reduce(
      (acc, it) => acc + Number(it.qty || 0) * Number(it.unitPrice || 0),
      0
    );
  const subtotalCents = Math.round(subtotalPesos * 100);

  // 3) Descuento: si tu esquema lo tiene, se puede leer y reemplazar aquí.
  const discountCents = 0;

  // 4) Totales de referencia (derivados del subtotal y el descuento)
  const totalOrdenCents = Math.max(0, subtotalCents - discountCents);
  const netoRefCents = Math.round(totalOrdenCents / 1.21);
  const ivaRefCents = totalOrdenCents - netoRefCents;

  // 5) Facturas existentes (campos que existen en tu esquema)
  const invoices = await prisma.invoice.findMany({
    where: { orderId },
    select: {
      id: true,
      type: true,       // "PRODUCTS" | "SERVICES" | "JV"
      number: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          description: true,
          qty: true,
          unitPrice: true, // NETO en centavos
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // ================== Server Actions ==================
  async function createInvoice(formData: FormData) {
    "use server";
    const type = String(formData.get("type") || "PRODUCTS") as "PRODUCTS" | "SERVICES" | "JV";
    const number = (formData.get("number") || "") as string;

    const itemsToCreate: {
      description?: string | null;
      qty: number;
      unitPrice: number;     // NETO en centavos
      productId?: string | null;
    }[] = [];

    if (type === "PRODUCTS") {
      // un input hidden "row" por cada ítem de la orden
      const rows = formData.getAll("row") as string[];
      for (const rowId of rows) {
        const use = formData.get(`use-${rowId}`);
        if (!use) continue;

        const qty = Number(formData.get(`qty-${rowId}`) || "0");
        const unitNetCents = parsePesosToCents(formData.get(`cost-${rowId}`)); // a centavos
        const productId = String(formData.get(`product-${rowId}`) || "");

        if (qty > 0 && unitNetCents >= 0) {
          itemsToCreate.push({
            productId: productId || null,
            qty,
            unitPrice: unitNetCents, // NETO (centavos)
            description: null,
          });
        }
      }
    } else {
      // SERVICES / JV: una sola línea (NETO)
      const desc = String(formData.get("svcDesc") || "").trim();
      const amountNet = parsePesosToCents(formData.get("svcAmount"));
      if (amountNet > 0) {
        itemsToCreate.push({ description: desc || null, qty: 1, unitPrice: amountNet });
      }
    }

    if (itemsToCreate.length === 0) return;

    const created = await prisma.invoice.create({
      data: {
        orderId,
        type,
        number: number || null,
        items: { create: itemsToCreate },
      },
      select: { items: { select: { productId: true, unitPrice: true } } },
    });

    // Actualizar costo del producto (costNoVat en PESOS) desde el costo NETO ingresado (centavos -> pesos)
    try {
      const updates = (created.items || [])
        .filter(it => it.productId)
        .map(it =>
          prisma.product.update({
            where: { id: it.productId! },
            data: ({ costNoVat: Math.round(Number(it.unitPrice || 0) / 100) } as any),
          })
        );
      await Promise.allSettled(updates);
    } catch { /* ignorar */ }

    revalidatePath(`/admin/suppliers/${supplierId}/orders/${orderId}/invoices`);
  }

  async function deleteInvoice(formData: FormData) {
    "use server";
    const id = String(formData.get("invoiceId") || "");
    if (!id) return;
    await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } }).catch(() => {});
    await prisma.invoice.delete({ where: { id } }).catch(() => {});
    revalidatePath(`/admin/suppliers/${supplierId}/orders/${orderId}/invoices`);
  }

  async function updateInvoice(formData: FormData) {
    "use server";
    const id = String(formData.get("invoiceId") || "");
    if (!id) return;

    const number = (formData.get("number") || "") as string;
    await prisma.invoice.update({
      where: { id },
      data: { number: number || null },
    });

    const itemIds = formData.getAll("itemId") as string[];
    for (const itemId of itemIds) {
      const qty = Number(formData.get(`qty-${itemId}`) || "0");
      const unitPrice = parsePesosToCents(formData.get(`price-${itemId}`));
      await prisma.invoiceItem.update({
        where: { id: itemId },
        data: { qty, unitPrice },
      }).catch(() => {});
    }

    revalidatePath(`/admin/suppliers/${supplierId}/orders/${orderId}/invoices`);
  }

  // ================== UI ==================
  // Total facturado: suma de (neto + IVA) (JV sin IVA)
  const facturadoCents = invoices.reduce((acc, iv) => {
    const parts = splitInvoiceTotals(iv.type as any, iv.items as any);
    return acc + parts.total;
  }, 0);

  return (
    <main className="container" style={{ padding: 16 }}>
      <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Link href={`/admin/suppliers/${supplierId}`} className="btn btn-secondary">← Volver</Link>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
          Facturas proveedor — Orden {order.code ?? order.id}
        </h1>
        <div style={{ marginLeft: "auto" }}>
          <Link href={`/admin/orders/${order.id}`} className="btn btn-outline">Ver orden</Link>
        </div>
      </div>

      {/* RESUMEN ORDEN */}
      <section className="card" style={{ padding: 12, marginBottom: 12 }}>
        <div style={{ display: "grid", gap: 6 }}>
          <div><strong>Subtotal (IVA incl.):</strong> {moneyCents(subtotalCents)}</div>
          <div><strong>Descuento:</strong> {moneyCents(discountCents)}</div>
          <div><strong>Neto (ref. sin IVA):</strong> {moneyCents(netoRefCents)}</div>
          <div><strong>IVA 21% (ref.):</strong> {moneyCents(ivaRefCents)}</div>
          <div><strong>Total orden (IVA incl.):</strong> {moneyCents(totalOrdenCents)}</div>
          <div><strong>Total facturado:</strong> {moneyCents(facturadoCents)}</div>
        </div>
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 6 }}>
          * Precio de ítem de la orden viene IVA incluido. El neto/IVA de arriba es informativo.
        </div>
      </section>

      {/* CREAR FACTURA */}
      <form action={createInvoice}>
        <section className="card" style={{ padding: 12, marginBottom: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Crear factura</h2>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
            <label>Tipo</label>
            <select name="type" className="input" defaultValue="PRODUCTS">
              <option value="PRODUCTS">Productos (neto + IVA 21%)</option>
              <option value="SERVICES">Servicios (neto + IVA 21%)</option>
              <option value="JV">JV (sin IVA)</option>
            </select>
            <input name="number" placeholder="Nº comprobante" className="input" />
          </div>

          {/* Productos: costo NETO desde Product.costNoVat (PESOS). Fallback: precio/1.21 */}
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Usar</th>
                  <th>Producto</th>
                  <th style={{ textAlign: "right" }}>Cantidad</th>
                  <th style={{ textAlign: "right" }}>Costo unit. (neto ARS)</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it) => {
                  const costFromProductPesos =
                    (it.product?.costNoVat != null)
                      ? Number(it.product.costNoVat)             // PESOS ya sin IVA
                      : Number(it.unitPrice || 0) / 1.21;        // fallback: derivar neto desde precio (con IVA)

                  return (
                    <tr key={it.id}>
                      <td style={{ textAlign: "center" }}>
                        <input type="checkbox" name={`use-${it.id}`} defaultChecked />
                        <input type="hidden" name="row" value={it.id} />
                        <input type="hidden" name={`qty-${it.id}`} value={String(it.qty || 0)} />
                        <input type="hidden" name={`product-${it.id}`} value={it.product?.id || ""} />
                      </td>
                      <td>{it.product?.name || "-"}</td>
                      <td style={{ textAlign: "right" }}>{it.qty ?? 0}</td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          name={`cost-${it.id}`}
                          defaultValue={String(Math.round((costFromProductPesos + Number.EPSILON) * 100) / 100)}
                          className="input"
                          style={{ width: 140, textAlign: "right" }}
                        />
                      </td>
                    </tr>
                  );
                })}
                {order.items.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", opacity: 0.7, padding: 8 }}>
                      Orden sin renglones.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Servicios / JV (importe NETO en PESOS) */}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <input
              name="svcDesc"
              className="input"
              placeholder="Detalle del servicio / JV"
              style={{ flex: 1 }}
            />
            <input
              name="svcAmount"
              className="input"
              placeholder="Importe neto (ARS)"
              style={{ width: 180, textAlign: "right" }}
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <button className="btn btn-primary" type="submit">Crear factura</button>
          </div>
        </section>
      </form>

      {/* LISTADO DE FACTURAS (editar / eliminar) */}
      <section className="card" style={{ padding: 12 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Facturas de la orden</h3>
        <div style={{ overflowX: "auto" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Número</th>
                <th>Fecha</th>
                <th style={{ textAlign: "right" }}>Neto</th>
                <th style={{ textAlign: "right" }}>IVA (21%)</th>
                <th style={{ textAlign: "right" }}>Total</th>
                <th style={{ textAlign: "right" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((iv) => {
                const parts = splitInvoiceTotals(iv.type as any, iv.items as any);
                return (
                  <tr key={iv.id}>
                    <td>{iv.type}</td>
                    <td>{iv.number || "-"}</td>
                    <td>{new Date(iv.createdAt).toLocaleDateString("es-AR")}</td>
                    <td style={{ textAlign: "right" }}>{moneyCents(parts.net)}</td>
                    <td style={{ textAlign: "right" }}>{moneyCents(parts.iva)}</td>
                    <td style={{ textAlign: "right" }}>{moneyCents(parts.total)}</td>
                    <td style={{ textAlign: "right" }}>
                      {/* EDITAR inline */}
                      <details>
                        <summary className="btn btn-secondary" style={{ display: "inline-block", marginRight: 8 }}>Editar</summary>
                        <form action={updateInvoice} style={{ marginTop: 8 }}>
                          <input type="hidden" name="invoiceId" value={iv.id} />
                          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                            <label>Número</label>
                            <input name="number" defaultValue={iv.number || ""} className="input" />
                          </div>
                          <div style={{ overflowX: "auto", border: "1px solid #ddd", borderRadius: 8 }}>
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>Detalle</th>
                                  <th style={{ textAlign: "right" }}>Cantidad</th>
                                  <th style={{ textAlign: "right" }}>Costo neto (ARS)</th>
                                </tr>
                              </thead>
                              <tbody>
                                {iv.items.map((it) => (
                                  <tr key={it.id}>
                                    <td>
                                      <input type="hidden" name="itemId" value={it.id} />
                                      {it.description || "—"}
                                    </td>
                                    <td style={{ textAlign: "right" }}>
                                      <input
                                        name={`qty-${it.id}`}
                                        defaultValue={String(it.qty ?? 0)}
                                        className="input"
                                        style={{ width: 100, textAlign: "right" }}
                                      />
                                    </td>
                                    <td style={{ textAlign: "right" }}>
                                      <input
                                        name={`price-${it.id}`}
                                        defaultValue={((it.unitPrice || 0) / 100).toString()}
                                        className="input"
                                        style={{ width: 140, textAlign: "right" }}
                                      />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <button className="btn btn-primary" type="submit">Guardar cambios</button>
                          </div>
                        </form>
                      </details>

                      {/* ELIMINAR */}
                      <form action={deleteInvoice} style={{ display: "inline" }}>
                        <input type="hidden" name="invoiceId" value={iv.id} />
                        <button className="btn btn-danger" style={{ marginLeft: 8 }}
                          formAction={async (fd) => {
                            "use server";
                            const id = String(fd.get("invoiceId") || "");
                            if (!id) return;
                            await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } }).catch(() => {});
                            await prisma.invoice.delete({ where: { id } }).catch(() => {});
                            revalidatePath(`/admin/suppliers/${supplierId}/orders/${orderId}/invoices`);
                          }}>
                          Eliminar
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", opacity: 0.7, padding: 8 }}>
                    Sin facturas todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}