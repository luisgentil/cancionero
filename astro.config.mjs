import { defineConfig } from 'astro/config';

// Ruta base del sitio. Para publicar en la raíz de un dominio propio, pon BASE = ''.
// OJO: los enlaces internos escritos a mano en archivos .md (p. ej. [texto](/cancionero/blog/))
// llevan la base escrita; si cambias BASE, actualízalos también.
const BASE = '/cancionero';

export default defineConfig({
  site: 'https://pilgrim.neocities.org',
  base: BASE || '/',
});
