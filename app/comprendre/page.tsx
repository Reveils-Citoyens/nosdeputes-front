import * as React from "react";
import ComprendreVue from "./ComprendreVue";

export const metadata = {
  title: "Comprendre — Nos Députés",
  description:
    "Comment une loi est-elle adoptée en France ? Découvrez chaque étape du parcours d'un texte de loi.",
};

export default function ComprendrePage() {
  return <ComprendreVue />;
}
