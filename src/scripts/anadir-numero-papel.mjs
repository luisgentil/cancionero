#!/usr/bin/env node
/**
 * Añade la propiedad  numeroPapel: ""  al frontmatter de todos los .md de una carpeta.
 *
 * Uso (desde la raíz del proyecto):
 *   node scripts/anadir-numero-papel.mjs                      -> src/content/canciones
 *   node scripts/anadir-numero-papel.mjs ruta/a/otra/carpeta
 *   node scripts/anadir-numero-papel.mjs --dry-run            -> solo muestra qué haría, sin escribir
 *
 * - No toca los ficheros que ya tienen numeroPapel (se puede ejecutar varias veces).
 * - Conserva el tipo de salto de línea de cada fichero (Windows \r\n o Unix \n) y no modifica la letra.
 * - La propiedad se añade al final del frontmatter.
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const carpeta = args.find(a => !a.startsWith('--')) ?? './src/content/canciones';
const LINEA = 'numeroPapel: ""';

function archivosMd(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return archivosMd(ruta);
    return e.name.toLowerCase().endsWith('.md') ? [ruta] : [];
  });
}

if (!fs.existsSync(carpeta)) {
  console.error(`No existe la carpeta: ${carpeta}`);
  process.exit(1);
}

const resumen = { modificados: [], yaTenian: [], sinFrontmatter: [] };

for (const ruta of archivosMd(carpeta).sort()) {
  const texto = fs.readFileSync(ruta, 'utf-8');
  const eol = texto.includes('\r\n') ? '\r\n' : '\n';

  // Frontmatter: desde el "---" inicial (con BOM opcional) hasta el "---" de cierre
  const m = texto.match(/^(﻿?---\r?\n[\s\S]*?)(\r?\n---)(?=\r?\n|$)/);
  if (!m) {
    resumen.sinFrontmatter.push(ruta);
    continue;
  }
  if (/^numeroPapel\s*:/m.test(m[1])) {
    resumen.yaTenian.push(ruta);
    continue;
  }

  const nuevo = texto.slice(0, m[1].length) + eol + LINEA + texto.slice(m[1].length);
  if (!dryRun) fs.writeFileSync(ruta, nuevo, 'utf-8');
  resumen.modificados.push(ruta);
}

const verbo = dryRun ? 'Se modificarían' : 'Modificados';
console.log(`${dryRun ? '[SIMULACIÓN, no se ha escrito nada]\n' : ''}Carpeta: ${carpeta}`);
console.log(`${verbo}: ${resumen.modificados.length}`);
console.log(`Ya tenían numeroPapel: ${resumen.yaTenian.length}`);
if (resumen.sinFrontmatter.length) {
  console.log(`Sin frontmatter (no se tocan): ${resumen.sinFrontmatter.length}`);
  for (const r of resumen.sinFrontmatter) console.log(`  - ${r}`);
}
