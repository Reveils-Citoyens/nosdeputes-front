#!/usr/bin/env node
/**
 * Extrait le plan de l'hémicycle publié par l'Assemblée nationale
 * (https://www.assemblee-nationale.fr/dyn/vos-deputes/hemicycle) : un chemin
 * SVG par place, `id="p<numéro>"`, le numéro étant le `placeHemicycle` des
 * données ouvertes de l'AN.
 *
 * Écrit components/home/hero/planAN.ts : le centre de chaque place, ramené
 * dans le repère « plan » de geometrie.ts (centre de l'arc en (500, 490),
 * rang extérieur à 480), triées de gauche à droite.
 *
 * Usage : node scripts/extraire_plan_hemicycle.mjs [fichier.html]
 * Sans argument, la page est téléchargée.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const URL_PLAN = "https://www.assemblee-nationale.fr/dyn/vos-deputes/hemicycle";
const SORTIE = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../components/home/hero/planAN.ts");

/** Centre et rayon extérieur de l'arc dans le repère de l'AN (ajustés sur le rang extérieur). */
const CENTRE_AN = { x: 422.5, y: 415 };
const RAYON_AN = 395;
/** Repère plan de geometrie.ts. */
const CX = 500;
const CY = 490;
const R1 = 480;

const html = process.argv[2] ? await readFile(process.argv[2], "utf8") : await (await fetch(URL_PLAN)).text();

const places = [...html.matchAll(/<path[^>]*?\sd="([^"]+)"[^>]*?class="place"[^>]*?id="p(\d+)"/gs)].map((m) => ({
  numero: Number(m[2]),
  d: m[1],
}));
if (places.length < 570) throw new Error(`Plan illisible : ${places.length} places trouvées`);

/** Extrémités des segments d'un chemin SVG (suffisant pour la boîte d'une place). */
function extremites(d) {
  const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const jetons = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g);
  const points = [];
  let x = 0, y = 0, sx = 0, sy = 0, cmd = "M";
  for (let i = 0; i < jetons.length; ) {
    if (/[a-z]/i.test(jetons[i])) cmd = jetons[i++];
    const C = cmd.toUpperCase();
    const rel = cmd !== C;
    if (C === "Z") {
      x = sx;
      y = sy;
      continue;
    }
    const a = jetons.slice(i, i + ARGS[C]).map(Number);
    i += ARGS[C];
    if (C === "H") x = rel ? x + a[0] : a[0];
    else if (C === "V") y = rel ? y + a[0] : a[0];
    else {
      x = rel ? x + a.at(-2) : a.at(-2);
      y = rel ? y + a.at(-1) : a.at(-1);
    }
    if (C === "M") {
      sx = x;
      sy = y;
      cmd = rel ? "l" : "L";
    }
    points.push([x, y]);
  }
  return points;
}

const echelle = R1 / RAYON_AN;
const plan = places
  .map(({ numero, d }) => {
    const p = extremites(d);
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const y = (Math.min(...ys) + Math.max(...ys)) / 2;
    // Arrondi avant le tri : l'ordre reste celui des valeurs écrites.
    const arrondi = (v) => Math.round(v * 10) / 10;
    return { numero, x: arrondi(CX + (x - CENTRE_AN.x) * echelle), y: arrondi(CY + (y - CENTRE_AN.y) * echelle) };
  })
  // Gauche → droite : angle depuis le centre de l'arc, π à gauche. Les bancs
  // latéraux passent sous le centre : à gauche, l'angle dépasse π au lieu de
  // retomber à -π.
  .sort((a, b) => angle(b) - angle(a));

function angle(p) {
  const a = Math.atan2(CY - p.y, p.x - CX);
  return a < -Math.PI / 2 ? a + 2 * Math.PI : a;
}

const lignes = plan.map((p) => `  [${p.numero}, ${p.x.toFixed(1)}, ${p.y.toFixed(1)}],`).join("\n");
await writeFile(
  SORTIE,
  `/**
 * Plan de l'hémicycle de l'Assemblée nationale : [numéro de place, x, y] dans
 * le repère plan de geometrie.ts, de gauche à droite. Le numéro est le
 * \`placeHemicycle\` des données de l'AN.
 *
 * Généré par scripts/extraire_plan_hemicycle.mjs depuis
 * ${URL_PLAN} — ne pas modifier à la main.
 */
export const PLAN_AN: readonly (readonly [number, number, number])[] = [
${lignes}
];
`
);
console.log(`${plan.length} places écrites dans ${path.relative(process.cwd(), SORTIE)}`);
