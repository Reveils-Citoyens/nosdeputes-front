import { describe, expect, it } from "vitest";
import { duree, evenements } from "./carrousel";
import { tempsFortsDeFixture } from "./donnees";

const d = tempsFortsDeFixture();

describe("evenements", () => {
  it("garde les citations et les votes, dans l'ordre du replay, sans les changements de séance", () => {
    const e = evenements(d);
    expect(e).toHaveLength(d.citations.length + d.scrutins.length);
    expect(e.every((x) => x.type === "citation" || x.type === "scrutin")).toBe(true);
    expect(e[0]).toEqual({ type: "citation", index: 0, seance: 0 });
  });
});

describe("duree", () => {
  it("laisse le temps de lire une citation, entre 4,5 et 8 s", () => {
    const e = evenements(d).filter((x) => x.type === "citation");
    e.forEach((x) => {
      const t = duree(d, x, false);
      expect(t).toBeGreaterThanOrEqual(4500);
      expect(t).toBeLessThanOrEqual(8000);
    });
  });

  it("double le rythme en mouvement réduit", () => {
    const v = evenements(d).find((x) => x.type === "scrutin")!;
    expect(duree(d, v, true)).toBe(2 * duree(d, v, false));
  });
});
