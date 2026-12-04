/**
 * Géométrie de l'hémicycle, projetée depuis la 3D de la maquette (variante D).
 *
 * Trois repères :
 * - le plan : 1000 × 500, centre de l'arc en (500, 490), où vivent les sièges ;
 * - la scène : 1440 × 820 (la maquette moins sa nav de 80 px), où le plan est
 *   posé, mis à l'échelle, basculé et vu en perspective (calcul, pas de CSS 3D) ;
 * - l'écran : le cadre VUE de la scène, en SVG, à l'échelle de la largeur.
 *
 * Les places sont celles du plan publié par l'AN (planAN.ts), repérées par
 * leur numéro : le placeHemicycle de chaque député.
 */

import { PLAN_AN } from "./planAN";

/** Places du plan de l'AN (quelques-unes restent vides). */
export const NB_SIEGES = PLAN_AN.length;

export const SCENE = {
  largeur: 1440,
  /** Maquette Figma « Hero · carousel » : 900 px moins la nav de 80. */
  hauteur: 820,
  /** Coin haut-gauche du plan dans la scène (calé sur l'arc de la maquette). */
  ox: 220,
  oy: 178,
  echelle: 1.28,
  inclinaison: 58.5,
  perspective: 4100,
  /** Origine de la perspective, dans la scène. */
  pox: 720,
  poy: 308,
  /** Écartement des sièges autour du centre de l'arc. */
  ecartement: 1.05,
  /** Diamètre d'un point à l'écran, en px. */
  point: 10,
  /** Hauteur d'un gradin, en px de plan. */
  gradin: 4,
} as const;

export type Siege = {
  /** Numéro de place AN (placeHemicycle). */
  numero: number;
  /** Coordonnées dans le plan. */
  x: number;
  y: number;
  /** Angle depuis le centre de l'arc, π à gauche, 0 à droite (un peu au-delà pour les bancs latéraux). */
  a: number;
  /** Éloignement du centre, de 0 (premier rang) à RANGS - 1 (dernier) : hauteur du gradin, cascade. */
  rang: number;
  /** Rang d'angle, 0 = extrême gauche ; égal à l'index du siège. */
  ord: number;
  /** Index du groupe, -1 pour un siège vacant. */
  g: number;
};

const RANGS = 12;
const CX = 500;
const CY = 490;

const angleDe = (x: number, y: number) => {
  const a = Math.atan2(CY - y, x - CX);
  return a < -Math.PI / 2 ? a + 2 * Math.PI : a;
};
const rayons = PLAN_AN.map(([, x, y]) => Math.hypot(x - CX, y - CY));
const R_MIN = Math.min(...rayons);
const R_MAX = Math.max(...rayons);

/** Les places du plan, de gauche à droite, sans groupe. */
const PLACES: Omit<Siege, "g">[] = PLAN_AN.map(([numero, x, y], ord) => ({
  numero,
  x,
  y,
  a: angleDe(x, y),
  rang: Math.round(((rayons[ord] - R_MIN) / (R_MAX - R_MIN)) * (RANGS - 1) * 10) / 10,
  ord,
}));

/** Index de chaque numéro de place dans le plan. */
export const INDEX_PLACE: ReadonlyMap<number, number> = new Map(PLACES.map((p) => [p.numero, p.ord]));

/**
 * Les places du plan de l'AN avec leur groupe. `groupeParSiege` : le groupe de
 * chaque place (-1 : vide), tel que l'a calculé le serveur d'après les
 * placeHemicycle. À défaut (fixture), les groupes remplissent les places de
 * gauche à droite selon leurs effectifs, et les places restantes sont vides.
 */
export function genererSieges(effectifs: number[], groupeParSiege?: readonly number[]): Siege[] {
  if (groupeParSiege && groupeParSiege.length === PLACES.length) {
    return PLACES.map((p, i) => ({ ...p, g: groupeParSiege[i] }));
  }
  let g = 0;
  let dansGroupe = 0;
  return PLACES.map((p) => {
    while (g < effectifs.length && dansGroupe >= effectifs[g]) {
      g++;
      dansGroupe = 0;
    }
    dansGroupe++;
    return { ...p, g: g < effectifs.length ? g : -1 };
  });
}

/** Position d'un siège dans le plan, après écartement. */
export function lp(x: number, y: number): { x: number; y: number } {
  return { x: CX + (x - CX) * SCENE.ecartement, y: CY + (y - CY) * SCENE.ecartement };
}

/**
 * Où apparaît, dans la scène, un point du plan soulevé de z px, et son
 * facteur de perspective (un objet plus proche paraît plus grand).
 */
