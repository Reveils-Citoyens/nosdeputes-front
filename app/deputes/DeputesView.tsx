"use client";
import * as React from "react";

import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Box from "@mui/material/Box";
import SearchInput from "@/components/SearchInput";
import { BarreFiltres, SelectFiltre } from "@/components/filtres/FiltresListe";

type Classement = "groupPolitique" | "alphabetique";
const OPTIONS_CLASSEMENT: [Classement, string][] = [
  ["groupPolitique", "Par groupe politique"],
  ["alphabetique", "Par ordre alphabétique"],
];

import Link from "next/link";

import DeputeCard from "@/components/folders/DeputeCard";
import { comparerDeputes } from "./groupDeputes";
import CircleDiv from "@/icons/CircleDiv";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import { Acteur, Mandat, Organe } from "@prisma/client";
import { DeputeFilterProps } from "./DeputesFilter";
import { departements } from "./structureCircos";
import { formatCirco } from "@/utils/formatCirco";
import { normalizeForSearch } from "@/lib/strings";
import type { DeputeListItem } from "./deputeListItem";

function GroupPolitiqueHeader({
  itemKey,
  group,
  nbDeputes,
}: {
  itemKey: string;
  nbDeputes: number;
  group: Organe | undefined;
}) {
  return (
    <AccordionSummary
      expandIcon={<ExpandMoreIcon />}
      aria-controls={`${itemKey}-content`}
      id={`${itemKey}-header`}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <CircleDiv color={group?.couleurAssociee ?? "gray"} size={11} />
        <Typography>
          {group ? (
            <>
              {group.libelle}{" "}
              (<strong>{group.libelleAbrev}</strong>)
            </>
          ) : "Groupe non renseigné"}{" "}
          — {nbDeputes} {nbDeputes > 1 ? "députés" : "député"}
        </Typography>
      </Stack>
    </AccordionSummary>
  );
}

function NameHeader({
  itemKey,
  nbDeputes,
}: {
  itemKey: string;
  nbDeputes: number;
}) {
  return (
    <AccordionSummary
      expandIcon={<ExpandMoreIcon />}
      aria-controls={`${itemKey}-content`}
      id={`${itemKey}-header`}
    >
      <Typography>
        {itemKey} - {nbDeputes} {nbDeputes > 1 ? "députés" : "député"}
      </Typography>
    </AccordionSummary>
  );
}

function Deputes({
  deputes,
  groups,
  grouping,
}: {
  deputes: DeputeListItem[];
  groups: Record<string, Organe>;
  grouping: "groupPolitique" | "alphabetique";
}) {
  return (
    <Box
      sx={{
        display: "grid",
        alignItems: "center",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
        rowGap: 1.5,
        columnGap: 4,
      }}
    >
      {[...deputes]
        .sort(comparerDeputes)
        .map((depute) => {
          const {
            uid,
            urlImage,
            nom,
            prenom,
            slug,
            groupeParlementaireUid,
            mandatPrincipal,
          } = depute;
          const auGouvernement =
            "auGouvernement" in depute && depute.auGouvernement === true;

          const groupeParlementaire =
            groupeParlementaireUid && groups[groupeParlementaireUid];
          return (
            <DeputeCard
              key={uid}
              slug={slug}
              prenom={prenom}
              nom={nom}
              urlImage={urlImage}
              auGouvernement={auGouvernement}
              // Membre du Gouvernement : son mandat principal est sa fonction
              // ministérielle, sans circonscription à afficher.
              secondaryText={
                auGouvernement ? undefined : formatCirco(mandatPrincipal?.numCirco, mandatPrincipal?.departement)
              }
              // Par ordre alphabétique, le groupe n'est plus donné par la
              // section : pastille mini à côté du nom.
              groupeBadge={
                grouping === "alphabetique" && groupeParlementaire
                  ? {
                      abrev: groupeParlementaire.libelleAbrev,
                      couleur: groupeParlementaire.couleurAssociee,
                      libelle: groupeParlementaire.libelle,
                    }
                  : null
              }
              isFullCardLink
            />
          );
        })}
    </Box>
  );
}

interface DeputesViewProps extends DeputeFilterProps {
  numeroDepartement: string | null;
  /** Groupe politique filtré (paramètre ?groupe=), ou null. */
  groupeUid: string | null;
}

