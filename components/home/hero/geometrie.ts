/**
 * Géométrie de l'hémicycle en 3D, reprise de la maquette (variante D).
 *
 * Trois repères :
 * - le plan : 1000 × 500, centre de l'arc en (500, 490), où vivent les sièges ;
 * - la scène : 1440 × 664 (la maquette moins sa nav de 80 px), où le plan est
 *   posé, mis à l'échelle et basculé en CSS 3D ;
 * - l'écran : la scène, réduite si le conteneur fait moins de 1440 px, autour
 *   de l'ancre (720, 600), le pied de l'hémicycle.
 *
 * Il n'existe pas de correspondance numéro de siège (placeHemicycle) →
 * coordonnées : les sièges sont générés, groupes dans l'ordre gauche-droite.
 */

export const NB_SIEGES = 577;

export const SCENE = {
  largeur: 1440,
  hauteur: 664,
  /** Coin haut-gauche du plan dans la scène. */
  ox: 220,
  oy: 90,
  echelle: 1.35,
  inclinaison: 64,
  perspective: 4100,
  /** Origine de la perspective, dans la scène. */
  pox: 720,
  poy: 220,
  /** Écartement des sièges autour du centre de l'arc. */
  ecartement: 1.05,
  /** Diamètre d'un point à l'écran, en px. */
  point: 10,
  /** Hauteur d'un gradin, en px de plan. */
  gradin: 4,
  /** Ancre de la réduction à l'écran : pied de l'hémicycle. */
  ancreX: 720,
  ancreY: 600,
} as const;

export type Siege = {
  /** Coordonnées dans le plan. */
  x: number;
  y: number;
  /** Angle sur l'arc, π à gauche, 0 à droite. */
  a: number;
  rang: number;
  /** Rang d'angle, 0 = extrême gauche ; égal à l'index du siège. */
  ord: number;
  /** Index du groupe, -1 pour un siège vacant. */
  g: number;
};

const RANGS = 12;
const R0 = 200;
const R1 = 480;
const CX = 500;
const CY = 490;
const TRAVEES = 6;
const ALLEE = 18;

/**
 * 577 sièges sur 12 rangs et 6 travées, attribués aux groupes dans l'ordre
 * donné (gauche → droite). Les sièges au-delà de la somme des effectifs sont
 * vacants (g = -1).
 */
export function genererSieges(effectifs: number[]): Siege[] {
  const rayons: number[] = [];
  for (let i = 0; i < RANGS; i++) rayons.push(R0 + ((R1 - R0) * i) / (RANGS - 1));
  const longueurs = rayons.map((r) => (Math.PI * r) / TRAVEES - ALLEE);
  const total = longueurs.reduce((s, u) => s + u * TRAVEES, 0);
  const exacts = longueurs.map((u) => (u * NB_SIEGES) / total);
  const parTravee = exacts.map((e) => Array.from({ length: TRAVEES }, () => Math.floor(e)));

  let somme = parTravee.reduce((s, a) => s + a.reduce((t, n) => t + n, 0), 0);
  // Les sièges restants vont d'abord aux travées centrales.
  const ordreTravees = [2, 3, 1, 4, 0, 5];
  const restes: { i: number; k: number; f: number }[] = [];
  exacts.forEach((e, i) => {
    ordreTravees.forEach((k, j) => restes.push({ i, k, f: e - Math.floor(e) - j * 0.0001 }));
  });
  restes.sort((p, q) => q.f - p.f);
  for (let j = 0; somme < NB_SIEGES; j++, somme++) {
    const c = restes[j % restes.length];
    parTravee[c.i][c.k]++;
  }

  const sieges: Omit<Siege, "ord" | "g">[] = [];
  rayons.forEach((r, i) => {
    const portee = Math.PI / TRAVEES;
    const ga = ALLEE / r;
    for (let k = 0; k < TRAVEES; k++) {
      const n = parTravee[i][k];
      const debut = Math.PI - k * portee - ga / 2;
      const longueur = portee - ga;
      for (let m = 0; m < n; m++) {
        const a = debut - ((m + 0.5) * longueur) / n;
        sieges.push({ x: CX + r * Math.cos(a), y: CY - r * Math.sin(a), a, rang: i });
      }
    }
  });
  sieges.sort((p, q) => q.a - p.a);

  let g = 0;
  let dansGroupe = 0;
  return sieges.map((s, ord) => {
    while (g < effectifs.length && dansGroupe >= effectifs[g]) {
      g++;
      dansGroupe = 0;
    }
    dansGroupe++;
    return { ...s, ord, g: g < effectifs.length ? g : -1 };
  });
}

/** Position d'un siège dans le plan, après écartement. */
export function lp(x: number, y: number): { x: number; y: number } {
  return { x: CX + (x - CX) * SCENE.ecartement, y: CY + (y - CY) * SCENE.ecartement };
}

/** Où apparaît, dans la scène, un point du plan soulevé de z px. */
export function proj(x: number, y: number, z = 0): { x: number; y: number } {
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
  return { x: SCENE.pox + (wx - SCENE.pox) * f, y: SCENE.poy + (wy - SCENE.poy) * f };
}

/** Hauteur de repos d'un siège : un gradin par rang. */
export function hauteurSiege(s: Siege): number {
  return s.rang * SCENE.gradin;
}

/** Cadre d'affichage : largeur du conteneur et réduction de la scène. */
export type Cadre = { largeur: number; hauteur: number; reduction: number };

