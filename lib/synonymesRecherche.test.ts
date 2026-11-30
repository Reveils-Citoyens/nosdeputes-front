import { describe, expect, it } from "vitest";
import { contientSigle, rechercheAssezLongue, variantesRecherche } from "./synonymesRecherche";

describe("synonymesRecherche", () => {
  it("reconnaît un sigle, quelle que soit la casse ou la ponctuation", () => {
    expect(contientSigle("PLFSS")).toBe(true);
    expect(contientSigle("le plf 2027")).toBe(true);
    expect(contientSigle("(IA)")).toBe(true);
    expect(contientSigle("retraites")).toBe(false);
  });

  it("développe les sigles en gardant le reste de la recherche", () => {
    expect(variantesRecherche("PLF 2027")).toEqual(["PLF 2027", "projet de loi de finances 2027"]);
    expect(variantesRecherche("fin de vie")).toEqual(["fin de vie"]);
  });

  it("lance la recherche dès un sigle, sinon à 5 caractères", () => {
    expect(rechercheAssezLongue("IA")).toBe(true);
    expect(rechercheAssezLongue("PLF")).toBe(true);
    expect(rechercheAssezLongue("vie")).toBe(false);
    expect(rechercheAssezLongue("retraite")).toBe(true);
  });
});
