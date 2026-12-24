import { getCollection } from 'astro:content';

// /cancionero/canciones.json: todas las canciones, para la página «Preparar celebración».
export async function GET() {
  const canciones = await getCollection('canciones');
  const datos = canciones.map(c => ({
    id: c.id,
    titulo: c.data.titulo ?? c.id,
    autor: c.data.autor ?? '',
    tono: c.data.tono ?? '',
    numero: c.data.numeroPapel ?? '',
    // mismo arreglo que en la página de cada canción (espacios tras los acordes)
    letra: c.body.trim().replace(/(?<=\S)\[([^\]]+)\]( +)(?=\S)/g, '$2[$1]'),
  }));
  return new Response(JSON.stringify(datos), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
