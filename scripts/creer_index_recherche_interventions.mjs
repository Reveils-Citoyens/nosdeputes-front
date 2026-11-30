/**
 * Crée (ou met à jour) l'index Atlas Search `interventions_search`, sur la
 * collection `interventions` (scripts/indexer_interventions.mjs).
 *
 * Usage : node --env-file=.env scripts/creer_index_recherche_interventions.mjs [--dry-run] [--attendre] [--mettre-a-jour]
 *
 * Idempotent : crée l'index s'il manque. Une définition modifiée n'est appliquée
 * qu'avec `--mettre-a-jour` (reconstruction complète). Tant que l'index n'est
 * pas interrogeable, le site cherche les débats dans l'API Tricoteuses
 * (data/searchInterventions.ts). Suppression éventuelle :
 * `db.interventions.dropSearchIndex("interventions_search")`.
 *
 * Analyse du texte des interventions (texte brut, sans balises) :
 *  - minuscules, accents repliés (`icuFolding`) : « reforme » trouve « réforme » ;
 *  - élisions retirées (« l’intelligence » → « intelligence ») ;
 *  - sous-champ `racines` avec racinisation française (pluriels, flexions) :
 *    « intelligences artificielles » trouve « intelligence artificielle ».
 * Champs de filtre et de tri : date (tri par date, fenêtre « depuis »), type
 * (séance ou commission), orateur (acteurRefUid), compte rendu ; longueur, qui
 * pondère la pertinence.
 */
import { parseArgs } from "node:util";
import { isDeepStrictEqual } from "node:util";
import { MongoClient } from "mongodb";

const NOM = "interventions_search";

const ELISION = {
  type: "regex",
  pattern: "^(l|d|j|m|n|s|t|c|qu|jusqu|lorsqu|puisqu)['’]",
  replacement: "",
  matches: "first",
};

export const DEFINITION = {
  analyzers: [
    {
      name: "texte_fr",
      tokenizer: { type: "standard" },
      tokenFilters: [{ type: "lowercase" }, { type: "icuFolding" }, ELISION],
    },
    {
      name: "texte_fr_racines",
      tokenizer: { type: "standard" },
      tokenFilters: [
        { type: "lowercase" },
        { type: "icuFolding" },
        ELISION,
        { type: "snowballStemming", stemmerName: "french" },
      ],
    },
  ],
  mappings: {
    dynamic: false,
    fields: {
      texte: {
        type: "string",
        analyzer: "texte_fr",
        multi: { racines: { type: "string", analyzer: "texte_fr_racines" } },
      },
      date: { type: "date" },
      type: { type: "token" },
      acteurRefUid: { type: "token" },
      debatRefUid: { type: "token" },
      legislature: { type: "number" },
      longueur: { type: "number" },
    },
  },
};

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    attendre: { type: "boolean", default: false },
    "mettre-a-jour": { type: "boolean", default: false },
  },
});

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGO_URI (ou MONGODB_URI) requis.");
  process.exit(1);
}

const client = await new MongoClient(uri).connect();
try {
  const collection = client.db("parlement").collection("interventions");
  const [existant] = await collection.listSearchIndexes(NOM).toArray();

  if (!existant) {
    console.log(`Création de ${NOM}${args["dry-run"] ? " (dry-run : rien n'est fait)" : ""}`);
    if (!args["dry-run"]) await collection.createSearchIndex({ name: NOM, definition: DEFINITION });
  } else if (args["mettre-a-jour"] && !isDeepStrictEqual(existant.latestDefinition, DEFINITION)) {
    console.log(`Mise à jour de ${NOM}${args["dry-run"] ? " (dry-run : rien n'est fait)" : ""}`);
    if (!args["dry-run"]) await collection.updateSearchIndex(NOM, DEFINITION);
  } else {
    console.log(`${NOM} existe (statut ${existant.status}, interrogeable : ${existant.queryable}).`);
  }

  if (args.attendre && !args["dry-run"]) {
    for (;;) {
      const [index] = await collection.listSearchIndexes(NOM).toArray();
      console.log(`${new Date().toISOString()} statut ${index?.status}, interrogeable : ${index?.queryable}`);
      if (index?.status === "READY" || index?.status === "FAILED") break;
      await new Promise((r) => setTimeout(r, 15_000));
    }
  }
} finally {
  await client.close();
}
