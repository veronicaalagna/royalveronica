import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// normaliza encabezados (minusculas, sin acentos, sin espacios/guiones)
function normalizeHeader(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "")
    .replace(/[_\-]+/g, "");
}

// sinonimos aceptados
const HEADER_KEYS = {
  sku:    ["sku", "codigo", "codigo"],
  name:   ["name", "nombre", "producto"],
  cost:   ["cost", "costo", "costnet", "costo sin iva", "costo_sin_iva"],
  price:  ["price", "precio", "listprice", "precio venta", "precio_venta"],
};

function pick(row: any, synonyms: string[]) {
  const keys = Object.keys(row);
  for (const k of keys) {
    const nk = normalizeHeader(k);
    for (const syn of synonyms) {
      if (nk === normalizeHeader(syn)) {
        return row[k];
      }
    }
  }
  return undefined;
}

function parseMoneyLike(v: any): number {
  if (v == null) return 0;
  if (typeof v === "number" && Number.isFinite(v)) return Math.round(v);
  const s = String(v).replace(/[^\d,.\-]/g, "").trim();
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  let t = s;
  if (hasComma && !hasDot) {
    t = t.replace(",", ".");
  } else if (hasComma && hasDot) {
    t = t.replace(/\./g, "").replace(",", ".");
  }
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

async function parseXLSX(buf: Buffer) {
  const XLSX: any = await import("xlsx"); // sin .default
  const wb = XLSX.read(buf, { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<any>(sheet, { defval: "", raw: false });
  const headers = json[0] ? Object.keys(json[0]).map(normalizeHeader) : [];
  return { rows: json, headers };
}

export async function POST(req: NextRequest) {
  try {
    const ct = req.headers.get("content-type") || "";
    if (!ct.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Esperaba multipart/form-data con el archivo en el campo 'file'." },
        { status: 400 }
      );
    }

    const form = await req.formData();
    const file = form.get("file");
    if (!file || !(file as any).arrayBuffer) {
      return NextResponse.json({ error: "Campo 'file' requerido." }, { status: 400 });
    }

    const buf = Buffer.from(await (file as File).arrayBuffer());
    const { rows, headers } = await parseXLSX(buf);

    const results: Array<{ sku: string; ok?: boolean; id?: string; error?: string }> = [];

    for (const row of rows) {
      const skuRaw   = pick(row, HEADER_KEYS.sku);
      const nameRaw  = pick(row, HEADER_KEYS.name);
      const costRaw  = pick(row, HEADER_KEYS.cost);
      const priceRaw = pick(row, HEADER_KEYS.price);

      const sku   = String(skuRaw ?? "").trim();
      const name  = String(nameRaw ?? "").trim();
      const cost  = parseMoneyLike(costRaw);
      const price = parseMoneyLike(priceRaw);

      if (!sku || !name) {
        results.push({ sku, error: "Falta sku o nombre" });
        continue;
      }

      try {
        const p = await prisma.product.upsert({
          where: { sku },
          create: { sku, name, costNoVat: cost, salePrice: price },
          update: { name, costNoVat: cost, salePrice: price },
        });
        results.push({ sku, ok: true, id: p.id });
      } catch (e: any) {
        results.push({ sku, error: e?.message || "Error al guardar" });
      }
    }

    return NextResponse.json({
      ok: true,
      headersDetectados: headers,
      procesados: results.length,
      insertados: results.filter(r => r.ok).length,
      errores: results.filter(r => r.error),
      results,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Error procesando archivo" }, { status: 500 });
  }
}