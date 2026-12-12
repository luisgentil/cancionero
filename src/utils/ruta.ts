// Antepone la ruta base del sitio (p. ej. "/cancionero") a las rutas que empiezan por "/".
// La base se define en astro.config.mjs (variable BASE).
export function ruta(p: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return p.startsWith('/') && !p.startsWith('//') ? base + p : p;
}
