// Convierte a ChordPro las líneas de acordes que la migración dejó sin convertir
// (notaciones como "SOL +7", "DO - 7", "SI7-", "Rem-SOL-DO", "LA aum", "DO add9", "RE(/#FA)").
//
// Reglas (confirmadas por el autor):
//   "X +7" / "X - 7" / "X -7"  -> X X7   (se repite el acorde anterior con 7)
//   "+7" al inicio de línea     -> último acorde de la línea de acordes anterior, con 7
//   guion entre acordes o tras un 7 ("Rem-SOL-DO", "SI7-")  -> sólo separa: se quita
//   "aum"                       -> se elimina
//   "X 7", "X add9", "X sus4"   -> X7, Xadd9, Xsus4
//   "RE(/#FA)"                  -> D/F#
//   "Intro: SOL lam ..."        -> {comment: Intro: G Am ...}
//
// Uso: node src/scripts/corregir-acordes.mjs [carpeta] [--dry-run]
// Es idempotente: las líneas ya convertidas contienen corchetes y se ignoran.
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const dir = args.find(a => !a.startsWith('--')) ?? 'src/content/canciones';

const NOTAS = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
const NOMBRES = Object.keys(NOTAS).sort((a, b) => b.length - a.length).join('|');
const EXT = '7|9|11|13|6|sus2|sus4|dim|maj7|add9';
const CHORD = new RegExp(`^(${NOMBRES})(#|b)?(m)?(${EXT})?$`, 'i');
const CHORD_BAJO = new RegExp(`^(${NOMBRES})(#|b)?(m)?(${EXT})?\\(/([#b]?)(${NOMBRES})([#b]?)\\)$`, 'i');
const SEP = new Set(['/', '-', '–', '(', ')', '*']);

const limpiar = t => t.replace(/^\(+|\)+$/g, '');
const esAcorde = t => CHORD.test(limpiar(t)) || CHORD_BAJO.test(t);

// Convención del cancionero antiguo: nota en minúsculas SIN extensión = menor ("mi" = Em, "la" = Am);
// MAYÚSCULAS = mayor ("DO", "SOL7"); minúscula + 7 ("la7", "si7") = dominante, mayor con séptima (A7, B7);
// tras una "m" explícita ("lam", "mim7") es menor.
const esMenor = (nota, m, ext) => !!m || (nota === nota.toLowerCase() && !ext);

function traducir(t) {
  const b = t.match(CHORD_BAJO);
  if (b) {
    const alt = b[5] || b[7] || '';
    return `${NOTAS[b[1].toLowerCase()]}${b[2] || ''}${esMenor(b[1], b[3], b[4]) ? 'm' : ''}${b[4] || ''}/${NOTAS[b[6].toLowerCase()]}${alt}`;
  }
  const m = limpiar(t).match(CHORD);
  return `${NOTAS[m[1].toLowerCase()]}${m[2] || ''}${esMenor(m[1], m[3], m[4]) ? 'm' : ''}${m[4] || ''}`;
}

const tokens = l => l.split(/\s+/).filter(Boolean).filter(t => !SEP.has(t));
const esLineaAcordes = l => { const t = tokens(l); return t.length > 0 && t.every(esAcorde); };
const hayMayusculas = l => tokens(l).some(t => new RegExp(`^(${NOMBRES})`).test(t) && t === t.toUpperCase() || /^(SOL|DO|RE|MI|FA|LA|SI)/.test(t));

