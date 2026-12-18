import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import type { StoreProduct } from "@/lib/catalog";
import { formatCOP } from "@/lib/format";

// Mientras un producto no tenga foto, su imagen es una "etiqueta" como el frente de
// la caja del perfume: marca arriba, nombre al centro, tamaño y público abajo.
// Cada marca recibe siempre el mismo tono, para que el catálogo tenga ritmo.
const tones = [
  "bg-brand text-on-brand",
  "bg-mist text-ink",
  "bg-ink text-paper",
  "border border-line bg-surface text-ink",
];

// Convierte el texto en un número fijo para elegir tono. Los valores (7, 17, 1009)
// se eligieron probando: reparten bien las marcas actuales entre los cuatro tonos.
function toneFor(text: string) {
  let hash = 7;
  for (const char of text) hash = (hash * 17 + char.charCodeAt(0)) % 1009;
  return tones[hash % tones.length];
}

// Destello: una franja de luz que cruza la caja cuando el cursor pasa sobre la tarjeta
// (group-hover). Si el contenedor lleva el atributo data-sheen, también pasa una vez al
// cargar, tras la espera --sheen-delay (el "!" hace que esa espera gane sobre la que trae
// la animación). Al quitar el cursor vuelve a su sitio sin verse.
const sheen = (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-y-0 -left-3/4 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-surface/50 to-transparent [animation-delay:var(--sheen-delay,0ms)]! group-hover:translate-x-[450%] group-hover:transition-transform group-hover:duration-(--duration-very-slow) group-hover:ease-smooth-out motion-safe:group-data-[sheen]:animate-sheen motion-reduce:hidden"
  />
);

// `className` fija el tamaño del texto (text-sm, text-base, text-2xl...): todo lo de
// dentro se mide en em, así la misma etiqueta sirve en pequeño y en grande.
// `tone` fuerza uno de los cuatro tonos (0 a 3) en lugar del que le toca a la marca.
// `sizes`: el ancho con que se ve la foto, para que no se descargue más grande de lo necesario.
export function ProductLabel({
  product,
  className = "text-sm",
  tone,
  sizes = "(min-width: 1024px) 25vw, 50vw",
}: {
  product: StoreProduct;
  className?: string;
  tone?: number;
  sizes?: string;
}) {
  const colors = tone === undefined ? toneFor(product.brand ?? product.name) : tones[tone % tones.length];
  const photo = product.images[0];
  if (photo) {
    return (
      <div className="relative aspect-[4/5] overflow-hidden bg-surface">
        <Image
          src={photo}
          alt={[product.brand, product.name].filter(Boolean).join(" ")}
          fill
          sizes={sizes}
          className="object-cover transition-transform duration-(--duration-slow) ease-smooth-out group-hover:scale-[1.04]"
        />
        {sheen}
      </div>
    );
  }

  return (
    <div className={`relative aspect-[4/5] overflow-hidden ${colors} ${className}`}>
      {/* El marco interior crece un poco cuando el cursor pasa sobre la tarjeta (group-hover). */}
      <div className="absolute inset-[0.8em] flex flex-col justify-between border border-current/25 p-[1em] transition-transform duration-(--duration-fast) ease-smooth-out group-hover:scale-[1.04]">
        <span className="font-display text-[0.75em] tracking-[0.22em] uppercase">{product.brand}</span>
        <span className="font-display text-[1.7em] leading-[1.05] font-light text-balance">{product.name}</span>
        <span className="flex justify-between gap-2 text-[0.72em] tracking-[0.14em] uppercase opacity-80">
          <span>{(product.sizes ?? 1) > 1 ? `${product.sizes} tamaños` : product.size_ml ? `${product.size_ml} ml` : ""}</span>
          <span>{product.audience}</span>
        </span>
      </div>
      {sheen}
    </div>
  );
}

// Solo se anuncia lo que hay en stock; del resto no se dice nada.
// Nombre que une la caja de un perfume en una lista con la de su página, para la transición entre ambas.
export const transitionName = (productId: number) => `perfume-${productId}`;

export const availability = (product: StoreProduct) => (product.in_stock ? "En stock" : "");

// Tarjeta de producto para rejillas. Dentro de un contenedor "group/grid", las demás
// tarjetas se atenúan mientras el cursor está sobre una.
export function ProductCard({ product, labelClassName }: { product: StoreProduct; labelClassName?: string }) {
  return (
    <Link
      href={`/producto/${product.slug}`}
      // prefetch: la página del perfume se trae completa en cuanto la tarjeta aparece en pantalla.
      // Sin esto, en el sitio publicado la página llega en dos pasos y la caja no hace la transición.
      // ponytail: una consulta por cada tarjeta visible. Si el catálogo crece mucho, precargar solo al señalarla.
      prefetch
      className="group block transition duration-(--duration-medium) ease-smooth-out group-has-[a:hover]/grid:duration-(--duration-quick) hover:-translate-y-1 [@media(hover:hover)]:group-has-[a:hover]/grid:not-hover:opacity-45"
    >
      {/* Elemento compartido: al abrir el perfume, esta caja crece hasta su sitio en la página del
          producto (y vuelve al regresar). Las dos llevan el mismo nombre; ver transitionName. */}
      <ViewTransition name={transitionName(product.id)} share="morph" default="none">
        <ProductLabel product={product} className={labelClassName} />
      </ViewTransition>
      {/* La etiqueta sin foto ya dice marca y nombre; con foto hay que escribirlos debajo. */}
      {product.images.length > 0 && (
        <p className="mt-3 text-sm">
          {product.brand && <span className="block font-display text-xs tracking-[0.18em] text-ink-soft uppercase">{product.brand}</span>}
          <span className="font-medium">{product.name}</span>
        </p>
      )}
      <div className={`flex items-baseline justify-between gap-3 text-sm ${product.images.length > 0 ? "mt-1" : "mt-3"}`}>
        <span className="text-ink-soft">{availability(product)}</span>
        {/* Con varios tamaños, el precio es el del más barato. */}
        <span className="font-medium tabular-nums">
          {(product.sizes ?? 1) > 1 && <span className="font-normal text-ink-soft">Desde </span>}
          {formatCOP(product.list_price)}
        </span>
      </div>
    </Link>
  );
}
