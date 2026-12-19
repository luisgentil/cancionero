import { getCollection } from 'astro:content';
import { slugify } from '../utils/slugify';
import { ruta } from '../utils/ruta';

// sitemap.xml generado en cada build. Se publica en /cancionero/sitemap.xml
export async function GET(context) {
  const canciones = await getCollection('canciones');
  const posts = await getCollection('posts');

  const urls = new Map(); // ruta -> lastmod (YYYY-MM-DD) | undefined
  const añadir = (p, fecha) => { if (!urls.has(p)) urls.set(p, fecha ? fecha.toISOString().slice(0, 10) : undefined); };

  for (const p of ['/', '/canciones/', '/autores/', '/temas/', '/secciones/', '/buscar/', '/blog/', '/about/', '/tags/', '/celebracion/']) añadir(p);

  for (const c of canciones) {
    añadir(`/canciones/${c.id}/`, c.data.fecha);
    if (c.data.autor) añadir(`/autores/${slugify(c.data.autor)}/`);
    for (const t of c.data.palabrasClave ?? []) añadir(`/temas/${slugify(t)}/`);
    for (const s of c.data.seccion ?? []) añadir(`/secciones/${slugify(s)}/`);
  }
  for (const post of posts) {
    añadir(`/posts/${post.id}/`, post.data.pubDate);
    for (const tag of post.data.tags) añadir(`/tags/${tag}/`);
  }

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cuerpo = [...urls].map(([p, fecha]) =>
    `  <url><loc>${esc(new URL(ruta(p), context.site).href)}</loc>${fecha ? `<lastmod>${fecha}</lastmod>` : ''}</url>`
  ).join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${cuerpo}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  );
}
