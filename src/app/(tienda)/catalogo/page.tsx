import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/button";
import { CatalogFilters } from "@/components/store/catalog-filters";
import { BackToTop } from "@/components/store/back-to-top";
import { ProductCard } from "@/components/store/product-tile";
import { audiencePath, audienceTitles, brandPath, listBrands, listProducts, listSizeOptions, sortOptions } from "@/lib/catalog";
import { queryText } from "@/lib/form";

type CatalogParams = Awaited<PageProps<"/catalogo">["searchParams"]>;

// El catálogo filtrado solo por una marca que existe es, para los buscadores, la página de
// esa marca ("Perfumes Lattafa"). Devuelve la marca en ese caso; con búsqueda u otro filtro, nada.
function brandPage(params: CatalogParams, brands: string[]) {
  const marca = queryText(params.marca);
  return !queryText(params.q) && !queryText(params.publico) && brands.includes(marca) ? marca : "";
}

// Igual para el público: solo ?publico=Hombre, sin otro filtro, es la página "Perfumes para hombre".
function audiencePage(params: CatalogParams) {
  const publico = queryText(params.publico);
  const clean = !queryText(params.q) && !queryText(params.marca) && !queryText(params.tamano);
  return clean && Object.hasOwn(audienceTitles, publico) ? publico : "";
}

export async function generateMetadata({ searchParams }: PageProps<"/catalogo">): Promise<Metadata> {
  // La lista de marcas se consulta aquí y otra vez en la página. Es una consulta
  // corta; si llegara a pesar, envolver listBrands con cache() de React.
  const params = await searchParams;
  const brand = brandPage(params, await listBrands());
  if (brand) {
    return {
      title: `Perfumes ${brand} originales`,
      description: `Perfumes ${brand} originales en Ésman Parfum, con precio y envío a toda Colombia. Elige el tuyo y paga seguro con Wompi.`,
      alternates: { canonical: brandPath(brand) },
    };
  }
  const audience = audiencePage(params);
  if (audience) {
    return {
      title: `${audienceTitles[audience]} originales`,
      description: `${audienceTitles[audience]} originales en Ésman Parfum: todas las marcas, con precio y envío a toda Colombia. Paga seguro con Wompi.`,
      alternates: { canonical: audiencePath(audience) },
    };
  }
  return {
    title: "Catálogo de perfumes originales",
    description: "Catálogo de perfumes originales de Ésman Parfum, para hombre, mujer y unisex. Busca por nombre o marca y pide el tuyo con envío a toda Colombia.",
    // Con búsqueda u otros filtros la página sigue siendo el catálogo para los buscadores.
    alternates: { canonical: "/catalogo" },
  };
}

const audiences = ["Hombre", "Mujer", "Unisex"];

export default async function CatalogPage({ searchParams }: PageProps<"/catalogo">) {
  // Búsqueda, filtros y orden llegan en la dirección: ?q=hawas&marca=Rasasi&orden=precio-asc
  const params = await searchParams;
  const q = queryText(params.q);
  const marca = queryText(params.marca);
  const publico = queryText(params.publico);
  const orden = queryText(params.orden);
  // ?tamano=100: solo los perfumes que vienen en 100 ml. Cualquier otra cosa se ignora.
  const tamanoText = queryText(params.tamano);
  const tamano = /^\d{1,4}$/.test(tamanoText) ? Number(tamanoText) : 0;

  const [products, brands, sizes] = await Promise.all([
    listProducts({ q, marca, publico, orden, tamano }),
    listBrands(),
    listSizeOptions(),
  ]);
  const filtering = Boolean(q || marca || publico || tamano);
  const brand = brandPage(params, brands);
  const audience = audiencePage(params);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-12 pb-24 sm:px-8">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-4 motion-safe:animate-unveil">
        <h1 className="font-display text-5xl font-light tracking-tight text-balance sm:text-6xl">
          {brand ? `Perfumes ${brand}` : audience ? audienceTitles[audience] : "Catálogo"}
        </h1>
        <p className="text-sm text-ink-soft tabular-nums">
          {products.length} {products.length === 1 ? "perfume" : "perfumes"}
        </p>
      </div>

      <CatalogFilters
        values={{ q, marca, publico, tamano: tamano ? String(tamano) : "", orden }}
        audiences={audiences.map((audience) => ({ value: audience, label: audience }))}
        brands={brands.map((brand) => ({ value: brand, label: brand }))}
        sizes={sizes.map((ml) => ({ value: String(ml), label: `${ml} ml` }))}
        sorts={sortOptions}
      />

      {products.length === 0 ? (
        <div className="border border-line bg-surface px-6 py-16">
          <h2 className="font-display text-2xl">{filtering ? "Ningún perfume coincide" : "Pronto habrá perfumes aquí"}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {filtering
              ? "Prueba con otra palabra o quita algún filtro con Limpiar todo."
              : "Estamos preparando el catálogo. Vuelve en unos días."}
          </p>
        </div>
      ) : (
        // key: al cambiar los filtros la rejilla vuelve a entrar.
        <div
          key={`${q}|${marca}|${publico}|${tamano}|${orden}`}
          className="group/grid grid grid-cols-2 gap-x-5 gap-y-10 motion-safe:animate-settle md:grid-cols-3 xl:grid-cols-4"
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} labelClassName="text-[11px] sm:text-sm" />
          ))}
        </div>
      )}

      {/* Si lo que busca no está, puede pedir el precio. La búsqueda viaja para no escribirla dos veces. */}
      <aside className="mt-20 flex flex-wrap items-center justify-between gap-6 border-t border-line pt-10">
        <div>
          <h2 className="font-display text-3xl font-light tracking-tight">¿No encuentras tu perfume?</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">Dinos cuál buscas y te respondemos con el precio.</p>
        </div>
        <Link href={q ? `/cotizar?perfume=${encodeURIComponent(q)}` : "/cotizar"} className={buttonStyles.secondary}>
          Cotizar un perfume
        </Link>
      </aside>
      <BackToTop />
    </main>
  );
}