export function proj(x: number, y: number, z = 0): { x: number; y: number; f: number } {
  const p = lp(x, y);
  const th = (SCENE.inclinaison * Math.PI) / 180;
  const X = p.x - CX;
  const Y = p.y - CY;
  const Y1 = Y * Math.cos(th) - z * Math.sin(th);
  const Z1 = Y * Math.sin(th) + z * Math.cos(th);
  const s = SCENE.echelle;
  const wx = SCENE.ox + CX + s * X;
  const wy = SCENE.oy + CY + s * Y1;
  const wz = s * Z1;
  const f = SCENE.perspective / Math.max(1, SCENE.perspective - wz);
  return { x: SCENE.pox + (wx - SCENE.pox) * f, y: SCENE.poy + (wy - SCENE.poy) * f, f };
}

/**
 * Inverse de proj() pour une hauteur z connue : le point du plan (après
 * écartement retiré) qui apparaît en (x, y) dans la scène.
 */
export function versPlan(x: number, y: number, z = 0): { x: number; y: number } {
  const th = (SCENE.inclinaison * Math.PI) / 180;
  const s = SCENE.echelle;
  const P = SCENE.perspective;
  const A = y - SCENE.poy;
  // wy - poy s'écrit de deux façons (perspective et bascule) : linéaire en Y.
  const K = SCENE.oy + CY - SCENE.poy;
  const Y =
    ((A * (P - s * z * Math.cos(th))) / P - K + s * z * Math.sin(th)) /
    (s * Math.cos(th) + (A * s * Math.sin(th)) / P);
  const f = P / Math.max(1, P - s * (Y * Math.sin(th) + z * Math.cos(th)));
  const X = (SCENE.pox + (x - SCENE.pox) / f - SCENE.ox - CX) / s;
  return { x: CX + X / SCENE.ecartement, y: CY + Y / SCENE.ecartement };
}

/**
 * Portée du survol dans le plan : tout point entre deux places voisines, y
 * compris dans les couloirs entre l'arc et les bancs latéraux (27,6 au plus),
 * est à moins de cette distance d'une place. Le pas entre places est de 18.
 */
const PORTEE_PLAN = 28;

/** Le point du plan tombe-t-il dans l'hémicycle : à portée d'une place ? */
export function dansHemicycle(p: { x: number; y: number }): boolean {
  const max = PORTEE_PLAN * PORTEE_PLAN;
  return PLACES.some((s) => (s.x - p.x) ** 2 + (s.y - p.y) ** 2 <= max);
}

/** Hauteur de repos d'un siège : un gradin par rang. */
export function hauteurSiege(s: Siege): number {
  return s.rang * SCENE.gradin;
}

/**
 * Cadre de l'hémicycle dans la scène : le bloc « Hémicycle 3D » de la
 * maquette (1368 × 456, à 36 px du bord et 260 px sous la nav), rogné de
 * 20 px en bas : le plan réel s'arrête plus haut que l'arc approché. Le SVG en
 * fait son viewBox : il se met à l'échelle de la largeur disponible en CSS.
 */
export const VUE = { x: 36, y: 260, largeur: 1368, hauteur: 436 } as const;

/** Soulèvements possibles d'un siège (px de plan) : repos, réaction, orateur, recherche. */
export const SOULEVEMENTS = [0, 12, 26, 40] as const;
export type Soulevement = (typeof SOULEVEMENTS)[number];

export type SiegeEcran = {
  /** Centre du point au repos, dans le viewBox. */
  cx: number;
  cy: number;
  /** Rayon au repos : 5 px (point de 10 px) × perspective. */
  r: number;
  /** Décalage vertical pour chaque soulèvement, dans l'ordre de SOULEVEMENTS. */
  dy: number[];
};

const arrondi = (n: number) => Math.round(n * 10) / 10;

/**
 * Projection 2D des sièges, calculée une fois : le SVG n'a plus de 3D, juste
 * des cercles placés là où la scène 3D les montrait. Arrondie au dixième : le
 * rendu serveur et le navigateur doivent produire les mêmes attributs.
 */
export function siegesEcran(sieges: Siege[]): SiegeEcran[] {
  return sieges.map((s) => {
    const z0 = hauteurSiege(s);
    const repos = proj(s.x, s.y, z0);
    return {
      cx: arrondi(repos.x),
      cy: arrondi(repos.y),
      r: arrondi((SCENE.point / 2) * repos.f),
      dy: SOULEVEMENTS.map((z) => arrondi(proj(s.x, s.y, z0 + z).y - repos.y)),
    };
  });
}

/** Position d'un point du viewBox, en % du cadre (pour placer du HTML par-dessus). */
export function enPourcentage(x: number, y: number): { left: string; top: string } {
  return {
    left: `${(((x - VUE.x) / VUE.largeur) * 100).toFixed(3)}%`,
    top: `${(((y - VUE.y) / VUE.hauteur) * 100).toFixed(3)}%`,
  };
}

// ─── Aléatoire déterministe ──────────────────────────────────────────────────

/** mulberry32 : même suite pour une même graine. */
export function aleatoire(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a. */
export function empreinte(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
