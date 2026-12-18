export type CategoriaBase = { id: string; nombre: string; alias: string[]; es_esencial: boolean; es_vida_diaria: boolean };

const normal = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** Sugiere una categoría por nombre o alias que aparezca en el texto (comercio o motivo). */
export function sugerirCategoria<T extends CategoriaBase>(texto: string, categorias: T[]): T | null {
  const t = ` ${normal(texto)} `;
  if (!t.trim()) return null;
  let mejor: { c: T; largo: number } | null = null;
  for (const c of categorias) {
    for (const palabra of [c.nombre, ...c.alias]) {
      const p = normal(palabra);
      if (p.length >= 3 && (t.includes(` ${p} `) || t.includes(` ${p}`) || t.includes(p))) {
        if (!mejor || p.length > mejor.largo) mejor = { c, largo: p.length };
      }
    }
  }
  return mejor?.c ?? null;
}
