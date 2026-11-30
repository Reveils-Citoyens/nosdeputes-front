"use client";

import { useQuery } from "@tanstack/react-query";
import type { VoteWithActeur } from "./votes.type";

/**
 * Votes nominatifs d'un scrutin, chargés seulement quand `actif` (au
 * dépliage du détail). Clé de cache commune aux pages dossiers, à la liseuse
 * et à l'onglet Votes des députés : un scrutin déjà ouvert n'est pas rechargé.
 */
export function useScrutinVotes(uid: string, actif: boolean) {
  return useQuery({
    queryKey: ["scrutin-votes", uid],
    enabled: actif,
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<VoteWithActeur[]> => {
      const response = await fetch(`/api/scrutins/${encodeURIComponent(uid)}/votes`, { signal });
      if (!response.ok) throw new Error("Votes unavailable");
      const data = await response.json();
      if (!Array.isArray(data.votes)) throw new Error("Invalid votes response");
      return data.votes;
    },
  });
}
