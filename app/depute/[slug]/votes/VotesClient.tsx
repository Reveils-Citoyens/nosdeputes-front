"use client";

import React from "react";
import { Vote, Scrutin, Acteur, Dossier } from "@prisma/client";
import type { VoteActeur } from "@/data/mongo/votesActeurAN";
import type { PaginatedResponse } from "@/data/pagination";
import { lireJson } from "@/lib/lireJson";
import ErreurChargement from "@/components/ErreurChargement";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Stack from "@mui/material/Stack";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import Box from "@mui/material/Box";
import Badge from "@mui/material/Badge";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import TuneIcon from "@mui/icons-material/Tune";
import Typography from "@mui/material/Typography";
import debounce from "@/utils/debounce";
import Pagination from "@/components/Pagination";
import { DeputeVoteCard } from "./DeputeVoteCard";
import SearchInput from "@/components/SearchInput";
import { DeputeListSkeleton } from "@/components/navigation/DeputeTabSkeleton";
import { GLOSSAIRE } from "@/data/glossaire";
import {
  HAUTEUR_FILTRE,
  LigneResultat,
  OPTIONS_ORDRE,
  PastilleFiltre,
  SelectFiltre,
  type Ordre,
} from "@/components/filtres/FiltresListe";

/** Positions du député, dans l'ordre du menu, avec leur libellé. */
const POSITIONS: [string, string][] = [
  ["", "Toutes positions"],
  ["pour", "Pour"],
  ["contre", "Contre"],
  ["abstention", "Abstention"],
  ["nonVotant", "N'a pas voté"],
];

type VoteWithDetails = Vote & {
  scrutinRef: Scrutin & { dossierRef?: Dossier | null };
  ligneGroupe?: VoteActeur["ligneGroupe"];
  dissident?: boolean;
};

/** Groupe proposé dans le filtre « A voté comme ». */
type GroupeFiltre = { groupe: string; couleur: string | null; libelle: string | null };

type VotesClientProps = {
  acteur: Acteur;
  /** Filtre « contre la ligne de son groupe » actif à l'arrivée (?dissidence=1). */
  dissidenceInitiale?: boolean;
  /** Groupes du filtre « A voté comme », dans l'ordre de l'hémicycle. */
  groupes?: GroupeFiltre[];
};

type Delegation = "" | "oui" | "non";
const LIBELLES_DELEGATION: Record<Exclude<Delegation, "">, string> = {
  non: "en personne",
  oui: "par délégation",
};

/** Sigle d'un groupe en pastille à sa couleur. */
function PastilleGroupe({ groupe, couleur }: { groupe: string; couleur: string | null }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-block",
        minWidth: 52,
        textAlign: "center",
        bgcolor: couleur ?? "#78909C",
        color: "#fff",
        fontWeight: 600,
        fontSize: "0.68rem",
        lineHeight: 1,
        borderRadius: "999px",
        px: 1,
        py: 0.5,
      }}
    >
      {groupe}
    </Box>
  );
}

