
# Documentation

## Import nocturne

Le workflow `.github/workflows/imports_nocturnes.yml` fixe la version de
Tricoteuses avec `TRICOTEUSES_COMMIT` et installe ses dépendances verrouillées (`package-lock.json`) avec `npm ci`.
Il récupère les commissions séparément, puis appelle `data:retrieve_open_data`
et `data:reorganize_data`. Il n'appelle pas `data:download` : son nettoyage
produit des fichiers `_nettoye` inutilisés par `ND.py` et exige les commissions
même lorsqu'elles sont indisponibles.

Avant toute ingestion, `scripts/verifier_sources_import.py` contrôle les
répertoires consommés par `ND.py`, la lecture de chaque JSON et son UID. Ce
contrôle ne garantit ni l'exhaustivité des exports ni leur validité métier.

- Une récupération ou validation des commissions en échec laisse cette source
  hors de l'import ; les anciens documents sont conservés et une alerte est émise.
- Une erreur de téléchargement, de réorganisation ou de validation des autres
  sources bloque l'ingestion. Le workflow reste en échec et tente une alerte
  avec le lien vers les journaux d'exécution (si les dépendances Python sont installées).
- Les alertes utilisent `RESEND_API_KEY`, `RESEND_FROM` et `ALERTE_IMPORT_EMAIL`.
  Sans clé Resend, elles sont seulement journalisées.
- Deux exécutions de ce workflow ne peuvent pas écrire simultanément en base.

Après `ND.py`, `scripts/indexer_interventions.mjs` découpe les comptes rendus en
une collection `interventions` (une prise de parole par document), où la
recherche dans les débats interroge l'index Atlas Search `interventions_search`
(créé par `scripts/creer_index_recherche_interventions.mjs`). Seuls les comptes
rendus modifiés sont retraités. L'API Tricoteuses fournit les débats que la base
ne contient pas encore (transcriptions provisoires des derniers jours) et sert de
repli si l'index est indisponible.

Tests hors ligne : `python -m unittest scripts.test_verifier_sources_import`.
Avant de changer `TRICOTEUSES_COMMIT`, tester le téléchargement et la
réorganisation dans un répertoire temporaire, puis la validation des fichiers,
sans lancer `ND.py`. Pour prendre effet la nuit, la modification doit être
intégrée à la branche par défaut du dépôt (`staging` actuellement), utilisée par
les exécutions planifiées.
Après correction d'une panne, une exécution manuelle du workflow complet permet
de reprendre l'import. Une erreur dans `ND.py` lui-même peut laisser une mise
à jour partielle ; consulter les journaux d'exécution avant de relancer.

## Flux RSS

| Flux | Contenu | Source |
|---|---|---|
| `/rss.xml` | Derniers scrutins sur les dossiers (objet exact du vote, résultat, décompte) | `dossiers.derniereDecision` + `scrutins` |
| `/[legislature]/dossier/[id]/rss.xml` | Étapes de la navette, décisions avec scrutin, amendements groupés par jour | API Tricoteuses (actes et scrutins) + `amendements` |
| `/depute/[slug]/rss.xml` | Amendements groupés par texte et par jour, questions et réponses, interventions filmées | `amendements`, `questions`, `prises_de_parole_video` |
| `/themes/[slug]/rss.xml` | Nouveaux textes du thème et derniers votes | `dossiers_enrichis` + `dossiers` |

Le rendu est dans `lib/rss.ts`, la transformation des données dans
`data/flux/` (fonctions pures testées). Les flux sont annoncés par
`<link rel="alternate">` et proposés dans le menu « Suivre ».

- Dates : les sources ne donnent que le jour ; les éléments sont datés à 10 h
  UTC, avec un décalage de quelques minutes pour qu'une décision suive le
  débat du même jour. Les dates d'import (`datePremierAjout`) ne servent pas :
  l'API est réimportée chaque nuit.
- `guid` : uid de l'Assemblée (acte, scrutin, question). Un lecteur RSS ne
  réaffiche pas un élément déjà vu, même si son titre change.
