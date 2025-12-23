export default function ReceivablesHome() {
  return (
    <main style={{ padding: 16 }}>
      <h1 style={{ fontSize: 20, fontWeight: 800 }}>Cuentas por cobrar</h1>
      <p style={{ opacity: 0.8 }}>
        Aquí verás lo cobrado/pending por <strong>Tarjeta</strong> y <strong>Financiación Empresa</strong>.
      </p>
      {/* Más adelante: listado por orden, cuotas/clearing, fechas de acreditación, intereses de banco, etc. */}
    </main>
  );
}
