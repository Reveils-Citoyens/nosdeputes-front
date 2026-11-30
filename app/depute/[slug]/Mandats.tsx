import * as React from "react";

import { List, ListItem, Box, Paper, Stack, Typography } from "@mui/material";
import { Mandat, Organe } from "@prisma/client";
import { getActeurMandats } from "@/data/getActeurMandats";
import { organeTranslations } from "@/components/contents";
import InfoDialogIcon from "@/components/InfoDialog/InfoDialogIcon";
import MuiLink from "@mui/material/Link";
import Link from "@/components/navigation/NavigationLink";
import { TYPES_CONTROLE, getOrganesControle } from "@/data/mongo/controleAN";
import { statutControle } from "@/lib/controle";
import { getDossiersDesCmp } from "@/data/mongo/cmpDossiers";

// Mandat de depute, et mandat d'appartenance au group parlementaire
const ignoredTypeOrgane = ["ASSEMBLEE", "GP", "PARPOL"];

/**
 * Ordre des rubriques, du travail législatif vers la représentation : la
 * commission permanente d'abord (chaque député siège dans l'une des huit,
 * c'est là que se fait l'essentiel de l'examen des textes), puis les
 * fonctions de direction de l'Assemblée, les délégations, les commissions
 * d'enquête et les missions, les
 * commissions mixtes paritaires, les groupes d'études et d'amitié, enfin les
 * organismes extérieurs. Un type absent de la liste vient en dernier.
 */
const order = [
  "COMPER",
  "CNPS",
  "BUREAU",
  "CONFPT",
  "DELEG",
  "DELEGBUREAU",
  "CNPE", // commissions d'enquête (code de l'Assemblée)
  "MISINFO",
  "MISINFOCOM",
  "MISINFOPRE",
  "COMNL",
  "CMP",
  "GE",
  "GEVI",
  "GA",
  "ORGEXTPARL",
  "API",
];
const rangType = (type: string) => {
  const rang = order.indexOf(type);
  return rang === -1 ? order.length : rang;
};

/**
 * Dans une rubrique, les fonctions avant les simples membres : une présidence
 * de groupe d'amitié ne doit pas se perdre au milieu de la liste.
 */
function rangQualite(qualite: string | null | undefined): number {
  const q = (qualite ?? "").toLowerCase();
  if (/^pr[ée]sident/.test(q)) return 0;
  if (/^vice-pr[ée]sident/.test(q)) return 1;
  if (/^questeur/.test(q)) return 2;
  if (/^secr[ée]taire/.test(q)) return 3;
  if (/^rapporteu/.test(q)) return 4;
  if (!q.startsWith("membre")) return 5; // autre fonction
  if (q === "membre") return 6;
  return 7; // membre titulaire, suppléant…
}

/** Au-delà, une rubrique montre ses premières lignes et replie les autres. */
const LIGNES_VISIBLES = 4;
const SEUIL_REPLI = 6;

type MandatsPerType = Record<
  string,
  (Pick<Organe, "libelle" | "libelleAbrev"> &
    Pick<Mandat, "libQualiteSex" | "organeRefUid" | "dateFin"> & {
      /** Page de l'organe sur le site, quand il en a une. */
      lien: string | null;
      /** Commission d'enquête ou mission achevée (close, ou rapport publié). */
      achevee: boolean;
    })[]
>;

/**
 * Commissions d'enquête et missions d'information : elles ont leur page
 * (/controle/…), avec réunions, comptes rendus et composition.
 */
const TYPES_AVEC_PAGE = new Set(Object.keys(TYPES_CONTROLE));

/**
 * Lien d'un organe : la page d'une commission d'enquête ou d'une mission
 * d'information ; pour une commission permanente, les dossiers dont elle est
 * saisie au fond ; pour une commission mixte paritaire, le dossier du texte.
 */
function lienOrgane(
  typeOrgane: string,
  organeRefUid: string | null | undefined,
  dossiersDesCmp: Record<string, string>
): string | null {
  if (!organeRefUid) return null;
  if (TYPES_AVEC_PAGE.has(typeOrgane)) return `/controle/${organeRefUid}`;
  if (typeOrgane === "COMPER") return `/dossiers?commission=${organeRefUid}`;
  if (typeOrgane === "CMP") return dossiersDesCmp[organeRefUid] ?? null;
  return null;
}

