import { describe, expect, it } from "vitest";
import { normalizeCommuneName, suggestionsDuCodePostal } from "./searchParCodePostal";

describe("normalizeCommuneName", () => {
  it("rapproche l'arrondissement de sa ville", () => {
    expect(normalizeCommuneName("PARIS 11")).toBe("PARIS");
    expect(normalizeCommuneName("LYON 03")).toBe("LYON");
    expect(normalizeCommuneName("MARSEILLE 08")).toBe("MARSEILLE");
    expect(normalizeCommuneName("Paris 1er arrondissement")).toBe("PARIS");
    expect(normalizeCommuneName("Paris")).toBe("PARIS");
  });

  it("ne touche pas aux autres communes", () => {
    expect(normalizeCommuneName("Boulogne-Billancourt")).toBe("BOULOGNE BILLANCOURT");
    expect(normalizeCommuneName("Saint-Étienne")).toBe("SAINT ETIENNE");
    expect(normalizeCommuneName("PARIS L'HOPITAL")).toBe("PARIS L HOPITAL");
  });
});

describe("suggestionsDuCodePostal", () => {
  const s = (autocompletion: string) => ({ autocompletion });

  it("garde les arrondissements de Paris, Lyon et Marseille", () => {
    // Réponses réelles de l'autocomplete (décembre 2026) : geo.api.gouv.fr ne
    // renvoie que « Paris », « Lyon », « Marseille ».
    expect(
      suggestionsDuCodePostal([s("75011 PARIS 11"), s("75011 PARIS 11"), s("75014 PARIS 14")], "75011", new Set(["PARIS"]))
    ).toEqual([s("75011 PARIS 11"), s("75011 PARIS 11")]);
    expect(
      suggestionsDuCodePostal([s("69009 ANSE"), s("69009 LYON 09"), s("69009 LYON 09")], "69009", new Set(["LYON"]))
    ).toEqual([s("69009 LYON 09"), s("69009 LYON 09")]);
  });

  it("écarte toujours la commune dont le code INSEE coïncide", () => {
    expect(
      suggestionsDuCodePostal([s("13008 AURONS"), s("13008 MARSEILLE 08")], "13008", new Set(["MARSEILLE"]))
    ).toEqual([s("13008 MARSEILLE 08")]);
  });

  it("sans vérification possible, garde le code postal exact", () => {
    expect(suggestionsDuCodePostal([s("13008 AURONS"), s("13080 LUYNES")], "13008", null)).toEqual([
      s("13008 AURONS"),
    ]);
  });
});
