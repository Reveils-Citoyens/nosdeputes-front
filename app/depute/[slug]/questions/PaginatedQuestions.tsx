"use client";
import * as React from "react";
import type { QuestionActeur } from "@/data/mongo/questionsAN";
import type { VideoQuestion } from "@/data/videosQuestions";
import type { PaginatedResponse } from "@/data/pagination";
import { lireJson } from "@/lib/lireJson";
import ErreurChargement from "@/components/ErreurChargement";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Alert, Box, Stack, Tooltip, Typography } from "@mui/material";
import Pagination from "@/components/Pagination";
import QuestionCard from "./QuestionCard";
import SearchInput from "@/components/SearchInput";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import debounce from "@/utils/debounce";
import { DeputeListSkeleton } from "@/components/navigation/DeputeTabSkeleton";
import {
  BarreFiltres,
  LigneResultat,
  OPTIONS_ORDRE,
  SelectFiltre,
  type Ordre,
} from "@/components/filtres/FiltresListe";

/**
 * Deux onglets de la fiche : questions écrites (QE) d'un côté, questions
 * orales de l'autre — questions au Gouvernement (QG) et questions orales sans
 * débat (QOSD), posées en séance.
 */
export type FamilleQuestions = "ecrites" | "orales";

const FAMILLES: Record<FamilleQuestions, { types: string; nom: string; aucune: string }> = {
  ecrites: { types: "QE", nom: "questions écrites", aucune: "Aucune question écrite enregistrée pour ce député." },
  orales: { types: "QG,QOSD", nom: "questions orales", aucune: "Aucune question orale enregistrée pour ce député." },
};

/** Questions affichées par page. */
const PAR_PAGE = 20;

type Reponse = "" | "avec" | "sans";
const OPTIONS_REPONSE: [Reponse, string][] = [
  ["", "Avec ou sans réponse"],
  ["avec", "Avec réponse"],
  ["sans", "Sans réponse"],
];

/** Questions orales : les deux types, ou l'un d'eux. */
type TypeOrale = "" | "QG" | "QOSD";
const OPTIONS_TYPE_ORALE: [TypeOrale, string][] = [
  ["", "Tous les types"],
  ["QG", "Au Gouvernement"],
  ["QOSD", "Sans débat"],
];

