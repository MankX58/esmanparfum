"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { sileo } from "sileo";
import { buttonStyles, linkStyles } from "@/components/button";
import { Field, fieldProps, inputStyles } from "@/components/field";
import { useCart } from "@/lib/cart";
import type { StoreProduct } from "@/lib/catalog";
import { formatCOP } from "@/lib/format";
import { lineDiscount, type PromoCode } from "@/lib/promo";
import { SearchSelect } from "@/components/search-select";
import { cityOptions, shippingFor, shippingZones, zoneOf, type ShippingRates } from "@/lib/shipping";
import { arrivalDates } from "@/lib/site";
import { useServerForm } from "@/lib/use-server-form";
import { getCartProducts } from "../carrito/actions";
import { checkPromo, createOrder } from "./actions";

const input = `${inputStyles} h-11`;

export function CheckoutForm({ defaultName, shippingRates }: { defaultName: string; shippingRates: ShippingRates }) {
  const router = useRouter();
  const { cart, clear } = useCart();
  const [products, setProducts] = useState<StoreProduct[] | null>(null);

  const ids = Object.keys(cart).sort().join(",");
  useEffect(() => {
    let cancelled = false;
    getCartProducts(ids ? ids.split(",").map(Number) : []).then((result) => {
      if (!cancelled) setProducts(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const lines = (products ?? []).filter((product) => cart[product.id]);
  const items = lines.map((product) => ({ id: product.id, quantity: cart[product.id] }));
  const subtotal = lines.reduce((total, product) => total + product.list_price * cart[product.id], 0);

  // Código promocional: se comprueba en el servidor al aplicarlo y otra vez al crear el pedido.
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<PromoCode | null>(null);
  const [promoError, setPromoError] = useState("");
  const [checkingPromo, startPromoCheck] = useTransition();
  // Municipio de entrega (código DANE). Decide la zona y el costo del envío.
  const [cityCode, setCityCode] = useState("");
  const rate = cityCode ? shippingFor(cityCode, shippingRates) : null;
  const shippingFee = rate ?? 0;
  const local = cityCode !== "" && ["medellin", "aburra"].includes(zoneOf(cityCode));
  const arrival = arrivalDates(lines.filter((product) => product.in_stock).length, lines.length, local, cityCode !== "");
  const zoneLabel = cityCode ? shippingZones.find((zone) => zone.id === zoneOf(cityCode))?.label : null;

  // Cómo va a pagar: Wompi o transferencia. Los dos cuestan lo mismo.
  const [method, setMethod] = useState<"Wompi" | "Transferencia">("Wompi");

  // Mismo cálculo que el servidor: cada descuento por línea, redondeado, y luego la suma.
  const discountOf = (percent: number) =>
    lines.reduce((total, product) => total + lineDiscount(product.list_price * cart[product.id], percent), 0);
  const promoDiscount = promo ? discountOf(promo.percent) : 0;
  const discount = promoDiscount;

  function applyPromo() {
    if (!promoInput.trim()) return;
    startPromoCheck(async () => {
      const result = await checkPromo(promoInput);
      setPromo(result);
      setPromoError(result ? "" : "Este código no existe, venció o ya no está activo.");
      if (result) sileo.success({ title: "Código aplicado", description: `${result.percent}% de descuento` });
    });
  }

  const { state, pending, busy, handleSubmit } = useServerForm(
    (formData) => createOrder(items, formData),
    (result) => {
      clear();
      sileo.success({ title: "Pedido creado", description: "Ahora verás cómo pagarlo." });
      router.push(`/pedidos/${result.id}`);
    },
  );
  const errors = state.errors ?? {};
  const promoMessage = promoError || errors.promo;

  if (products !== null && lines.length === 0 && !pending && !state.ok) {
    return (
      <div className="border border-line bg-surface px-6 py-16">
        <h2 className="font-display text-2xl">Tu carrito está vacío</h2>
        <p className="mt-2 text-sm text-ink-soft">Agrega un perfume antes de hacer el pedido.</p>
        <Link href="/catalogo" className={`mt-8 ${buttonStyles.primary}`}>
          Ver catálogo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-6">
        {state.message && (
          <p role="alert" className="border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
            {state.message}
          </p>
        )}
        <h2 className="font-display text-xl">Datos de envío</h2>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Nombre de quien recibe" name="name" error={errors.name}>
            <input {...fieldProps("name", errors.name)} autoComplete="name" defaultValue={defaultName} className={input} />
          </Field>
          <Field label="Teléfono o WhatsApp" name="phone" error={errors.phone}>
            <input {...fieldProps("phone", errors.phone)} type="tel" autoComplete="tel" className={input} />
          </Field>
          <Field label="Dirección" name="address" error={errors.address} className="sm:col-span-2" hint="Incluye barrio, torre o apartamento si aplica.">
            <input {...fieldProps("address", errors.address)} autoComplete="street-address" className={input} />
          </Field>
          <Field label="Ciudad o municipio" name="city" error={errors.city} hint="Escribe para buscarlo en la lista.">
            <SearchSelect
              id="city"
              name="city"
              options={cityOptions}
              value={cityCode}
              onChange={setCityCode}
              placeholder="Ejemplo: Medellín"
              invalid={Boolean(errors.city)}
              describedBy={errors.city ? "city-error" : undefined}
            />
          </Field>
          <Field label="Notas para la entrega" name="notes" error={errors.notes} hint="Opcional.">
            <input {...fieldProps("notes", errors.notes)} className={input} />
          </Field>
        </div>

        <fieldset className="group/pay mt-4 flex flex-col gap-3 border-t border-line pt-8">
          <legend className="mb-4 font-display text-xl">¿Cómo quieres pagar?</legend>
          {[
            {
              value: "Wompi" as const,
              title: "Pago en línea con Wompi",
              text: "Tarjeta de crédito o débito, PSE, Nequi o Bancolombia. Tu pedido se confirma apenas se aprueba el pago.",
            },
            {
              value: "Transferencia" as const,
              title: "Transferencia o Nequi con QR",
              text: "Te mostramos el QR para pagar el valor exacto. Después avisas que pagaste y confirmamos la transferencia en el banco.",
            },
          ].map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer gap-3 border border-line bg-surface p-4 transition duration-(--duration-fast) ease-smooth-out hover:-translate-y-0.5 hover:border-ink-faint active:translate-y-0 has-checked:border-brand has-checked:bg-paper has-checked:shadow-[inset_3px_0_0_var(--color-brand)]"
            >
              <input
                type="radio"
                name="payment_method"
                value={option.value}
                checked={method === option.value}
                onChange={() => setMethod(option.value)}
                className="mt-0.5 size-5 shrink-0 accent-brand"
              />
              <span>
                <span className="block font-medium">{option.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-ink-soft">{option.text}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-col gap-2 border-t border-line pt-8">
          <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              name="accept_terms"
              aria-invalid={errors.accept_terms ? true : undefined}
              aria-describedby={errors.accept_terms ? "accept_terms-error" : undefined}
              className="mt-0.5 size-5 shrink-0 accent-brand"
            />
            <span>
              Acepto los{" "}
              <Link href="/terminos" target="_blank" className={linkStyles.default}>
                Términos y condiciones
              </Link>{" "}
              y autorizo el tratamiento de mis datos según la{" "}
              <Link href="/privacidad" target="_blank" className={linkStyles.default}>
                Política de privacidad
              </Link>
              .
            </span>
          </label>
          {errors.accept_terms && (
            <p id="accept_terms-error" className="text-sm text-danger">
              {errors.accept_terms}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy || products === null} className={buttonStyles.primary}>
            {pending ? "Creando el pedido…" : "Hacer el pedido"}
          </button>
          <Link href="/carrito" className={buttonStyles.secondary}>
            Volver al carrito
          </Link>
        </div>
        <p className="text-xs leading-relaxed text-ink-faint">
          No se cobra nada en esta página: después de hacer el pedido te mostramos cómo pagarlo. Te avisaremos por correo cada
          novedad de tu pedido; si no ves nuestros correos, revisa tu carpeta de Spam o Promociones.
        </p>
      </div>

      {/* order-first: en el teléfono se ve primero, para saber cuánto se paga antes de llenar todo. */}
      <aside className="order-first border border-line bg-surface p-6 lg:sticky lg:top-24 lg:order-none">
        <h2 className="font-display text-xl">Tu pedido</h2>
        {products === null ? (
          <div className="mt-6 h-24 bg-mist motion-safe:animate-skeleton" />
        ) : (
          <>
            <ul className="mt-6 flex flex-col gap-3 text-sm">
              {lines.map((product) => (
                <li key={product.id} className="flex justify-between gap-4">
                  <span className="text-ink-soft">
                    {cart[product.id]} × {product.name}
                    {product.size_ml ? `, ${product.size_ml} ml` : ""}
                    {product.in_stock && <span className="block text-xs text-ok">En stock</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{formatCOP(product.list_price * cart[product.id])}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-6 flex flex-col gap-3 border-t border-line pt-6 text-sm">
              {promo && (
                <div key={promo.code} className="flex justify-between gap-4 text-ok motion-safe:animate-swap">
                  <dt>
                    Descuento {promo.code} ({promo.percent}%)
                  </dt>
                  <dd className="tabular-nums">−{formatCOP(promoDiscount)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-ink-soft">Envío</dt>
                <dd key={cityCode} className="text-right tabular-nums motion-safe:animate-swap">
                  {!cityCode ? (
                    <span className="text-ink-soft">Elige tu ciudad</span>
                  ) : rate === null ? (
                    "Se coordina contigo"
                  ) : (
                    formatCOP(rate)
                  )}
                  {zoneLabel && <span className="block text-xs text-ink-faint">{zoneLabel}</span>}
                </dd>
              </div>
              <div className="flex justify-between gap-4 text-base font-medium">
                <dt>Total a pagar</dt>
                <dd key={discount} className="tabular-nums motion-safe:animate-swap">
                  {formatCOP(subtotal - discount + shippingFee)}
                </dd>
              </div>
              {/* La fecha pesa como el total: es lo segundo que el cliente quiere saber. */}
              <div className="flex justify-between gap-4 border-t border-line pt-3 text-base font-medium">
                <dt>Fecha de entrega</dt>
                <dd key={`${cityCode}-${arrival.length}`} className="flex flex-col gap-2 text-right tabular-nums motion-safe:animate-swap">
                  {arrival.map((part) => (
                    <span key={part.value} className={part.value === "Elige tu ciudad" ? "font-normal text-ink-soft" : undefined}>
                      {part.value}
                      {part.note && <span className="block text-xs font-normal text-ink-faint">{part.note}</span>}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-faint">
              Si pagas hoy. Los días cuentan desde que se confirma tu pago.
            </p>
          </>
        )}

        {/* El código viaja con el pedido en el campo oculto "promo". Enter aplica el código
            en lugar de enviar todo el formulario. */}
        <div className="mt-6 border-t border-line pt-6">
          <input type="hidden" name="promo" value={promo?.code ?? ""} />
          <label htmlFor="promo-input" className="text-sm font-medium">
            Código promocional
          </label>
          {promo ? (
            <p key={promo.code} className="mt-2 flex items-center justify-between gap-4 text-sm motion-safe:animate-swap">
              <span className="font-medium tracking-wide">{promo.code}</span>
              <button
                type="button"
                onClick={() => {
                  setPromo(null);
                  setPromoInput("");
                }}
                className={linkStyles.default}
              >
                Quitar
              </button>
            </p>
          ) : (
            <div className="mt-2 flex gap-2">
              <input
                id="promo-input"
                value={promoInput}
                onChange={(event) => setPromoInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyPromo();
                  }
                }}
                autoComplete="off"
                aria-invalid={promoMessage ? true : undefined}
                aria-describedby={promoMessage ? "promo-error" : undefined}
                className={`${input} min-w-0 flex-1 uppercase placeholder:normal-case`}
                placeholder="Escríbelo aquí"
              />
              <button type="button" onClick={applyPromo} disabled={checkingPromo || !promoInput.trim()} className={buttonStyles.secondary}>
                {checkingPromo ? "…" : "Aplicar"}
              </button>
            </div>
          )}
          {promoMessage && (
            <p id="promo-error" className="mt-2 text-sm text-danger">
              {promoMessage}
            </p>
          )}
        </div>

      </aside>
    </form>
  );
}
