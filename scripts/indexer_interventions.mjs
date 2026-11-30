/**
 * Collection `interventions` : une prise de parole par document, tirée des
 * comptes rendus (`comptes_rendus`), pour la recherche plein texte des débats
 * (index Atlas Search `interventions_search`, cf.
 * scripts/creer_index_recherche_interventions.mjs).
 *
 * Usage :
 *   node --experimental-transform-types --env-file=.env scripts/indexer_interventions.mjs [--dry-run] [--tout] [--compte-rendu CR…]
 *
 * Un compte rendu stocke des centaines d'interventions dans un seul document
 * (160 Ko en moyenne) : indexé tel quel, il serait trouvé en bloc, sans
 * l'intervention, l'orateur et l'ancre que la recherche affiche. D'où cette
 * collection dérivée.
 *
 * - Conversion : celle du site (data/mongo/conversionInterventionsAN.ts), avec
 *   le rattachement des orateurs de commission par leur nom
 *   (data/mongo/resolutionOrateurs.ts, même règle que les statistiques).
 * - Seules les prises de parole sont gardées (un orateur et un texte), pas les
 *   titres ni les didascalies.
 * - Dossier : celui du point de l'ordre du jour de la réunion
 *   (`valeur_ptsodj`, rang à partir de 1), comme le renseignait Tricoteuses.
 * - Incrémental : un compte rendu n'est retraité que si son contenu a changé
 *   (empreinte dans `interventions_sources`) ; `--tout` force tout.
 * - Les comptes rendus disparus de la base perdent leurs interventions.
 *
 * Variables : MONGO_URI (ou MONGODB_URI).
 */
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import { parseArgs } from "node:util";
import { MongoClient } from "mongodb";

// Les modules du site importent sans extension (« ./conversionAN ») : Node,
// qui exécute ici le TypeScript directement, a besoin de la retrouver.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (erreur) {
      if (/^\.\.?\//.test(specifier) && !/\.[cm]?[jt]sx?$/.test(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw erreur;
    }
  },
});
const { interventionsDepuisAN } = await import("../data/mongo/conversionInterventionsAN.ts");
const { construireIndex, ResolveurOrateurs } = await import("../data/mongo/resolutionOrateurs.ts");

const LEGISLATURE = 17;
const COLLECTION = "interventions";
const SOURCES = "interventions_sources";
const TAILLE_LOT = 1000;

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    tout: { type: "boolean", default: false },
    "compte-rendu": { type: "string", multiple: true },
    // Avec --dry-run : affiche quelques documents de chaque compte rendu.
    apercu: { type: "boolean", default: false },
  },
});

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!mongoUri) {
  console.error("MONGO_URI (ou MONGODB_URI) requis.");
  process.exit(1);
}