export default function PaginatedQuestions({
  acteurUid,
  famille,
}: {
  acteurUid: string;
  famille: FamilleQuestions;
}) {
  const { types, nom, aucune } = FAMILLES[famille];
  const searchParams = useSearchParams();
  const targetUid = searchParams.get("question");

  const [value, setValue] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [reponse, setReponse] = React.useState<Reponse>("");
  const [typeOrale, setTypeOrale] = React.useState<TypeOrale>("");
  const [ordre, setOrdre] = React.useState<Ordre>("recent");
  // Questions orales : un type choisi restreint la requête à ce type.
  const typesDemandes = famille === "orales" && typeOrale ? typeOrale : types;

  const debouncedSetSearch = React.useMemo(
    () =>
      debounce((next: string) => {
        setSearch(next);
        setPage(1);
      }, 400),
    [],
  );

  const handleSearchChange = (next: string) => {
    setValue(next);
    debouncedSetSearch(next);
  };

  // Lu par une route du site (notre base, l'API Tricoteuses en repli) plutôt
  // que directement dans l'API : sa lenteur faisait afficher « Aucune question ».
  const { data: result, isPending, isError, refetch } = useQuery({
    queryKey: ["questions", acteurUid, famille, page, search, reponse, typeOrale, ordre],
    queryFn: async ({ signal }) =>
      lireJson<PaginatedResponse<QuestionActeur> & { parType?: Record<string, number> }>(
        `/api/acteurs/${acteurUid}/questions?${new URLSearchParams({
          page: String(page),
          perPage: String(PAR_PAGE),
          search,
          types: typesDemandes,
          reponse,
          ordre,
        })}`,
        signal,
      ),
    placeholderData: keepPreviousData,
  });

  const data = React.useMemo(() => result?.data ?? [], [result?.data]);

  // Vidéos des questions orales de la page affichée : lues après la liste
  // (trois appels à l'API Tricoteuses par question), pour ne pas la retarder.
  const uidsOraux = famille === "orales" ? data.map((q) => q.uid).join(",") : "";
  const { data: videos, isPending: videosEnCours } = useQuery({
    queryKey: ["videos-questions", acteurUid, uidsOraux],
    queryFn: async ({ signal }) =>
      lireJson<Record<string, VideoQuestion>>(
        `/api/acteurs/${acteurUid}/questions/videos?${new URLSearchParams({ uids: uidsOraux })}`,
        signal,
      ),
    enabled: uidsOraux.length > 0,
    staleTime: 60 * 60 * 1000,
  });
  const pagination = result?.pagination;
  // Questions orales : la carte de la fiche ne compte que les questions orales
  // sans débat ; l'onglet liste aussi les questions au Gouvernement. On le dit.
  const nombreQG = famille === "orales" ? result?.parType?.QG ?? 0 : 0;
  const nombreQOSD = result?.parType?.QOSD ?? 0;
  const decompteTypes = famille === "orales" && !typeOrale && nombreQG > 0;

  // Si une question cible est passée en URL et qu'elle est sur la page
  // courante, on scroll vers elle après le rendu.
  const isOnCurrentPage = React.useMemo(
    () => !!targetUid && data.some((q) => q.uid === targetUid),
    [targetUid, data]
  );

  React.useEffect(() => {
    if (!isOnCurrentPage || !targetUid) return;
    // Délai pour laisser l'accordéon s'ouvrir et le DOM se peindre
    const t = setTimeout(() => {
      const el = document.getElementById(`question-${targetUid}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 100);
    return () => clearTimeout(t);
  }, [isOnCurrentPage, targetUid]);

  const filtresModifies = !!reponse || !!typeOrale || ordre !== "recent";
  const effacerFiltres = () => {
    setReponse("");
    setTypeOrale("");
    setOrdre("recent");
    setPage(1);
  };
  const avecPage = <V,>(changer: (v: V) => void) => (v: V) => {
    changer(v);
    setPage(1);
  };

  return (
    <Stack spacing={2}>
      <Box>
        <BarreFiltres
          recherche={
            <SearchInput value={value} onChange={handleSearchChange} placeholder={`Rechercher dans les ${nom}`} />
          }
        >
          {famille === "orales" ? (
            <SelectFiltre
              valeur={typeOrale}
              onChange={avecPage(setTypeOrale)}
              options={OPTIONS_TYPE_ORALE}
              ariaLabel="Type de question"
            />
          ) : null}
          <SelectFiltre
            valeur={reponse}
            onChange={avecPage(setReponse)}
            options={OPTIONS_REPONSE}
            ariaLabel="Réponse du Gouvernement"
          />
          <SelectFiltre
            valeur={ordre}
            onChange={avecPage(setOrdre)}
            options={OPTIONS_ORDRE}
            ariaLabel="Ordre"
            valeurParDefaut="recent"
          />
        </BarreFiltres>
        <LigneResultat
          total={pagination?.total}
          unite={["question", "questions"]}
          resume={[
            // Questions orales, sans filtre de type : la répartition entre les
            // deux types, dans la ligne plutôt qu'en dessous (une ligne de
            // plus, présente ou non selon le député, décalait la liste).
            decompteTypes && `${nombreQG} au Gouvernement`,
            decompteTypes && `${nombreQOSD} sans débat`,
            typeOrale === "QG" && "au Gouvernement",
            typeOrale === "QOSD" && "sans débat",
            reponse === "avec" && "avec réponse",
            reponse === "sans" && "sans réponse",
            ordre === "ancien" && "plus anciennes d'abord",
          ]}
          aide={
            decompteTypes ? (
              <Tooltip
                title="Seules les questions orales sans débat entrent dans le compteur de la fiche. Les questions au Gouvernement du mardi et du mercredi sont réparties entre les députés par leur groupe, selon un contingent hebdomadaire : elles ne mesurent pas une initiative personnelle."
                placement="top"
                arrow
                enterTouchDelay={0}
              >
                <InfoOutlinedIcon
                  tabIndex={0}
                  aria-label="Pourquoi deux types de questions orales"
                  sx={{ fontSize: "0.95rem", color: "grey.500", ml: 0.5, verticalAlign: "-0.15rem", cursor: "help" }}
                />
              </Tooltip>
            ) : null
          }
          onEffacer={filtresModifies ? effacerFiltres : undefined}
        />
      </Box>

      {targetUid && !isOnCurrentPage && !isPending && (
        <Alert severity="info">
          La question demandée n&apos;est pas sur cette page. Utilisez la
          pagination pour la retrouver.
        </Alert>
      )}

      {isError ? (
        <ErreurChargement onRetry={() => refetch()} />
      ) : isPending ? <DeputeListSkeleton variant="qag" showFilters={false} /> : data.length === 0 ? (
        <Box sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
          <Typography>
            {search
              ? `Aucune question ne correspond à « ${search} ».`
              : aucune}
          </Typography>
        </Box>
      ) : (
        <>
          <div>
            {data?.map((question) => (
              <QuestionCard
                key={question.uid}
                question={question}
                defaultExpanded={question.uid === targetUid}
                // Un seul type de question écrite : l'étiquette n'apprendrait rien.
                afficherType={famille === "orales"}
                // Orales seulement : `undefined` pendant la recherche, `null` sans vidéo.
                video={famille === "orales" ? (videosEnCours ? undefined : videos?.[question.uid] ?? null) : null}
              />
            ))}
          </div>
          {/* Sous la liste, comme dans l'onglet Amendements. */}
          <Pagination
            {...pagination}
            page={page}
            setPage={setPage}
            isPending={isPending}
          />
        </>
      )}
    </Stack>
  );
}
