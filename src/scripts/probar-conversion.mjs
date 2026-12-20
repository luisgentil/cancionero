#!/usr/bin/env node
// Prueba automática de la conversión de acordes. Ejecutar tras tocar migrar.mjs o corregir-acordes.mjs:
//   node src/scripts/probar-conversion.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const aqui = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
// [acorde en el HTML antiguo, acorde esperado en ChordPro]
const casos = [
  ['DO', 'C'], ['RE', 'D'], ['MI', 'E'], ['FA', 'F'], ['SOL', 'G'], ['LA', 'A'], ['SI', 'B'],
  ['do', 'Cm'], ['re', 'Dm'], ['mi', 'Em'], ['fa', 'Fm'], ['sol', 'Gm'], ['la', 'Am'], ['si', 'Bm'],
  ['lam', 'Am'], ['Lam', 'Am'], ['Mim', 'Em'], ['rem', 'Dm'], ['REm', 'Dm'], ['fa#m', 'F#m'], ['FA#', 'F#'],
  ['SOL7', 'G7'], ['SI7', 'B7'], ['mi7', 'E7'], ['re7', 'D7'], ['la7', 'A7'], ['si7', 'B7'], ['mim7', 'Em7'], ['LAm7', 'Am7'], ['lam7', 'Am7'],
  ['DOsus4', 'Csus4'], ['SIb', 'Bb'], ['sib', 'Bbm'],
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prueba-acordes-'));
const entrada = path.join(tmp, 'html'), salida = path.join(tmp, 'md');
fs.mkdirSync(entrada);
// Cada caso en su propia pareja de líneas: acorde sobre la letra "x"
const pre = casos.map(([a]) => `${a}\nx`).join('\n');
fs.writeFileSync(path.join(entrada, 'prueba.html'), `<h1>Prueba</h1><h4>Autor: a</h4><pre>${pre}</pre>`);
execFileSync('node', [path.join(aqui, 'migrar.mjs'), '--input', entrada, '--out', salida], { stdio: 'pipe' });
const md = fs.readFileSync(path.join(salida, 'prueba.md'), 'utf8').split('\n').filter(l => /\[/.test(l));
let mal = 0;
casos.forEach(([antes, despues], i) => {
  const obtenido = (md[i] || '').match(/\[([^\]]+)\]/)?.[1];
  if (obtenido !== despues) { mal++; console.log(`✗ ${antes}: esperado ${despues}, obtenido ${obtenido}`); }
});
console.log(mal ? `\n${mal} casos fallan.` : `✓ ${casos.length} casos correctos.`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(mal ? 1 : 0);