// Reescribe una línea candidata; devuelve null si no es (o no se puede dejar como) línea de acordes
function normalizar(linea, ultimoAcorde) {
  let l = linea.replace(/\bDOL\b/g, 'DO'); // errata detectada en te_seguire.md
  l = l.replace(/\s[–—]\s/g, '   ');
  l = l.replace(/\s+aum\b/gi, '');
  // "X +7", "X - 7", "X -7" -> "X X7"
  l = l.replace(/(\S+)(\s+)[+-]\s?7(?=\s|$)/g, (_, a, esp) => {
    const base = a.replace(/7$/, '');
    return CHORD.test(limpiar(a)) ? `${a}${esp}${base}7` : _;
  });
  // "+7" al principio de línea
  if (/^\s*\+7(\s|$)/.test(l) && ultimoAcorde) l = l.replace(/\+7/, ultimoAcorde.replace(/7$/, '') + '7');
  // "X 7", "X add9", "X sus4" -> acorde unido
  l = l.replace(new RegExp(`\\b((?:${NOMBRES})(?:#|b)?m?)\\s+(7|add9|sus4)\\b`, 'gi'), '$1$2');
  // guiones entre acordes o tras un 7: "Rem-SOL-DO", "SI7-", "LA-FA#7"
  l = l.replace(/(?<=[A-Za-z0-9#])-(?=[A-Za-z]|\s|$)/g, ' ');
  return esLineaAcordes(l) ? l : null;
}

function posiciones(l) {
  const res = []; let cur = 0;
  for (const t of l.split(/\s+/).filter(Boolean)) {
    const col = l.indexOf(t, cur); cur = col + t.length;
    if (!SEP.has(t)) res.push([col, t]);
  }
  return res;
}
function fusionar(acordes, letra) {
  const pos = posiciones(acordes);
  const dentro = pos.filter(([c]) => c < letra.length).sort((a, b) => b[0] - a[0]);
  const fuera = pos.filter(([c]) => c >= letra.length);
  let r = letra;
  for (const [c, t] of dentro) r = r.slice(0, c) + `[${traducir(t)}]` + r.slice(c);
  if (fuera.length) r += ' ' + fuera.map(([, t]) => `[${traducir(t)}]`).join('');
  return r;
}

let totalLineas = 0, totalArchivos = 0;
for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.md'))) {
  const ruta = path.join(dir, f);
  const raw = fs.readFileSync(ruta, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lineas = raw.split(/\r?\n/);
  // el cuerpo empieza tras el segundo '---'
  let ini = 0, guiones = 0;
  for (let i = 0; i < lineas.length; i++) if (lineas[i].trim() === '---' && ++guiones === 2) { ini = i + 1; break; }

  const out = lineas.slice(0, ini);
  let ultimo = null, cambios = [];
  for (let i = ini; i < lineas.length; i++) {
    const l = lineas[i];
    const an = l.match(/^\s*\{\s*(?!comment\b|c\s*:)([^{}:]+?)\s*\}\s*$/i);
    if (an) { const nuevo = `{comment: ${an[1]}}`; out.push(nuevo); cambios.push([l.trim(), nuevo]); continue; }
    if (l.includes('[') || l.includes('{') || l.trim() === '') { out.push(l); continue; }

    // "Intro: SOL lam RE7 SOL (x2)"
    const unirExt = x => x.replace(new RegExp(`\\b((?:${NOMBRES})(?:#|b)?m?)\\s+(7|add9|sus4)\\b`, 'gi'), '$1$2');
    const mi = unirExt(l).match(/^(\s*)(intro|final|puente|estribillo|interludio)\s*:\s*(.+)$/i);
    if (mi && tokens(mi[3]).filter(t => !/^\(?x\d+\)?$/i.test(t)).every(esAcorde) && hayMayusculas(mi[3])) {
      const nuevo = `{comment: ${mi[2][0].toUpperCase()}${mi[2].slice(1).toLowerCase()}: ` +
        mi[3].trim().split(/\s+/).map(t => (SEP.has(t) || /^\(?x\d+\)?$/i.test(t)) ? t : traducir(t)).join(' ') + '}';
      out.push(nuevo); cambios.push([l.trim(), nuevo]); continue;
    }

    const n = normalizar(l, ultimo);
    // Sólo se toca si la línea cambia al normalizarla y lleva algún acorde en mayúsculas
    // (evita convertir letras como "la la la")
    if (n === null || (n === l && !/\(\//.test(l)) || !(hayMayusculas(n) || /\(\//.test(n))) { out.push(l); continue; }

    const sig = lineas[i + 1];
    ultimo = tokens(n).at(-1);
    if (sig !== undefined && sig.trim() !== '' && !sig.includes('{') && !esLineaAcordes(sig) && !esLineaAcordes(normalizar(sig, ultimo) ?? '')) {
      const nuevo = fusionar(n, sig);
      out.push(nuevo); cambios.push([l.trim() + '  ⏎  ' + sig.trim(), nuevo.trim()]); i++;
    } else {
      const nuevo = `{comment: ${tokens(n).map(traducir).join(' ')}}`;
      out.push(nuevo); cambios.push([l.trim(), nuevo]);
    }
  }
  if (cambios.length) {
    totalArchivos++; totalLineas += cambios.length;
    console.log(`\n${f} (${cambios.length})`);
    cambios.forEach(([a, b]) => console.log(`  - ${a}\n  + ${b}`));
    if (!dry) fs.writeFileSync(ruta, out.join(eol));
  }
}
console.log(`\n${dry ? '[dry-run] ' : ''}${totalLineas} líneas corregidas en ${totalArchivos} archivos.`);
