// Dirección pública de la tienda, sin barra al final. Sale de APP_BASE_URL:
// http://localhost:3000 en desarrollo y https://<proyecto>.vercel.app en producción.
// La usan el mapa del sitio, robots.txt y los datos que leen los buscadores.
export const siteUrl = (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

// Lo que tarda en llegar un pedido después de pagarlo, en días calendario. Lo que está en stock sale de la
// bodega: llega rápido a Medellín y el área metropolitana, y al resto del país según la transportadora.
// Lo demás tarda más. Al cliente solo se le dice el plazo, nunca por qué tarda más.
export const deliveryDays = { min: 12, max: 15 };
export const stockDeliveryDays = { min: 2, max: 3 };
export const stockArrival = `en ${stockDeliveryDays.min} a ${stockDeliveryDays.max} días a Medellín y el área metropolitana, y al resto del país según la transportadora`;

// Para los textos que no saben qué perfumes del pedido están en stock: el pedido, los términos y el correo.
// Si un pedido trae de los dos, se manda en dos envíos.
export const deliveryText = `Lo que está en stock llega ${stockArrival}. Lo demás llega en unos ${deliveryDays.max} días; si tu pedido trae de los dos, te lo enviamos en dos partes para que no esperes.`;

// "entre el 5 y el 8 de noviembre": cuándo llegaría un pedido pagado hoy (días calendario, hora de Colombia).
export function deliveryWindow(days = deliveryDays, from = new Date()) {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(from).split("-").map(Number);
  const on = (days: number) => new Date(Date.UTC(year, month - 1, day + days));
  const part = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", ...options }).format(date);
  const [first, last] = [on(days.min), on(days.max)];
  return first.getUTCMonth() === last.getUTCMonth()
    ? `entre el ${part(first, { day: "numeric" })} y el ${part(last, { day: "numeric", month: "long" })}`
    : `entre el ${part(first, { day: "numeric", month: "long" })} y el ${part(last, { day: "numeric", month: "long" })}`;
}

// Cuándo llegaría un pedido pagado hoy, para el checkout. local: Medellín o el área metropolitana.
// Lo que está en stock va rápido; si el pedido trae de los dos, lo demás sale en otro envío.
export function arrivalText(inStock: number, total: number, local: boolean, from = new Date()) {
  const fast = local ? `llegaría ${deliveryWindow(stockDeliveryDays, from)}` : `llega ${stockArrival}`;
  const slow = deliveryWindow(deliveryDays, from);
  if (inStock === 0) return `Si pagas hoy, tu pedido llegaría ${slow}.`;
  if (inStock < total) return `Lo que está en stock ${fast}. Lo demás llegaría ${slow}, en otro envío.`;
  return local ? `Si pagas hoy, tu pedido ${fast}.` : `Tu pedido está en stock: ${fast}.`;
}

// Convierte una ruta ("/producto/x") o la dirección de una foto en una dirección completa.
export const absoluteUrl = (path: string) => (path.startsWith("http") ? path : `${siteUrl}${path}`);
