// Lógica compartida para mostrar canciones con acordes (transposición y notación).
// La usa la página «Preparar celebración». La página de cada canción conserva su propio código.
import { ChordProParser, HtmlDivFormatter } from 'chordsheetjs';

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export function transponerTono(tono, semitonos) {
  if (!tono) return '';
  const match = tono.match(/^([A-G])(#|b)?(.*)$/);
  if (!match) return tono;
  const [, letra, alteracion, sufijo] = match;
  const raiz = letra + (alteracion || '');
  const escala = alteracion === 'b' ? NOTES_FLAT : NOTES_SHARP;
  let indice = escala.indexOf(raiz);
  if (indice === -1) indice = NOTES_SHARP.indexOf(raiz);
  if (indice === -1) return tono;
  return escala[(((indice + semitonos) % 12) + 12) % 12] + sufijo;
}

// Notación en solfeo (sólo al mostrar): C -> DO, Am -> lam, F#m7/C# -> fa#m7/DO#
const SOLFEO = { C: 'DO', D: 'RE', E: 'MI', F: 'FA', G: 'SOL', A: 'LA', B: 'SI' };
export function aSolfeo(acorde) {
  const m = acorde.match(/^([A-G])([#b]?)(.*?)(?:\/([A-G])([#b]?))?$/);
  if (!m) return acorde;
  const [, nota, alt, sufijo, bajo, altBajo] = m;
  const menor = /^m(?!aj)/.test(sufijo);
  const raiz = menor ? SOLFEO[nota].toLowerCase() : SOLFEO[nota];
  return raiz + alt + sufijo + (bajo ? '/' + SOLFEO[bajo] + (altBajo || '') : '');
}
export const convertirTono = (tono, semitonos, solfeo) => {
  const t = transponerTono(tono, semitonos);
  return solfeo && t ? aSolfeo(t) : t;
};

const parser = new ChordProParser();
const formatter = new HtmlDivFormatter();

// Dibuja la letra con acordes dentro de `contenedor`
export function dibujar(contenedor, letra, semitonos, solfeo) {
  contenedor.innerHTML = formatter.format(parser.parse(letra).transpose(semitonos));
  if (solfeo) {
    contenedor.querySelectorAll('.chord').forEach(el => {
      const t = el.textContent.trim();
      if (t) el.textContent = aSolfeo(t);
    });
  }
}

// Preferencias compartidas con la página de cada canción (localStorage puede estar bloqueado)
export function leerPref(clave) { try { return localStorage.getItem(clave); } catch { return null; } }
export function guardarPref(clave, valor) { try { localStorage.setItem(clave, valor); } catch {} }