export default function DeputesView({
  deputes,
  uidPerGroup,
  uidPerNom,
  groups,
  numeroDepartement,
  groupeUid,
}: DeputesViewProps) {
  const [grouping, setGrouping] = React.useState<Classement>("groupPolitique");
  const [search, setSearch] = React.useState("");

  const uidGroup = grouping === "groupPolitique" ? uidPerGroup : uidPerNom;

  const AccordionHeader =
    grouping === "groupPolitique" ? GroupPolitiqueHeader : NameHeader;

  // Compte cohérent avec ce qui est réellement affiché, dans les deux vues :
  // les députés qui siègent. Les membres du Gouvernement (sans groupe : leur
  // mandat est suspendu, leur suppléant siège) sont listés à part, en fin de
  // page. Les filtres recherche / département s'appliquent au compteur.
  const selectedDeptName = numeroDepartement !== null
    ? (departements.find((d) => d.numeroDepartement === numeroDepartement)?.nomDepartement ?? null)
    : null;

  const correspond = ({ nom, prenom, mandatPrincipal, groupeParlementaireUid }: DeputeListItem) =>
    (groupeUid === null || groupeParlementaireUid === groupeUid) &&
    (!search ||
      normalizeForSearch(`${nom} ${prenom} ${mandatPrincipal?.departement ?? ""}`).includes(
        normalizeForSearch(search)
      )) &&
    (selectedDeptName === null ||
      mandatPrincipal?.departement?.toLowerCase() === selectedDeptName.toLowerCase());

  const membresGouvernement = (uidPerGroup[""] ?? []).map((uid) => deputes[uid]);
  const membresGouvernementVisibles = membresGouvernement.filter(correspond);

  const visibleDeputes = Object.values(deputes).filter((depute) => {
    const { nom, prenom, mandatPrincipal, groupeParlementaireUid } = depute;

    if (!mandatPrincipal || mandatPrincipal.dateFin !== null) return false;

    if (!groupeParlementaireUid) return false;
    if (groupeUid !== null && groupeParlementaireUid !== groupeUid) return false;

    if (
      search &&
      !normalizeForSearch(
        `${nom} ${prenom} ${mandatPrincipal?.departement ?? ""}`
      ).includes(normalizeForSearch(search))
    ) {
      return false;
    }

    if (
      selectedDeptName !== null &&
      mandatPrincipal?.departement?.toLowerCase() !== selectedDeptName.toLowerCase()
    ) {
      return false;
    }

    return true;
  }).length;


  const filterIsActive = !!search || numeroDepartement !== null || groupeUid !== null;
  return (
    <Stack direction="column">
      <Typography variant="h3" component="h1" fontWeight="bold">
        {visibleDeputes} Députés
      </Typography>
      {/* Sans groupe : sans objet quand la liste est filtrée par groupe. */}
      {membresGouvernement.length > 0 && groupeUid === null ? (
        <Typography fontWeight="light">
          plus {membresGouvernement.length} membres du Gouvernement, mandat de député suspendu
        </Typography>
      ) : null}
      {/* Même barre que les listes de la fiche député (components/filtres). */}
      <Box sx={{ my: 2 }}>
        <BarreFiltres
          recherche={
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Rechercher un député"
              ariaLabel="Rechercher un député"
            />
          }
        >
          <SelectFiltre
            valeur={grouping}
            onChange={setGrouping}
            options={OPTIONS_CLASSEMENT}
            ariaLabel="Classement"
            valeurParDefaut="groupPolitique"
          />
        </BarreFiltres>
      </Box>
      {Object.keys(uidGroup).filter((key) => key !== "")
        // Par groupe : du plus nombreux au moins nombreux ; par ordre
        // alphabétique : de A à Z.
        .sort((a, b) =>
          grouping === "alphabetique" ? a.localeCompare(b, "fr") : uidGroup[b].length - uidGroup[a].length
        )
        .map((key) => {
          const deputesUids = uidGroup[key];
          const filteredDeputes = deputesUids.map((uid) => deputes[uid]).filter(correspond);

          if (filteredDeputes.length === 0) {
            return null;
          }

          return (
            <Accordion
              // Un seul groupe affiché (filtre de groupe) : ouvert d'emblée. La
              // clé change avec le filtre, pour que l'accordéon déjà affiché
              // s'ouvre aussi quand on choisit le groupe dans le menu.
              key={`${key}-${groupeUid ?? ""}`}
              disableGutters
              elevation={0}
              defaultExpanded={groupeUid !== null && grouping === "groupPolitique"}
              slotProps={{ transition: { unmountOnExit: true } }}
            >
              <AccordionHeader
                key={key}
                itemKey={key}
                group={groups[key]}
                nbDeputes={filteredDeputes.length}
              />
              <AccordionDetails>
                <Deputes
                  deputes={filteredDeputes}
                  groups={groups}
                  grouping={grouping}
                />
              </AccordionDetails>
            </Accordion>
          );
        })}
      {membresGouvernementVisibles.length > 0 ? (
        <Accordion disableGutters elevation={0} slotProps={{ transition: { unmountOnExit: true } }}>
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            aria-controls="gouvernement-content"
            id="gouvernement-header"
          >
            <Typography>
              Membres du Gouvernement, mandat de député suspendu — {membresGouvernementVisibles.length}{" "}
              {membresGouvernementVisibles.length > 1 ? "personnes" : "personne"}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Deputes deputes={membresGouvernementVisibles} groups={groups} grouping="alphabetique" />
          </AccordionDetails>
        </Accordion>
      ) : null}
    </Stack>
  );
}