- Cache : une heure (ISR pour les flux à paramètres, `unstable_cache` pour
  `/rss.xml`). Une panne de l'API ou de la base répond 500 sans être mise en
  cache, jamais par un flux vide.
- Index : `node --env-file=.env scripts/creer_index_flux_rss.mjs [--dry-run]`
  crée les index des flux député (amendements par auteur, questions par
  auteur). Sans eux, la requête d'amendements parcourt toute la collection.
- Missions d'information et commissions d'enquête : absentes de l'API, leur
  flux est valide mais vide.

## Lancer le projet en local

### Récupérer le code

Pour disposer du projet complet en local, il faut cloner les dépôts suivants :

- ce dépôt : le site (front-end) ;
- [tricoteuses-api-parlement](https://git.tricoteuses.fr/logiciels/tricoteuses-api-parlement/) : le serveur, qui gère une base de données contenant toutes les données nécessaires et fournit une API pour les interroger ;
- [tricoteuses-assemblee](https://git.tricoteuses.fr/logiciels/tricoteuses-assemblee) : une boîte à outils pour télécharger et manipuler les données de l'Assemblée nationale.

### Récupérer les données

Les instructions du dépôt [tricoteuses-api-parlement](https://git.tricoteuses.fr/logiciels/tricoteuses-api-parlement/) permettent d'obtenir une API fonctionnelle.

Si vous n'êtes pas à l'aise avec l'administration de bases de données, vous pouvez installer Docker et lancer la commande suivante :

```bash
docker run -d \
 --name assemblee_postgres \
 -e POSTGRES_PASSWORD=postgres \
 -e POSTGRES_USER=postgres \
 -e POSTGRES_DB=assemblee \
 -v pg_data:/var/lib/postgresql/data \
 -p 5431:5432 \
 ankane/pgvector:latest
```

Elle crée une base de données, que l'on démarre ensuite avec `docker start assemblee_postgres`. La base est accessible à l'adresse `postgres://postgres:postgres@localhost:5431/assemblee?schema=public`.

### Lancer le site

#### Installation

Pour installer les dépendances du projet :

```bash
npm install
```

Copier ensuite `.env.example` en `.env` et y renseigner les bonnes valeurs, notamment `NEXT_PUBLIC_TRICOTEUSES_API_URL`, l'adresse de votre version locale de l'API.

#### Serveur de développement

Pour démarrer le serveur de développement :

```bash
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000) dans un navigateur pour voir le résultat.

Les pages se trouvent dans `app/` (la page d'accueil dans `app/page.tsx`) : elles se mettent à jour automatiquement à chaque modification.

## Visite guidée du code

### Communiquer avec le serveur

L'API utilise [Prisma](https://www.prisma.io/) pour accéder à la base de données.
On récupère dans ce projet les types générés par Prisma grâce à `@prisma/client`.

Par exemple, pour manipuler des amendements :

```ts
import { Amendement } from "@prisma/client";
```

Attention : ces types correspondent à la base de données, alors que l'API renvoie une version sérialisée. Il faut donc convertir les chaînes de caractères en `Date`.

### Organisation des dossiers

- `/app` : les routes du site (routage de Next.js) ;
- `/components` : des composants partagés entre plusieurs pages ;
- `/data` : les fonctions qui interrogent l'API et la base de données, et typent leurs résultats ;
- `/utils` : de petits utilitaires bien pratiques.

À savoir :

- la séparation entre `app` et `components` n'est pas très nette, par habitude prise au début du projet ;
- le projet mêle composants serveur et composants client, sans toujours en faire l'usage optimal.

## Pour aller plus loin

Pour en savoir plus sur Next.js :

- [la documentation de Next.js](https://nextjs.org/docs) : fonctionnalités et API ;
- [Learn Next.js](https://nextjs.org/learn) : un tutoriel interactif (en anglais).

Le [dépôt GitHub de Next.js](https://github.com/vercel/next.js/) accueille aussi les retours et les contributions.