export default async function Mandats({ acteurUid }: { acteurUid: string }) {
  // Statut des commissions d'enquête et missions (en cache) : même règle que
  // leur page et la liste « Contrôle et enquêtes ».
  const [mandats, controle, dossiersDesCmp] = await Promise.all([
    getActeurMandats(acteurUid),
    getOrganesControle(),
    getDossiersDesCmp(),
  ]);
  const acheves = new Set(controle.filter((o) => statutControle(o) === "termine").map((o) => o.uid));

  const mandatsPerType = mandats
    .filter((m) => m.typeOrgane && !ignoredTypeOrgane.includes(m.typeOrgane))
    .reduce((acc, mandat) => {
      const organe = mandat.organeRef;

      if (!organe || !mandat.typeOrgane) {
        return acc;
      }
      const { libQualiteSex, typeOrgane, organeRefUid, dateFin } = mandat;

      return {
        ...acc,
        [typeOrgane]: [
          ...(acc[typeOrgane] ?? []),
          {
            organeRefUid,
            libelle: organe?.libelle,
            libelleAbrev: organe?.libelleAbrev,
            libQualiteSex,
            dateFin,
            lien: lienOrgane(typeOrgane, organeRefUid, dossiersDesCmp),
            achevee: !!organeRefUid && acheves.has(organeRefUid),
          },
        ],
      };
    }, {} as MandatsPerType);

  const types = Object.keys(mandatsPerType).sort((a, b) => rangType(a) - rangType(b));

  return (
    <Paper sx={{ p: 2, bgcolor: "grey.100", width: 300, borderRadius: "16px" }} elevation={0}>
      <Stack direction="column" spacing={2}>
        <Typography variant="subtitle1" fontWeight={"bold"}>Responsabilités</Typography>

        {types.map((type) => (
          <Box key={type}>
            <Typography variant="body2" fontWeight="light" color="grey.600">
              {organeTranslations[type] ?? type}{" "}
              <Box component="span" sx={{ 
                display: 'inline-flex', 
                ml: 0.5,
                verticalAlign: 'text-bottom',
                '& button': { 
                  p: 0, 
                  minWidth: 0, 
                  height: 'auto',
                  lineHeight: 0
                },
                '& svg': { 
                  fontSize: '1rem',
                  color: 'grey.400' 
                }
              }}>
                <InfoDialogIcon category="organe" item={type} />
              </Box>

              
            </Typography>
            <ListeMandats
              lignes={mandatsPerType[type]
                .filter(({ libQualiteSex, organeRefUid }) => {
                  if (libQualiteSex !== "Membre") {
                    return true;
                  }
                  return (
                    // Display "Membre" mandat if it's the unique mandat in the organe (avoid duplicate with membre + president, or secretaire, ...)
                    mandatsPerType[type].filter(
                      (item) => item.organeRefUid === organeRefUid
                    ).length === 1
                  );
                })
                .sort((a, b) => rangQualite(a.libQualiteSex) - rangQualite(b.libQualiteSex))}
            />
          </Box>
        ))}
      </Stack>
    </Paper>
  );
}

type Ligne = MandatsPerType[string][number];

function LigneMandat({ libelle, libQualiteSex, lien, achevee }: Ligne) {
  return (
    <ListItem disablePadding sx={{ display: "list-item", mb: 0.5 }}>
      <Typography variant="body2" fontWeight="medium">
        {lien ? (
          // Soulignement gris discret : cliquable sans rompre la lecture de la liste.
          <MuiLink
            component={Link}
            href={lien}
            color="inherit"
            underline="always"
            sx={{
              textDecorationColor: "rgba(0, 0, 0, 0.25)",
              textUnderlineOffset: 2,
              "&:hover": { textDecorationColor: "currentColor" },
            }}
          >
            {libelle}
          </MuiLink>
        ) : (
          libelle
        )}
        {libQualiteSex && ` (${libQualiteSex})`}
        {achevee ? (
          // Même mot et mêmes gris que le statut des listes de contrôle.
          <Box
            component="span"
            sx={{
              display: "inline-block",
              ml: 0.75,
              px: 0.75,
              bgcolor: "#e2e8f0",
              color: "#334155",
              fontSize: "0.7rem",
              fontWeight: 600,
              lineHeight: "18px",
              borderRadius: "999px",
              whiteSpace: "nowrap",
              verticalAlign: "1px",
            }}
          >
            Achevée
          </Box>
        ) : null}
      </Typography>
    </ListItem>
  );
}

/**
 * Lignes d'une rubrique. Une longue rubrique (groupes d'amitié, commissions
 * mixtes paritaires, une par texte) montre ses premières lignes — les
 * fonctions d'abord — et replie les autres dans un <details>, sans script :
 * ce composant est rendu côté serveur.
 */
function ListeMandats({ lignes }: { lignes: Ligne[] }) {
  const repli = lignes.length >= SEUIL_REPLI;
  const visibles = repli ? lignes.slice(0, LIGNES_VISIBLES) : lignes;
  const repliees = repli ? lignes.slice(LIGNES_VISIBLES) : [];
  // Deux organes peuvent porter le même libellé (commissions mixtes
  // paritaires successives sur un même texte) : la clé porte l'organe.
  const cle = (l: Ligne) => `${l.organeRefUid}-${l.libQualiteSex}`;
  return (
    <>
      <List sx={{ listStyleType: "disc", pl: 2.5 }}>
        {visibles.map((l) => (
          <LigneMandat key={cle(l)} {...l} />
        ))}
      </List>
      {repliees.length ? (
        <Box
          component="details"
          sx={{
            "& > summary": {
              cursor: "pointer",
              fontSize: "0.8rem",
              color: "grey.600",
              listStyle: "none",
              "&::-webkit-details-marker": { display: "none" },
              "&:hover": { color: "text.primary" },
            },
            "& > summary::after": { content: '" ▾"' },
            "&[open] > summary::after": { content: '" ▴"' },
            "&[open] > summary .voir": { display: "none" },
            "&:not([open]) > summary .masquer": { display: "none" },
          }}
        >
          <summary>
            <span className="voir">Voir les {repliees.length} autres</span>
            <span className="masquer">Masquer</span>
          </summary>
          <List sx={{ listStyleType: "disc", pl: 2.5 }}>
            {repliees.map((l) => (
              <LigneMandat key={cle(l)} {...l} />
            ))}
          </List>
        </Box>
      ) : null}
    </>
  );
}
