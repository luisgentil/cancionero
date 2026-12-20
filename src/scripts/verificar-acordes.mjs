#!/usr/bin/env node
// Compara los acordes de las canciones actuales (.md) con una conversión NUEVA y correcta
// de los HTML originales, y repara el error "se perdió el acorde menor" (mi -> E en vez de Em).
//
// Pasos:
//   1) node src/scripts/migrar.mjs --input <carpeta-html-antiguos> --index <cantos-de-misa.html> --out <tmp>
//   2) node src/scripts/corregir-acordes.mjs <tmp>
//   3) node src/scripts/verificar-acordes.mjs <tmp> src/content/canciones            (informe)
//      node src/scripts/verificar-acordes.mjs <tmp> src/content/canciones --fix      (repara)
//
// --fix SOLO cambia un acorde cuando el actual es exactamente "el correcto sin su 'm'"
// (el error conocido). Cualquier otra diferencia (retoques tuyos a mano) se informa y no se toca.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const fix = args.includes('--fix');
const [dirNueva, dirActual] = args.filter(a => !a.startsWith('--'));
if (!dirNueva || !dirActual) { console.error('Uso: verificar-acordes.mjs <carpeta-nueva> <carpeta-actual> [--fix]'); process.exit(1); }

const cuerpo = txt => { const l = txt.split(/\r?\n/); let g = 0, i = 0; for (; i < l.length; i++) if (l[i].trim() === '---' && ++g === 2) { i++; break; } return { cabecera: g === 2 ? i : 0, lineas: l }; };
const acordesDe = lineas => lineas.flatMap(l => [...l.matchAll(/\[([^\]]+)\]/g)].map(m => m[1]));
// El error conocido: la versión mal convertida pierde la "m" de la raíz ("Em7" -> "E7", "Am" -> "A")
const sinMenor = ac => ac.replace(/^([A-G][#b]?)m(?!aj)/, '$1');

let revisados = 0, conErrores = 0, corregidos = 0, manuales = [];
for (const f of fs.readdirSync(dirNueva).filter(x => x.endsWith('.md')).sort()) {
  const rutaAct = path.join(dirActual, f);
  if (!fs.existsSync(rutaAct)) { manuales.push(`${f}: no existe en la carpeta actual`); continue; }
  revisados++;
  const txtAct = fs.readFileSync(rutaAct, 'utf8');
  const eol = txtAct.includes('\r\n') ? '\r\n' : '\n';
  const nueva = cuerpo(fs.readFileSync(path.join(dirNueva, f), 'utf8'));
  const actual = cuerpo(txtAct);
  const esperados = acordesDe(nueva.lineas.slice(nueva.cabecera));
  const actuales = acordesDe(actual.lineas.slice(actual.cabecera));

  // Alineación (subsecuencia común más larga): empareja cada acorde actual con su acorde esperado
  // aunque hayas añadido o quitado algún acorde a mano. Dos acordes "casan" si son iguales o si el
  // actual es el esperado sin su 'm' (el error conocido).
  const casa = (a, e) => a === e || a === sinMenor(e);
  const n = actuales.length, m = esperados.length;
  const tabla = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let a = n - 1; a >= 0; a--) for (let e = m - 1; e >= 0; e--)
    tabla[a][e] = casa(actuales[a], esperados[e]) ? tabla[a + 1][e + 1] + 1 : Math.max(tabla[a + 1][e], tabla[a][e + 1]);
  const mapa = new Map(); // índice del acorde actual -> acorde correcto
  for (let a = 0, e = 0; a < n && e < m;) {
    if (casa(actuales[a], esperados[e]) && tabla[a][e] === tabla[a + 1][e + 1] + 1) { if (actuales[a] !== esperados[e]) mapa.set(a, esperados[e]); a++; e++; }
    else if (tabla[a + 1][e] >= tabla[a][e + 1]) a++; else e++;
  }
  const arreglables = [...mapa].map(([i, esperado]) => ({ i, esperado, actual: actuales[i] }));
  if (arreglables.length) conErrores++;
  const distinto = n !== m || tabla[0][0] !== n;
  if (arreglables.length || distinto) console.log(`${f}: ${arreglables.length} con el error conocido` + (distinto ? ` (el .md tiene ${n} acordes y el original ${m}: retoques tuyos; revisa lo corregido)` : ''));
  if (distinto) manuales.push(`${f}: ${n} acordes en el .md frente a ${m} en el original. Alineados ${tabla[0][0]}; corregidos ${arreglables.length}`);

  if (fix && arreglables.length) {
    let k = 0;
    for (let n2 = actual.cabecera; n2 < actual.lineas.length; n2++) {
      actual.lineas[n2] = actual.lineas[n2].replace(/\[([^\]]+)\]/g, (todo) => { const nuevo2 = mapa.get(k++); return nuevo2 ? `[${nuevo2}]` : todo; });
    }
    fs.writeFileSync(rutaAct, actual.lineas.join(eol));
    corregidos += arreglables.length;
  }
}
console.log(`\nRevisadas: ${revisados} canciones. Con diferencias: ${conErrores}.` + (fix ? ` Acordes corregidos: ${corregidos}.` : ' (Sin --fix: no se ha modificado nada.)'));
if (manuales.length) { console.log('\nPara revisar a mano:'); manuales.forEach(m => console.log('  - ' + m)); }
