import { describe, expect, it } from "vitest";
import { NB_SIEGES, genererSieges, placer, proj, chevauchement, type ContextePlacement } from "./geometrie";

const EFFECTIFS = [70, 17, 39, 67, 24, 37, 90, 35, 46, 17, 120, 12];

describe("genererSieges", () => {
  const sieges = genererSieges(EFFECTIFS);

  it("place 577 sièges, sur 12 rangs", () => {
    expect(sieges).toHaveLength(NB_SIEGES);
    expect(new Set(sieges.map((s) => s.rang)).size).toBe(12);
  });

  it("range les sièges de gauche à droite, index = rang d'angle", () => {
    sieges.forEach((s, i) => {
      expect(s.ord).toBe(i);
      if (i > 0) expect(s.a).toBeLessThanOrEqual(sieges[i - 1].a);
    });
  });

  it("attribue les groupes en blocs contigus, dans l'ordre donné", () => {
    const parGroupe = EFFECTIFS.map((_, g) => sieges.filter((s) => s.g === g).length);
    expect(parGroupe).toEqual(EFFECTIFS);
    for (let i = 1; i < sieges.length; i++) {
      if (sieges[i].g !== -1 && sieges[i - 1].g !== -1) {
        expect(sieges[i].g).toBeGreaterThanOrEqual(sieges[i - 1].g);
      }
    }
  });

  it("laisse vacants les sièges au-delà des effectifs, à l'extrême droite", () => {
    const vacants = sieges.filter((s) => s.g === -1);
    expect(vacants).toHaveLength(NB_SIEGES - EFFECTIFS.reduce((a, b) => a + b, 0));
    expect(vacants.every((s) => s.ord >= NB_SIEGES - vacants.length)).toBe(true);
  });
});

describe("proj", () => {
  it("projette le centre de l'arc sur l'axe de la scène", () => {
    expect(proj(500, 490).x).toBeCloseTo(720, 5);
  });

  it("monte un point soulevé", () => {
    expect(proj(500, 300, 26).y).toBeLessThan(proj(500, 300, 0).y);
  });
});

describe("placer", () => {
  const ctx: ContextePlacement = {
    largeur: 1440,
    hauteur: 664,
    haut: 16,
    zones: [[240, 20, 1200, 230]],
    carte: null,
  };

  it("ne recouvre jamais le siège", () => {
    const r = placer(ctx, 700, 400, 300, 120, []);
    const dedans = 700 > r.x - 6 && 700 < r.x + r.w + 6 && 400 > r.y - 6 && 400 < r.y + r.h + 6;
    expect(dedans).toBe(false);
  });

  it("évite la zone protégée quand le siège est juste dessous", () => {
    const r = placer(ctx, 720, 260, 300, 120, []);
    expect(chevauchement(r, { x: 240, y: 20, w: 960, h: 210 })).toBe(0);
  });

  it("écarte la seconde bulle de la première", () => {
    const a = placer(ctx, 600, 380, 300, 120, []);
    const b = placer(ctx, 620, 380, 300, 120, [a]);
    expect(chevauchement(a, b)).toBe(0);
  });

  it("reste dans le cadre", () => {
    const r = placer(ctx, 20, 640, 300, 120, []);
    expect(r.x).toBeGreaterThanOrEqual(16);
    expect(r.y + r.h).toBeLessThanOrEqual(664 - 16);
  });
});
