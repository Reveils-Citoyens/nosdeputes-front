import { describe, expect, it } from "vitest";
import { ligneDuGroupe } from "./ligneGroupe";

describe("ligneDuGroupe", () => {
  it("retient la position d'au moins deux tiers des votants", () => {
    expect(ligneDuGroupe({ pour: 104, contre: 0, abstention: 0 })).toBe("pour");
    expect(ligneDuGroupe({ pour: 2, contre: 0, abstention: 1 })).toBe("pour");
    expect(ligneDuGroupe({ pour: 1, contre: 1, abstention: 4 })).toBe("abstention");
  });

  it("ne donne pas de ligne à un groupe partagé", () => {
    expect(ligneDuGroupe({ pour: 13, contre: 8, abstention: 1 })).toBeNull();
    expect(ligneDuGroupe({ pour: 5, contre: 5, abstention: 0 })).toBeNull();
  });

  it("ne donne pas de ligne sans votant", () => {
    expect(ligneDuGroupe({ pour: 0, contre: 0, abstention: 0 })).toBeNull();
  });
});