/** « 20261118090000000 » → « 2026-11-18T09:00:00.000Z » (heure de Paris, convention de l'API). */
function dateSeance(brut) {
  const m = String(brut ?? "").match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z` : null;
}

/** Texte affichable et cherchable : sans balises ni entités, espaces réduits. */
function texteBrut(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/\s+/g, " ")
    .trim();
}

const liste = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);

/** Points de l'ordre du jour d'une réunion, dans l'ordre : uid et dossier unique. */
function pointsDeLaReunion(reunion) {
  return liste(reunion?.ODJ?.pointsODJ?.pointODJ).map((p) => {
    const dossiers = [...new Set(JSON.stringify(p?.dossiersLegislatifsRefs ?? null).match(/DLR\d+L\d+N\d+/g) ?? [])];
    return { uid: p?.uid ?? null, dossier: dossiers.length === 1 ? dossiers[0] : null };
  });
}

const client = new MongoClient(mongoUri);
await client.connect();
const db = client.db("parlement");
const debut = Date.now();

try {
  const interventions = db.collection(COLLECTION);
  const sources = db.collection(SOURCES);
  if (!args["dry-run"]) {
    await interventions.createIndex({ debatRefUid: 1 });
    await interventions.createIndex({ date: -1 });
    await interventions.createIndex({ acteurRefUid: 1, date: -1 });
  }

  // Orateurs de commission : députés de la législature et membres du Gouvernement.
  const acteurs = await db
    .collection("acteurs")
    .find({}, { projection: { _id: 0, uid: 1, "etatCivil.ident": 1, "mandats.mandat.typeOrgane": 1, "mandats.mandat.legislature": 1 } })
    .toArray();
  const indexOrateurs = construireIndex(acteurs, LEGISLATURE, { gouvernement: true });

  const dejaTraites = new Map(
    (await sources.find({}, { projection: { empreinte: 1 } }).toArray()).map((s) => [s._id, s.empreinte])
  );
  const filtre = args["compte-rendu"]?.length ? { uid: { $in: args["compte-rendu"] } } : {};
  const vus = new Set();
  let traites = 0;
  let inchanges = 0;
  let ecrites = 0;

  const curseur = db
    .collection("comptes_rendus")
    .find(filtre, { projection: { _id: 0, uid: 1, seanceRef: 1, metadonnees: 1, contenu: 1 } })
    .batchSize(20);
  for await (const cr of curseur) {
    vus.add(cr.uid);
    const empreinte = createHash("sha1").update(JSON.stringify([cr.seanceRef, cr.metadonnees, cr.contenu])).digest("hex");
    if (!args.tout && dejaTraites.get(cr.uid) === empreinte) {
      inchanges++;
      continue;
    }

    const date = dateSeance(cr.metadonnees?.dateSeance);
    const commission = cr.uid.startsWith("CRC");
    const resolveur = commission ? new ResolveurOrateurs(indexOrateurs) : null;
    const reunion = cr.seanceRef
      ? await db.collection("reunions").findOne(
          { uid: cr.seanceRef },
          { projection: { _id: 0, "ODJ.pointsODJ.pointODJ.uid": 1, "ODJ.pointsODJ.pointODJ.dossiersLegislatifsRefs": 1 } }
        )
      : null;
    const points = pointsDeLaReunion(reunion);

    const documents = interventionsDepuisAN(cr, date, resolveur)
      .filter((p) => p.orateur && p.texte)
      .map((p) => {
        const rang = Number.parseInt(p.valeurPtsOdj ?? "", 10);
        const point = Number.isFinite(rang) && rang >= 1 ? points[rang - 1] ?? null : null;
        return {
          uid: p.uid,
          debatRefUid: cr.uid,
          reunionRefUid: p.reunionRefUid ?? null,
          type: commission ? "commission" : "seance",
          legislature: LEGISLATURE,
          dateSeance: date,
          date: date ? new Date(date) : null,
          orateur: p.orateur,
          acteurRefUid: p.acteurRefUid ?? null,
          ordreAbsoluSeance: p.ordreAbsoluSeance ?? null,
          codeGrammaire: p.codeGrammaire ?? null,
          stime: p.stime ? Number(p.stime) : null,
          pointOdjRefUid: point?.uid ?? null,
          dossierRefUid: point?.dossier ?? null,
          texte: texteBrut(p.texte),
        };
      })
      .filter((d) => d.texte)
      // Longueur : pondère la pertinence, pour que les interventions de fond
      // passent devant les interjections (« Et le narcotrafic ? »).
      .map((d) => ({ ...d, longueur: [...d.texte].length }));

    traites++;
    ecrites += documents.length;
    if (args["dry-run"]) {
      if (args.apercu) {
        for (const d of [documents[1], documents[Math.floor(documents.length / 2)]].filter(Boolean)) {
          console.log(JSON.stringify({ ...d, texte: d.texte.slice(0, 120) }));
        }
      }
      continue;
    }
    await interventions.deleteMany({ debatRefUid: cr.uid });
    for (let i = 0; i < documents.length; i += TAILLE_LOT) {
      await interventions.insertMany(documents.slice(i, i + TAILLE_LOT), { ordered: false });
    }
    await sources.updateOne(
      { _id: cr.uid },
      { $set: { empreinte, nombre: documents.length, majLe: new Date() } },
      { upsert: true }
    );
    if (traites % 100 === 0) console.log(`… ${traites} comptes rendus, ${ecrites} interventions`);
  }

  // Comptes rendus disparus (sur un passage complet seulement).
  let supprimes = 0;
  if (!args["compte-rendu"]?.length) {
    const disparus = [...dejaTraites.keys()].filter((uid) => !vus.has(uid));
    supprimes = disparus.length;
    if (disparus.length && !args["dry-run"]) {
      await interventions.deleteMany({ debatRefUid: { $in: disparus } });
      await sources.deleteMany({ _id: { $in: disparus } });
    }
  }

  const total = args["dry-run"] ? null : await interventions.estimatedDocumentCount();
  console.log(
    `${args["dry-run"] ? "[essai] " : ""}${traites} comptes rendus traités (${ecrites} interventions), ` +
      `${inchanges} inchangés, ${supprimes} disparus` +
      (total !== null ? ` ; collection : ${total} interventions` : "") +
      ` — ${Math.round((Date.now() - debut) / 1000)} s`
  );
} finally {
  await client.close();
}
