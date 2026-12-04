import { describe, expect, it } from "vitest";
import { genererSieges, hauteurSiege, proj, siegesEcran, versPlan, VUE } from "./geometrie";
import { siegeSousPointeur } from "./HemicycleSvg";

const sieges = genererSieges([71, 17, 38, 69, 22, 36, 91, 34, 49, 16, 123, 11]);
const ecran = siegesEcran(sieges);

describe("versPlan", () => {
  it("inverse proj à hauteur connue", () => {
    for (const s of [sieges[0], sieges[300], sieges[576]]) {
      const z = hauteurSiege(s);
      const e = proj(s.x, s.y, z);
      const p = versPlan(e.x, e.y, z);
      expect(p.x).toBeCloseTo(s.x, 6);
      expect(p.y).toBeCloseTo(s.y, 6);
    }
  });
});

describe("siegeSousPointeur", () => {
  it("renvoie le siège visé", () => {
    expect(siegeSousPointeur(sieges, ecran, ecran[100].cx, ecran[100].cy)).toBe(100);
  });

  it("ne laisse aucune zone morte entre deux sièges voisins, allées comprises", () => {
    const trous: string[] = [];
    for (let i = 0; i < ecran.length; i++) {
      for (let j = i + 1; j < ecran.length; j++) {
        const a = ecran[i];
        const b = ecran[j];
        // Voisins, y compris de part et d'autre d'une allée.
        if (Math.hypot(a.cx - b.cx, a.cy - b.cy) > 60) continue;
        const x = (a.cx + b.cx) / 2;
        const y = (a.cy + b.cy) / 2;
        if (siegeSousPointeur(sieges, ecran, x, y) === null) trous.push(`${x.toFixed(0)},${y.toFixed(0)}`);
      }
    }
    expect(trous).toEqual([]);
  });

  it("ne réagit pas loin de l'hémicycle", () => {
    expect(siegeSousPointeur(sieges, ecran, VUE.x + 2, VUE.y + VUE.hauteur - 2)).toBeNull();
    expect(siegeSousPointeur(sieges, ecran, VUE.x + VUE.largeur / 2, VUE.y + VUE.hauteur - 2)).toBeNull();
  });
});
