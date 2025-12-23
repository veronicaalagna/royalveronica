import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Helpers
function intOrNull(x:any){ const n = Number(x); return Number.isFinite(n) ? Math.trunc(n) : null; }
function parseDate(d:any){ try { return d ? new Date(d) : null; } catch{ return null; } }
function sumItemsNet(items:any[]): number {
  return Math.max(0, Math.trunc(
    (items || []).reduce((acc, it) => {
      const qty = Number(it?.qty || 0);
      const unit = Number(it?.unitCostNoVat || 0);
      return acc + (qty * unit);
    }, 0)
  ));
}
function grossFrom(net:number, vatPct:number|null, type:string): number {
  if (!Number.isFinite(net) || net<=0) return 0;
  if (type === "JV") return net;
  const v = Number(vatPct ?? 0);
  if (!Number.isFinite(v) || v<=0) return net;
  return Math.trunc(net + Math.round(net * v / 100));
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const orderId = params?.id;
    if (!orderId) return NextResponse.json({ ok:false, error:"orderId requerido" }, { status:400 });

    const body = await req.json();
    const type = String(body?.type || "").toUpperCase(); // "PROD"|"SERVICE"|"JV"
    if (!["PROD","SERVICE","JV"].includes(type)) {
      return NextResponse.json({ ok:false, error:"type invÃ¡lido" }, { status:400 });
    }

    const docType = body?.docType ?? null;
    const pos = intOrNull(body?.pos);
    const number = body?.number ?? null;
    const date = parseDate(body?.date);
    const vatPct = type==="JV" ? 0 : intOrNull(body?.vatPct);

    // items: [{ qty, unitCostNoVat, description?, productId? }]
    const items = Array.isArray(body?.items) ? body.items : [];

    const net = body?.amountNet != null ? intOrNull(body.amountNet) : sumItemsNet(items);
    const amountNet = Math.max(0, Number(net || 0));
    const amountGrossCents = grossFrom(amountNet, vatPct, type);

    const created = await prisma.invoice.create({
      data: {
        orderId,
        type, docType, pos, number, date,
        vatPct, amountNet, amountGrossCents,
        items: {
          create: items.map((it:any) => ({
            qty: Math.max(1, Number(it?.qty || 1)),
            unitCostNoVat: Math.max(0, Number(it?.unitCostNoVat || 0)),
            unitPrice: it?.unitPrice != null ? Math.trunc(Number(it.unitPrice)) : null,
            description: it?.description ?? null,
            productId: it?.productId ?? null
          }))
        }
      },
      include: { items: true }
    });

    return NextResponse.json({ ok:true, invoice: created });
  } catch (e:any) {
    console.error("POST /invoices error", e);
    return NextResponse.json({ ok:false, error: e?.message || "Error" }, { status:500 });
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const orderId = params?.id;
    const body = await req.json();
    const id = body?.id;
    if (!id) return NextResponse.json({ ok:false, error:"id requerido" }, { status:400 });

    const docType = body?.docType ?? null;
    const pos = intOrNull(body?.pos);
    const number = body?.number ?? null;
    const date = parseDate(body?.date);
    const vatPct = body?.vatPct != null ? intOrNull(body?.vatPct) : null;
    const amountNet = body?.amountNet != null ? Math.max(0, Number(body.amountNet)) : null;

    // si viene type, respetarlo para recomputar gross; si no, tomamos el existente
    const current = await prisma.invoice.findUnique({ where: { id } });
    if (!current || current.orderId !== orderId) return NextResponse.json({ ok:false, error:"Factura inexistente" }, { status:404 });

    const nextVat = vatPct ?? current.vatPct ?? 0;
    const nextNet = amountNet ?? current.amountNet ?? 0;
    const nextType = (body?.type ?? current.type) as string;
    const amountGrossCents = grossFrom(nextNet, nextVat, nextType);

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        docType, pos, number, date,
        vatPct: vatPct ?? undefined,
        amountNet: amountNet ?? undefined,
        amountGrossCents
      },
      include: { items:true }
    });

    return NextResponse.json({ ok:true, invoice: updated });
  } catch (e:any) {
    console.error("PUT /invoices error", e);
    return NextResponse.json({ ok:false, error: e?.message || "Error" }, { status:500 });
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const orderId = params?.id;
    const body = await req.json().catch(()=>null);
    const id = body?.id;
    if (!id) return NextResponse.json({ ok:false, error:"id requerido" }, { status:400 });

    // forzar que pertenezca a la misma orden
    const inv = await prisma.invoice.findUnique({ where: { id } });
    if (!inv || inv.orderId !== orderId) return NextResponse.json({ ok:false, error:"Factura no encontrada" }, { status:404 });

    await prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
    await prisma.invoice.delete({ where: { id } });

    return NextResponse.json({ ok:true });
  } catch (e:any) {
    console.error("DELETE /invoices error", e);
    return NextResponse.json({ ok:false, error: e?.message || "Error" }, { status:500 });
  }
}