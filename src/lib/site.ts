// Dirección pública de la tienda, sin barra al final. Sale de APP_BASE_URL:
// http://localhost:3000 en desarrollo y https://<proyecto>.vercel.app en producción.
// La usan el mapa del sitio, robots.txt y los datos que leen los buscadores.
export const siteUrl = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Lo que tarda en llegar un pedido después de pagarlo, en días calendario. Lo que está en stock sale de la
// bodega: llega rápido a Medellín y el área metropolitana, y al resto del país según la transportadora.
// Lo demás tarda más. Al cliente solo se le dice el plazo, nunca por qué tarda más.
// Ya incluyen 3 a 4 días de margen sobre lo que tarda el envío (antes: 2 a 3 en stock y 12 a 15 lo demás).
export const deliveryDays = { min: 15, max: 19 };
export const stockDeliveryDays = { min: 5, max: 7 };
export const stockArrival = `en ${stockDeliveryDays.min} a ${stockDeliveryDays.max} días a Medellín y el área metropolitana, y al resto del país según la transportadora`;

// Para los textos que no saben qué perfumes del pedido están en stock: el pedido, los términos y el correo.
// Si un pedido trae de los dos, se manda en dos envíos.
export const deliveryText = `Lo que está en stock llega ${stockArrival}. Lo demás llega en unos ${deliveryDays.max} días; si tu pedido trae de los dos, te lo enviamos en dos partes para que no esperes.`;

// "21 – 24 diciembre" o "29 diciembre – 2 enero": cuándo llegaría un pedido pagado hoy (días calendario, hora de Colombia).
export function deliveryRange(days = deliveryDays, from = new Date()) {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(from).split("-").map(Number);
  const on = (offset: number) => new Date(Date.UTC(year, month - 1, day + offset));
  const [first, last] = [on(days.min), on(days.max)];
  const monthOf = (date: Date) => new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long" }).format(date);
  return first.getUTCMonth() === last.getUTCMonth()
    ? `${first.getUTCDate()} – ${last.getUTCDate()} ${monthOf(last)}`
    : `${first.getUTCDate()} ${monthOf(first)} – ${last.getUTCDate()} ${monthOf(last)}`;
}

// La fecha de entrega del checkout. local: Medellín o el área metropolitana; city: si ya eligió ciudad.
// Cada renglón es un envío. Si el pedido trae de los dos, lo que está en stock sale aparte, más rápido.
export function arrivalDates(inStock: number, total: number, local: boolean, city: boolean, from = new Date()): { value: string; note?: string }[] {
  const fast = !city ? "Elige tu ciudad" : local ? deliveryRange(stockDeliveryDays, from) : "Según la transportadora";
  const slow = deliveryRange(deliveryDays, from);
  if (inStock === 0) return [{ value: slow }];
  if (inStock === total) return [{ value: fast }];
  return [
    { value: fast, note: "Lo que está en stock" },
    { value: slow, note: "Lo demás, en otro envío" },
  ];
}

// Convierte una ruta ("/producto/x") o la dirección de una foto en una dirección completa.
export const absoluteUrl = (path: string) => (path.startsWith("http") ? path : `${siteUrl}${path}`);
