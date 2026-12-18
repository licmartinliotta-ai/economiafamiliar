// Interpretación simple de un mensaje de gasto: "45000 nafta ypf visa", "9,99 usd netflix".
// Es una sugerencia: nada se confirma sin el usuario (regla 1).

export type Interpretado = {
  importe: number;
  moneda: "ARS" | "USD" | "EUR";
  comercio: string;
  motivo: string;
  categoria_id: string | null;
  medio_pago_id: string | null;
};
type Categoria = { id: string; nombre: string; alias: string[] };
type Medio = { id: string; alias: string; emisor: string | null; red: string | null };

const normal = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function aNumero(t: string): number | null {
  let s = t.replace(/[$\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function interpretarGasto(texto: string, categorias: Categoria[], medios: Medio[]): Interpretado | null {
  const palabras = texto.trim().split(/\s+/);
  let importe: number | null = null;
  let moneda: Interpretado["moneda"] = "ARS";
  const resto: string[] = [];
  for (const w of palabras) {
    const n = normal(w);
    if (importe == null) {
      const mk = n.match(/^(\d[\d.,]*)k$/);
      const v = mk ? (aNumero(mk[1]) ?? 0) * 1000 : aNumero(w);
      if (v) {
        importe = v;
        continue;
      }
    }
    if (["usd", "u$s", "us$", "dolares", "dolar", "dls"].includes(n)) moneda = "USD";
    else if (["eur", "euros", "euro"].includes(n)) moneda = "EUR";
    else if (["ars", "pesos", "$"].includes(n)) moneda = "ARS";
    else resto.push(w);
  }
  if (importe == null) return null;

  // Medio de pago: alias, emisor o red que aparezca en el texto.
  let medio_pago_id: string | null = null;
  const usadas = new Set<string>();
  for (const m of medios) {
    const claves = [m.alias, m.emisor, m.red].filter(Boolean).map((x) => normal(x!));
    const hit = resto.filter((w) => claves.some((k) => k.split(/\s+/).includes(normal(w)) || normal(w) === k));
    if (hit.length > (medio_pago_id ? 1 : 0)) {
      medio_pago_id = m.id;
      hit.forEach((h) => usadas.add(h));
    }
  }
  const atajos: Record<string, string[]> = { mp: ["mercado pago", "mercadopago"], efectivo: ["efectivo"] };
  if (!medio_pago_id) {
    for (const w of resto) {
      const opciones = atajos[normal(w)];
      const m = opciones && medios.find((m) => opciones.some((o) => normal(m.alias).includes(o)));
      if (m) {
        medio_pago_id = m.id;
        usadas.add(w);
      }
    }
  }
  const libres = resto.filter((w) => !usadas.has(w));

  // Categoría: la palabra más larga que coincida con un nombre o alias.
  let categoria_id: string | null = null;
  let mejor = 0;
  const usadaCat = new Set<string>();
  for (const c of categorias) {
    for (const a of [c.nombre, ...c.alias]) {
      const k = normal(a);
      const w = libres.find((w) => normal(w) === k || (k.length >= 4 && normal(w).startsWith(k)));
      if (w && k.length > mejor) {
        mejor = k.length;
        categoria_id = c.id;
        usadaCat.clear();
        usadaCat.add(w);
      }
    }
  }
  const sinCat = libres.filter((w) => !usadaCat.has(w));
  // Sin otras palabras, la que dio la categoría suele ser el comercio ("netflix").
  const comercio = (sinCat.length ? sinCat : [...usadaCat]).map((w) => w.toUpperCase()).join(" ");
  return {
    importe,
    moneda,
    comercio,
    motivo: [...usadaCat].join(" "),
    categoria_id,
    medio_pago_id,
  };
}
