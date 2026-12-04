import { describe, expect, it } from "vitest";
import { INDEX_PLACE, NB_SIEGES, genererSieges, proj } from "./geometrie";

const EFFECTIFS = [70, 17, 39, 67, 24, 37, 90, 35, 46, 17, 120, 12];

describe("genererSieges", () => {
  const sieges = genererSieges(EFFECTIFS);

  it("reprend les 582 places du plan de l'AN, numéros uniques, du premier au dernier rang", () => {
    expect(NB_SIEGES).toBe(582);
    expect(sieges).toHaveLength(NB_SIEGES);
    expect(new Set(sieges.map((s) => s.numero)).size).toBe(NB_SIEGES);
    expect(Math.min(...sieges.map((s) => s.rang))).toBe(0);
    expect(Math.max(...sieges.map((s) => s.rang))).toBe(11);
    expect(INDEX_PLACE.get(sieges[100].numero)).toBe(100);
  });

  it("met les groupes calculés par le serveur à leur place", () => {
    const parSiege = sieges.map((_, i) => (i % 3) - 1);
    expect(genererSieges(EFFECTIFS, parSiege).map((s) => s.g)).toEqual(parSiege);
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
