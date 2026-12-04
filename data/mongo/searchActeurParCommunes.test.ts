import { describe, expect, it } from "vitest";
import { circonscriptionsDesCommunes } from "./searchActeurParCommunes";

const cles = (codes: string[]) => circonscriptionsDesCommunes(codes).map(({ d, c }) => `${d}-${c}`);

describe("circonscriptionsDesCommunes", () => {
  it("Paris, Lyon et Marseille : toutes les circonscriptions de la ville", () => {
    expect(cles(["75056"])).toHaveLength(18);
    expect(cles(["69123"])).toEqual(["69-1", "69-2", "69-3", "69-4"]);
    expect(cles(["13055"])).toEqual(["13-1", "13-2", "13-3", "13-4", "13-5", "13-6", "13-7"]);
  });

  it("une autre commune : sa circonscription, sans doublon", () => {
    expect(cles(["01001", "01001"])).toEqual(["01-4"]);
  });

  it("commune inconnue : rien", () => {
    expect(cles(["00000"])).toEqual([]);
  });
});
