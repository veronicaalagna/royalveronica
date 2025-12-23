"use client";

export default function Error({ error }: { error: Error & { digest?: string } }) {
  return (
    <div style={{ padding: 16, color: "#fecaca", background: "#1f2937", borderRadius: 12 }}>
      <h2>Ocurrió un error al renderizar Productos</h2>
      <p>{error?.message || "Error desconocido"}</p>
      {error?.digest && <p style={{ opacity: 0.7 }}>Digest: {error.digest}</p>}
    </div>
  );
}