export default function VotesClient({ acteur, dissidenceInitiale = false, groupes = [] }: VotesClientProps) {
  const [value, setValue] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [positionVote, setPositionVote] = React.useState("");
  const [onlySolennel, setOnlySolennel] = React.useState(true);
  const [dissidence, setDissidence] = React.useState(dissidenceInitiale);
  const [delegation, setDelegation] = React.useState<Delegation>("");
  const [commeGroupe, setCommeGroupe] = React.useState("");
  const [ordre, setOrdre] = React.useState<Ordre>("recent");
  const [avancesOuverts, setAvancesOuverts] = React.useState(false);
  const [page, setPage] = React.useState(1);

  const debouncedSetSearch = React.useMemo(
    () =>
      debounce((newSearch: string) => {
        setSearch(newSearch);
        setPage(1);
      }, 500),
    [],
  );

  const handleSearchChange = (next: string) => {
    setValue(next);
    debouncedSetSearch(next);
  };

  // Lu par une route du site (notre base, l'API Tricoteuses en repli) plutôt
  // que directement dans l'API : sa lenteur faisait afficher « Aucun vote ».
  const { data: result, isPending, isError, refetch } = useQuery({
    queryKey: ["votes", page, acteur.uid, positionVote, search, onlySolennel, dissidence, delegation, commeGroupe, ordre],
    queryFn: async ({ signal }) => {
      const parametres = new URLSearchParams({
        page: String(page),
        perPage: "10",
        positionVote,
        search,
        codeTypeVote: onlySolennel ? "SPS" : "",
        dissidence: dissidence ? "1" : "",
        delegation,
        commeGroupe,
        ordre,
      });
      const reponse = await lireJson<PaginatedResponse<VoteActeur>>(
        `/api/acteurs/${acteur.uid}/votes?${parametres}`,
        signal,
      );
      // Dates en chaînes dans le JSON ; la carte les veut en Date.
      return {
        ...reponse,
        data: reponse.data.map((vote) => ({
          ...vote,
          dateVote: vote.dateVote ? new Date(vote.dateVote) : null,
          scrutinRef: {
            ...vote.scrutinRef,
            dateScrutin: vote.scrutinRef.dateScrutin ? new Date(vote.scrutinRef.dateScrutin) : null,
          },
        })),
      };
    },
    placeholderData: keepPreviousData,
  });

  const pagination = result?.pagination;

  // La recherche est faite côté serveur sur toute la liste : aucun filtrage
  // supplémentaire ici, il ne verrait que la page affichée.
  const filteredData = (result?.data as unknown as VoteWithDetails[] | undefined) ?? [];

  // Résumé des filtres : « contre son groupe, pour, scrutins solennels ».
  const resume = [
    dissidence && "contre son groupe",
    commeGroupe && `comme ${commeGroupe}`,
    positionVote && POSITIONS.find(([v]) => v === positionVote)?.[1].toLowerCase(),
    delegation && LIBELLES_DELEGATION[delegation],
    onlySolennel ? "scrutins solennels" : "tous les scrutins publics",
    ordre === "ancien" && "plus anciens d'abord",
  ];
  // Filtres avancés actifs : leur nombre s'affiche sur le bouton « Filtres ».
  const avancesActifs = Number(!!delegation) + Number(!!commeGroupe) + Number(ordre !== "recent");
  // Réglages par défaut : scrutins solennels, toutes positions, sans filtre avancé.
  const filtresModifies = !onlySolennel || dissidence || !!positionVote || avancesActifs > 0;
  const effacerFiltres = () => {
    setOnlySolennel(true);
    setDissidence(false);
    setPositionVote("");
    setDelegation("");
    setCommeGroupe("");
    setOrdre("recent");
    setPage(1);
  };

  return (
    <Box id="liste-votes" sx={{ width: "100%", scrollMarginTop: 120 }}>
      {/* Recherche à gauche, filtres à droite ; sur téléphone, la recherche
          au-dessus et les filtres en dessous. */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" },
          gap: 1.25,
          alignItems: "center",
        }}
      >
        <SearchInput
          value={value}
          onChange={handleSearchChange}
          placeholder="Rechercher un scrutin ou un dossier"
        />

        <Stack
          direction="row"
          alignItems="center"
          gap={1}
          // Retour à la ligne plutôt qu'un défilement : sur téléphone, le bouton
          // « Filtres », en bout de rangée, resterait hors de vue.
          sx={{ flexWrap: "wrap" }}
        >
          <SelectFiltre
            valeur={positionVote}
            onChange={(v) => {
              setPositionVote(v);
              setPage(1);
            }}
            options={POSITIONS}
            ariaLabel="Position de vote"
          />

          <Tooltip title={GLOSSAIRE["scrutin-public-solennel"].definitionCourte} placement="top" arrow>
            <span>
              <PastilleFiltre
                actif={onlySolennel}
                onChange={(actif) => {
                  setOnlySolennel(actif);
                  setPage(1);
                }}
              >
                Solennels
              </PastilleFiltre>
            </span>
          </Tooltip>
          <Tooltip
            title="Votes contraires à la ligne de son groupe : la position suivie par au moins deux tiers de ses votants. Un scrutin où le groupe s'est partagé n'en fait pas partie."
            placement="top"
            arrow
          >
            <span>
              <PastilleFiltre
                actif={dissidence}
                onChange={(actif) => {
                  setDissidence(actif);
                  setPage(1);
                }}
              >
                Contre son groupe
              </PastilleFiltre>
            </span>
          </Tooltip>
          <Badge
            badgeContent={avancesActifs}
            color="primary"
            overlap="circular"
            sx={{ flexShrink: 0, "& .MuiBadge-badge": { bgcolor: "#1A1A1B", fontSize: "0.65rem", minWidth: 18, height: 18 } }}
          >
            <Button
              variant="outlined"
              onClick={() => setAvancesOuverts((o) => !o)}
              aria-expanded={avancesOuverts}
              aria-controls="filtres-avances"
              startIcon={<TuneIcon sx={{ fontSize: "1.1rem !important" }} />}
              sx={{
                height: HAUTEUR_FILTRE,
                borderRadius: "999px",
                px: 1.75,
                textTransform: "none",
                fontWeight: 500,
                fontSize: "0.85rem",
                whiteSpace: "nowrap",
                color: "text.primary",
                bgcolor: avancesOuverts ? "grey.100" : "white",
                borderColor: "#c4c4c4",
                "& .MuiButton-startIcon": { mr: 0.5 },
                "&:hover": { bgcolor: "grey.50", borderColor: "grey.600" },
              }}
            >
              Filtres
            </Button>
          </Badge>
        </Stack>
      </Box>

      {/* Filtres avancés : repliés tant qu'on ne les demande pas. */}
      <Collapse in={avancesOuverts}>
        <Box
          id="filtres-avances"
          sx={{
            mt: 1.25,
            p: 2,
            borderRadius: 3,
            bgcolor: "grey.50",
            border: "1px solid #e0e0e0",
            display: "grid",
            // Deux colonnes : à trois, la bascule de délégation passait sur deux lignes.
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="caption" component="p" fontWeight={600} color="text.secondary" sx={{ mb: 0.75 }}>
              A voté comme le groupe
            </Typography>
            <Select
              value={commeGroupe}
              onChange={(event) => {
                setCommeGroupe(event.target.value);
                setPage(1);
              }}
              displayEmpty
              fullWidth
              size="small"
              inputProps={{ "aria-label": "A voté comme le groupe" }}
              renderValue={(valeur) => {
                const g = groupes.find((x) => x.groupe === valeur);
                return g ? (
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
                    <PastilleGroupe groupe={g.groupe} couleur={g.couleur} />
                    <Typography variant="body2" noWrap>
                      {g.libelle ?? g.groupe}
                    </Typography>
                  </Stack>
                ) : (
                  <Typography variant="body2">N&apos;importe quel groupe</Typography>
                );
              }}
              sx={{ bgcolor: "white", borderRadius: "999px", height: HAUTEUR_FILTRE }}
            >
              <MenuItem value="">N&apos;importe quel groupe</MenuItem>
              {groupes.map((g) => (
                <MenuItem key={g.groupe} value={g.groupe} sx={{ gap: 1 }}>
                  <PastilleGroupe groupe={g.groupe} couleur={g.couleur} />
                  <Typography variant="body2" noWrap>
                    {g.libelle ?? g.groupe}
                  </Typography>
                </MenuItem>
              ))}
            </Select>
            <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.75 }}>
              Scrutins où sa position était la ligne de ce groupe : celle d&apos;au moins deux tiers de ses votants.
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" component="p" fontWeight={600} color="text.secondary" sx={{ mb: 0.75 }}>
              Façon de voter
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={delegation}
              onChange={(_e, valeur: Delegation | null) => {
                if (valeur === null) return;
                setDelegation(valeur);
                setPage(1);
              }}
              aria-label="Façon de voter"
              sx={{
                bgcolor: "white",
                borderRadius: "999px",
                "& .MuiToggleButton-root": {
                  height: HAUTEUR_FILTRE,
                  px: 1.75,
                  textTransform: "none",
                  fontSize: "0.85rem",
                  whiteSpace: "nowrap",
                  borderColor: "#c4c4c4",
                  "&:first-of-type": { borderRadius: "999px 0 0 999px" },
                  "&:last-of-type": { borderRadius: "0 999px 999px 0" },
                  "&.Mui-selected": { bgcolor: "#1A1A1B", color: "#fff", "&:hover": { bgcolor: "#333" } },
                },
              }}
            >
              <ToggleButton value="">Tous</ToggleButton>
              <ToggleButton value="non">En personne</ToggleButton>
              <ToggleButton value="oui">Par délégation</ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="caption" component="p" color="text.secondary" sx={{ mt: 0.75 }}>
              Un député absent peut confier son vote à un collègue, une délégation à la fois.
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" component="p" fontWeight={600} color="text.secondary" sx={{ mb: 0.75 }}>
              Ordre
            </Typography>
            <SelectFiltre
              valeur={ordre}
              onChange={(v) => {
                setOrdre(v);
                setPage(1);
              }}
              options={OPTIONS_ORDRE}
              ariaLabel="Ordre"
              valeurParDefaut="recent"
            />
          </Box>
        </Box>
      </Collapse>

      <LigneResultat
        total={pagination?.total}
        unite={["vote", "votes"]}
        resume={resume}
        onEffacer={filtresModifies ? effacerFiltres : undefined}
      />

      <Stack spacing={2} sx={{ mt: 1.5 }}>
        {isError && <ErreurChargement onRetry={() => refetch()} />}
        {isPending && !isError && <DeputeListSkeleton variant="votes" showFilters={false} />}
        {/* Message si vide */}
        {filteredData.length === 0 && !isPending && !isError && (
          <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
            <Typography>
              {dissidence && !search && !positionVote
                ? `Aucun vote contre la ligne de son groupe${onlySolennel ? " lors des scrutins solennels" : ""}.`
                : "Aucun vote ne correspond à vos critères."}
            </Typography>
            {search && (
              <Typography variant="caption">
                Essayez d&apos;autres mots-clés.
              </Typography>
            )}
          </Box>
        )}

        {filteredData.map((vote) => {
          if (!vote.scrutinRef) return null;
          return (
            <DeputeVoteCard
              key={vote.uid}
              vote={vote}
              scrutin={vote.scrutinRef}
              ligneGroupe={vote.dissident ? vote.ligneGroupe : null}
            />
          );
        })}
      </Stack>

      {!isPending && <Pagination
        {...pagination}
        page={page}
        setPage={setPage}
        isPending={isPending}
      />}
    </Box>
  );
}