export function cadrePour(largeur: number): Cadre {
  return { largeur, hauteur: SCENE.hauteur, reduction: Math.min(1, largeur / SCENE.largeur) };
}

/**
 * Abscisse à l'écran exprimée depuis le centre du conteneur : le HTML rendu
 * côté serveur (cadre de 1440) reste juste pour toute largeur ≥ 1440.
 */
export function gauche(c: Cadre, x: number): string {
  return `calc(50% + ${(x - c.largeur / 2).toFixed(1)}px)`;
}

/** Point de la scène → point de l'écran (repère du conteneur). */
export function versEcran(c: Cadre, p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: c.largeur / 2 + (p.x - SCENE.ancreX) * c.reduction,
    y: SCENE.ancreY + (p.y - SCENE.ancreY) * c.reduction,
  };
}

/** Projection d'un siège à l'écran, soulevé de `lift` px au-dessus de son gradin. */
export function siegeAEcran(c: Cadre, s: Siege, lift = 0): { x: number; y: number } {
  return versEcran(c, proj(s.x, s.y, hauteurSiege(s) + lift));
}

// ─── Placement des bulles ────────────────────────────────────────────────────

export type Rect = { x: number; y: number; w: number; h: number };
/** Zone protégée : [x0, y0, x1, y1]. */
export type Zone = [number, number, number, number];

export function chevauchement(a: Rect, b: Rect): number {
  const ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ox * oy;
}

export type ContextePlacement = {
  largeur: number;
  hauteur: number;
  /** Bord haut au-dessous duquel une bulle peut se poser. */
  haut: number;
  zones: Zone[];
  /** Zone de la carte de vote, peu pénalisée (elle n'est pas toujours là). */
  carte: Rect | null;
  /** Pastilles de dossiers : à éviter, moins que les zones protégées. */
  obstacles?: Rect[];
};

/**
 * Choisit où poser une bulle de w × h accrochée au point (sx, sy) : on essaie
 * plusieurs positions et on garde celle qui chevauche le moins les zones
 * protégées et les bulles déjà posées, en restant près du siège.
 */
export function placer(
  ctx: ContextePlacement,
  sx: number,
  sy: number,
  w: number,
  h: number,
  posees: Rect[]
): Rect {
  const candidats: [number, number][] = [
    [sx - w / 2, sy - 28 - h],
    [sx - w / 2, sy + 28],
    [sx - w - 28, sy - h / 2],
    [sx + 28, sy - h / 2],
  ];
  ctx.zones.forEach((z) => {
    candidats.push(
      [z[0] - 16 - w, sy - h - 20],
      [z[2] + 16, sy - h - 20],
      [sx - w / 2, z[3] + 16],
      [z[0] - 16 - w, sy - h / 2],
      [z[2] + 16, sy - h / 2]
    );
  });

  let meilleur: (Rect & { score: number }) | null = null;
  candidats.forEach((c, ci) => {
    const x = Math.round(Math.max(16, Math.min(ctx.largeur - 16 - w, c[0])));
    const y = Math.round(Math.max(ctx.haut, Math.min(ctx.hauteur - 16 - h, c[1])));
    const r = { x, y, w, h };
    let score = 0;
    ctx.zones.forEach((z) => {
      score += chevauchement(r, { x: z[0], y: z[1], w: z[2] - z[0], h: z[3] - z[1] }) * 3;
    });
    posees.forEach((p) => {
      score += chevauchement(r, { x: p.x - 8, y: p.y - 8, w: p.w + 16, h: p.h + 16 }) * 4;
    });
    if (ctx.carte) score += chevauchement(r, ctx.carte) * 0.5;
    ctx.obstacles?.forEach((o) => {
      score += chevauchement(r, o) * 2;
    });
    // Une bulle ne doit jamais recouvrir son propre siège.
    if (sx > x - 6 && sx < x + w + 6 && sy > y - 6 && sy < y + h + 6) score += 50000;
    score += Math.hypot(x + w / 2 - sx, y + h / 2 - sy) * 8 + ci;
    if (!meilleur || score < meilleur.score) meilleur = { ...r, score };
  });
  const { score: _score, ...rect } = meilleur!;
  return rect;
}

/** Hauteur estimée d'une bulle de 300 px de large. */
export function hauteurBulle(texte: string, didascalie: string | null): number {
  let h = 12 + 24 + 8 + Math.ceil(texte.length / 34) * 21 + 14;
  if (didascalie) h += 8 + Math.ceil(didascalie.length / 44) * 16;
  return h;
}

/**
 * Point où le trait rejoint la bulle : le bord le plus proche du siège.
 * Renvoie l'origine (siège), la longueur et l'angle du trait.
 */
export function trait(sx: number, sy: number, r: Rect): { longueur: number; angle: number } {
  let px: number;
  let py: number;
  if (sy < r.y) {
    py = r.y;
    px = Math.max(r.x + 20, Math.min(sx, r.x + r.w - 20));
  } else if (sy > r.y + r.h) {
    py = r.y + r.h;
    px = Math.max(r.x + 20, Math.min(sx, r.x + r.w - 20));
  } else {
    py = Math.max(r.y + 16, Math.min(sy, r.y + r.h - 16));
    px = sx < r.x ? r.x : r.x + r.w;
  }
  const dx = px - sx;
  const dy = py - sy;
  return { longueur: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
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
