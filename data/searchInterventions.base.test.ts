import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Recherche des débats lue dans notre base (collection `interventions`), avec
 * l'API Tricoteuses en complément pour les débats qu'elle seule connaît.
 */

const base = vi.hoisted(() => ({
  items: [] as Record<string, unknown>[],
  total: 0,
  compte: { interventions: 0, debats: 0 },
  couverts: new Set<string>(),
}));

vi.mock("@/data/mongo/searchInterventionsMongo", () => ({
  chercherInterventions: async () => ({ items: base.items, total: base.total }),
  compterInterventionsDepuis: async () => base.compte,
  debatsCouverts: async (debats: { debatRefUid?: string | null }[]) =>
    new Set(debats.map((d) => d.debatRefUid).filter((u): u is string => !!u && base.couverts.has(u))),
}));
vi.mock("@/lib/mongodb", () => ({
  getParlementDb: async () => ({ collection: () => ({ find: () => ({ toArray: async () => [] }) }) }),
}));
vi.mock("@/data/mongo/interventionsActeurAN", () => ({ resumerDebats: async (d: unknown[]) => d.map(() => null) }));

function api(data: unknown[]) {
  const fetchMock = vi.fn(async (_input: string, _init?: RequestInit) =>
    new Response(JSON.stringify({ data }), { headers: { total: String(data.length) } })
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function charger() {
  vi.stubEnv("NEXT_PUBLIC_TRICOTEUSES_API_URL", "https://api.test");
  vi.resetModules();
  return import("./searchInterventions");
}

const intervention = (uid: string, debatRefUid: string, dateSeance: string) => ({
  uid,
  texte: `Texte ${uid}`,
  orateur: "M. Untel",
  acteurRefUid: null,
  dateSeance,
  debatRefUid,
  reunionRefUid: null,
  dossierRefUid: null,
  pointOdjRefUid: null,
  type: "seance",
  ordreAbsoluSeance: 1,
});

describe("searchInterventions, depuis notre base", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    base.items = [];
    base.total = 0;
    base.couverts = new Set();
  });

  it("par pertinence : notre base seule, sans attendre l'API", async () => {
    base.items = [intervention("CR1-1", "CRSANR5L17S2026O1N1", "2026-11-20T15:00:00.000Z")];
    base.total = 1;
    const fetchMock = api([]);
    const { searchInterventions } = await charger();

    const r = await searchInterventions("intelligence artificielle");
    expect(r.total).toBe(1);
    expect(r.items.map((i) => i.uid)).toEqual(["CR1-1"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("par date : ajoute les débats que seule l'API connaît, sans doublon de séance", async () => {
    base.items = [intervention("CR1-1", "CRSANR5L17S2027O1N076", "2026-11-25T15:00:00.000Z")];
    base.total = 1;
    // La transcription d'une séance dont nous avons le compte rendu est couverte.
    base.couverts = new Set(["TR-ANR5L17S2027IDS31067"]);
    api([
      { uid: "T1", texte: "Transcription d'aujourd'hui", debatRefUid: "TR-ANR5L17S2027IDS31200", dateSeance: "2026-11-29T15:00:00.000Z" },
      { uid: "T2", texte: "Doublon de la séance du 25", debatRefUid: "TR-ANR5L17S2027IDS31067", dateSeance: "2026-11-25T15:00:00.000Z" },
    ]);
    const { searchInterventions } = await charger();

    const r = await searchInterventions("intelligence artificielle", { tri: "date" });
    expect(r.items.map((i) => i.uid)).toEqual(["T1", "CR1-1"]);
    expect(r.total).toBe(2);
  });

  it("compte les débats de la base et ceux que seule l'API connaît", async () => {
    base.compte = { interventions: 10, debats: 3 };
    base.couverts = new Set(["CRSANR5L17S2027O1N076"]);
    api([
      { uid: "T1", dateSeance: "2026-11-29T15:00:00.000Z", debatRefUid: "TR-ANR5L17S2027IDS31200" },
      { uid: "T2", dateSeance: "2026-11-28T15:00:00.000Z", debatRefUid: "CRSANR5L17S2027O1N076" },
      { uid: "T3", dateSeance: "2026-11-01T15:00:00.000Z", debatRefUid: "TR-ANCIEN" },
    ]);
    const { compterDebatsDepuis } = await charger();

    const r = await compterDebatsDepuis("fin de vie", new Date("2026-11-17T00:00:00.000Z"));
    expect(r).toEqual({ interventions: 11, debats: 4, complet: true });
  });
});
