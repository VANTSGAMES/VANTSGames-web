import { useState } from "react";
import { Link, useParams } from "wouter";
import { PageHead, Empty, AuthGate } from "@/components/ui-vants";

const CATS: Record<string, string> = { camisetas: "Camisetas", hoodies: "Hoodies", jerseys: "Jerseys", accesorios: "Accesorios" };

/**
 * Contenido reutilizable de la tienda (vive dentro del perfil privado del jugador).
 * Sin catálogo conectado no hay productos, carrito ni compra.
 */
export function TiendaContenido({ embedded = false, cat }: { embedded?: boolean; cat?: string }) {
  const [catLocal, setCatLocal] = useState<string>(cat || "");
  const activa = embedded ? catLocal : (cat || "");
  return (
    <div className="wrap grid gap-6" data-testid="tienda-contenido">
      <div className="tabs" role="tablist">
        {embedded ? (
          <>
            <button type="button" role="tab" className="tab" aria-selected={!activa} onClick={() => setCatLocal("")}>Todo</button>
            {Object.entries(CATS).map(([k, l]) => (
              <button key={k} type="button" role="tab" className="tab" aria-selected={activa === k} onClick={() => setCatLocal(k)}>{l}</button>
            ))}
          </>
        ) : (
          <>
            <Link href="/tienda" role="tab" className="tab" aria-selected={!activa}>Todo</Link>
            {Object.entries(CATS).map(([k, l]) => <Link key={k} href={"/tienda/" + k} role="tab" className="tab" aria-selected={activa === k}>{l}</Link>)}
          </>
        )}
      </div>
      <Empty
        code={"tienda · " + (activa || "catálogo") + " · 0 productos"}
        title="La tienda todavía no está a la venta"
        text="La Colección 01 se activará exclusivamente para jugadores registrados cuando el catálogo esté conectado a un sistema de comercio real."
        action={<Link href="/perfil/membresia" className="link-arrow">Ver planes →</Link>}
      />
    </div>
  );
}

/**
 * Tienda oficial: acceso privado solo con cuenta de jugador.
 */
export default function Tienda() {
  const { cat } = useParams<{ cat?: string }>();
  const titulo = cat && CATS[cat] ? CATS[cat] : "Tienda oficial";
  return (
    <>
      <PageHead eyebrow="Tienda" title={titulo} lead="Ropa y accesorios oficiales de VANTS." />
      <AuthGate what="la tienda oficial">
        <TiendaContenido cat={cat} />
      </AuthGate>
    </>
  );
}
