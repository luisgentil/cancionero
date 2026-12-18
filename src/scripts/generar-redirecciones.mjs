// Genera páginas HTML de redirección (meta refresh) para las URLs antiguas.
// Uso (desde la raíz del proyecto): node src/scripts/generar-redirecciones.mjs
// Salida: public/resources/canciones/*.html y public/resources/pages/*.html
// El sitio se publica en /cancionero/, así que al subir el contenido de `dist/` a esa carpeta de
// Neocities, estos archivos SOBRESCRIBEN las páginas antiguas (mismas URL, ahora redirigen).
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://pilgrim.neocities.org';
const DIR_CANCIONES = 'src/content/canciones';
const SALIDA = 'public';
const BASE = '/cancionero';

// Páginas de sección y otras: archivo antiguo (sin .html) -> destino nuevo
const PAGINAS = {
  'cantos-de-misa': '/secciones/',
  'cantos-misa-alfabetico': '/canciones/',
  'cantos-de-misa': '/secciones/',
  'letras': '/buscar/',
  'kairoi': '/temas/kairoi/',
  'cantos_taize': '/temas/taize/',
  'cantos-de-navidad': '/temas/navidad/',
  'misa-del-domingo': '/secciones/',
  'curso_de_guitarra': '/temas/',
  'cantoral-misa-2024-2025': '/temas/',
  'cantos_cuaresma': '/temas/cuaresma/',
  'cantos_pascua': '/temas/pascua/',
  'cantos_primera_comunion': '/temas/primera-comunion/',
  'cantos_semana_santa': '/temas/semana-santa/',
  'cantos-de-adviento': '/temas/adviento/',
  'celebracion': '/temas/',
  'esta_web': '/about/',
  'letras-cantos-misa-domingo': '/buscar/',
  'letras-primera-comunion': '/buscar/',
  // añade aquí el resto de páginas de /resources/pages/
};

function pagina(destino) {
  destino = BASE + destino.replace(BASE, '');
  const url = SITE + destino;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Redirigiendo…</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${url}">
<meta http-equiv="refresh" content="0; url=${destino}">
</head>
<body>
<p>Esta página se ha movido. <a href="${destino}">Haz clic aquí si no te redirige automáticamente</a>.</p>
</body>
</html>
`;
}

function escribir(ruta, destino) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, pagina(destino));
}

let n = 0, deducidas = 0;
const vistos = new Map();
for (const f of fs.readdirSync(DIR_CANCIONES).filter(x => x.endsWith('.md'))) {
  const id = f.replace(/\.md$/, '');
  const txt = fs.readFileSync(path.join(DIR_CANCIONES, f), 'utf8');
  const m = txt.match(/^urlAnterior:\s*"?([^"\r\n]+)"?/m);
  let antiguo = m ? path.basename(m[1].trim()) : '';
  if (!antiguo || antiguo === '.html') { antiguo = id + '.html'; deducidas++; }
  // Si dos canciones comparten URL antigua, gana la primera (se avisa)
  if (vistos.has(antiguo)) {
    console.warn(`⚠ ${antiguo} repetido (${vistos.get(antiguo)} y ${id}): para ${id} se usa ${id}.html; revisa su urlAnterior`);
    antiguo = id + '.html';
  }
  vistos.set(antiguo, id);
  // El slug nuevo es el id de Astro (nombre de archivo, normalizado a minúsculas)
  escribir(path.join(SALIDA, 'resources/canciones', antiguo), `${BASE}/canciones/${id.toLowerCase()}/`);
  n++;
}
for (const [nombre, destino] of Object.entries(PAGINAS)) {
  escribir(path.join(SALIDA, 'resources/pages', nombre + '.html'), destino);
}
console.log(`Redirecciones: ${n} canciones (${deducidas} deducidas del nombre del archivo), ${Object.keys(PAGINAS).length} páginas.`);
