import { Amendement, Dossier } from "@prisma/client";
import { PaginatedResponse, extractPaginationMetadata } from "./pagination";
import { cacheTricoteuses } from "./cacheTricoteuses";
import { fetchTricoteuses } from "@/lib/fetchTricoteuses";

export type AmendementWithDossierRef = Amendement & {
  dossierRef?: Dossier | null;
};

type SearchAmendementParams = {
  /**
   * @default 10
   */
  perPage?: number;
  /**
   * @default 0
   */
  page?: number;
  /**
   * @default "numeroOrdreDepot.asc"
   */
  sort?: string;
  search?: string;
  sortAmendement?: string;
  include?: string;
} & (
  | {
      /**
       * L'uid of the document sur le quel porte l'amendment.
       */
      documentRefUid: string;
      /**
       * L'uid of l'auteur de l'amendment.
       */
      acteurRefUid?: string;
      /**
       * L'uid du dossier associé à l'amendement.
       */
      dossierUid?: string;
    }
  | {
      /**
       * L'uid of the document sur le quel porte l'amendment.
       */
      documentRefUid?: string;
      /**
       * L'uid of l'auteur de l'amendment.
       */
      acteurRefUid: string;
      /**
       * L'uid du dossier associé à l'amendement.
       */
      dossierUid?: string;
    }
  | {
      /**
       * L'uid of the document sur le quel porte l'amendment.
       */
      documentRefUid?: string;
      /**
       * L'uid of l'auteur de l'amendment.
       */
      acteurRefUid?: string;
      /**
       * L'uid du dossier associé à l'amendement.
       */
      dossierUid: string;
    }
);

// « effacé », autre état de l'open data, n'y figure pas : il marque des
// fiches vidées par l'Assemblée (ni dépôt ni publication, 4 sur la 17e
// législature), pas un sort d'amendement. « Satisfait ou sans objet » non
// plus : aucun amendement de la 17e législature, le filtre restait vide.
export const sortAmendementPossible = [
  "A discuter",
  "Adopté",
  "En traitement",
  "Irrecevable",
  "Irrecevable 40",
  "Non soutenu",
  "Rejeté",
  "Retiré",
  "Tombé",
] as const;

export async function searchAmendement(
  params: SearchAmendementParams
): Promise<PaginatedResponse<Amendement> | null> {
  const {
    perPage = 10,
    page = 1,
    sort = "numeroOrdreDepot.asc",
    search = "",
    dossierUid,
    documentRefUid,
    acteurRefUid,
    sortAmendement,
    include
  } = params;

  const searchParams = new URLSearchParams({
    perPage: perPage.toString(),
    page: page.toString(),
    sort,
    chambre: "AN",
  });

  if (search) {
    searchParams.set("search", search);
  }
  if (acteurRefUid) {
    searchParams.set("acteurRefUid", acteurRefUid);
  }
  if (dossierUid) {
    searchParams.set("dossierRefUid", dossierUid);
  }
  if (sortAmendement) {
    searchParams.set("sortAmendement", sortAmendement);
  }
  if (documentRefUid) {
    searchParams.set("documentRefUid", documentRefUid);
  }
  if (include) {
    searchParams.set("include", include);
  }
  try {
    const rep = await fetchTricoteuses(
      `${process.env.NEXT_PUBLIC_TRICOTEUSES_API_URL}/amendements?${searchParams}`,
      cacheTricoteuses("activite")
    );

    const { data } = await rep.json();

    const pagination = extractPaginationMetadata(rep, page);

    return {
      data,
      pagination,
    };
  } catch (error) {
    console.error("Error fetching dossier:", error);
    return null;
  }
}
