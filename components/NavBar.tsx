"use client";

import * as React from "react";
import { useNavigationPathname } from "@/components/navigation/PageNavigation";
import Link from "@/components/navigation/NavigationLink";
import Image from "next/image";
import { Menu as MenuIcon, Close as CloseIcon } from "@mui/icons-material";
import NavSearchBar from "./NavSearchBar";

export interface NavigationItem {
  name: string;
  href: string;
}

interface NavBarProps {
  navigation: NavigationItem[];
}

export function NavBar({ navigation }: NavBarProps) {
  const pathname = useNavigationPathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  React.useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  return (
    <>
      <nav className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-gray-100 h-20 transition-all duration-300">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-full">
          <div className="flex justify-between items-center h-full">
            {/* --- GAUCHE : Logo --- */}
            <div className="flex-shrink-0 flex items-center">
              <Link
                href="/"
                aria-current={pathname === "/" ? "page" : undefined}
                className="flex items-center gap-3 group relative z-50"
              >
                <Image
                  src="/logo-nav.png"
                  alt="Logo"
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-lg"
                ></Image>
                <span className="text-lg font-extrabold tracking-tight uppercase text-slate-900 whitespace-nowrap">
                  Nos Députés
                </span>
              </Link>
            </div>

            {/* --- CENTRE : Navigation Desktop (Cachée sur mobile) --- */}
            <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <OngletsNavigation navigation={navigation} pathname={pathname} />
            </div>

            {/* --- DROITE : Menu Mobile (Hamburger) --- */}
            <div className="flex md:hidden">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors relative z-50"
                aria-label="Menu principal"
              >
                {isMobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
              </button>
            </div>

            {/* --- DROITE : Mini Search Desktop --- */}
            <div className="hidden md:flex items-center justify-end w-[260px]">
              <NavSearchBar />
            </div>
          </div>
        </div>
      </nav>

      {/* --- Overlay Menu Mobile --- */}
      <div
        aria-hidden={!isMobileMenuOpen}
        inert={!isMobileMenuOpen}
        className={`fixed inset-0 z-40 bg-white transform transition-transform duration-300 ease-in-out md:hidden ${
          isMobileMenuOpen
            ? "translate-y-0 opacity-100"
            : "-translate-y-full opacity-0 pointer-events-none"
        }`}
        style={{ top: "80px" }}
      >
        <div className="flex flex-col items-center pt-8 px-6 space-y-4">
          {/* Search mobile */}
          <div className="w-full pb-2">
            <NavSearchBar mobile />
          </div>

          {navigation.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              onNavigate={() => setIsMobileMenuOpen(false)}
              className={`w-full text-center py-4 text-lg font-bold border-b border-gray-100 uppercase tracking-widest transition-colors ${pathname === item.href ? "bg-gray-100 text-black" : "text-gray-800 hover:bg-gray-50"}`}
            >
              {item.name}
            </Link>
          ))}

          <div className="pt-8">
            <p className="text-xs text-gray-400 uppercase tracking-widest">
              Réveils Citoyens
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Onglets de la barre de navigation, avec une pastille noire qui glisse de
 * l'onglet quitté vers l'onglet ouvert (au clic : la navigation optimiste
 * donne aussitôt la destination).
 *
 * - Avant la première mesure (rendu serveur, hydratation), l'onglet actif
 *   porte lui-même le fond noir : rien ne manque au premier affichage. La
 *   pastille prend le relais avant d'être peinte (useLayoutEffect).
 * - Première apparition, ou retour depuis une page hors onglets : la pastille
 *   se pose d'emblée, sans glisser ni fondu (un fondu laisserait un instant le
 *   texte blanc sur fond clair) ; ensuite seulement elle glisse.
 * - Glissement de 300 ms, accéléré puis freiné (courbe symétrique) : une
 *   courbe très rapide au départ faisait parcourir l'essentiel du trajet en
 *   100 ms, et le mouvement passait pour un saut.
 * - Sans animation si le système le demande (prefers-reduced-motion).
 */
function OngletsNavigation({ navigation, pathname }: { navigation: NavigationItem[]; pathname: string | null }) {
  const conteneur = React.useRef<HTMLDivElement>(null);
  const onglets = React.useRef(new Map<string, HTMLAnchorElement>());
  const [pastille, setPastille] = React.useState<{ left: number; width: number; glisse: boolean } | null>(null);
  const actif = navigation.find((item) => item.href === pathname)?.href ?? null;

  const placer = React.useCallback(
    (glisse: boolean) => {
      const onglet = actif ? onglets.current.get(actif) : null;
      if (!onglet || !conteneur.current) {
        setPastille(null);
        return;
      }
      const left = onglet.offsetLeft;
      const width = onglet.offsetWidth;
      setPastille((precedente) =>
        // Même place : rien à changer, et surtout pas le mode de transition,
        // qui interromprait un glissement en cours.
        precedente && precedente.left === left && precedente.width === width
          ? precedente
          : {
              left,
              width,
              // Glisse seulement depuis un onglet déjà marqué.
              glisse: glisse && precedente !== null,
            }
      );
    },
    [actif]
  );

  React.useLayoutEffect(() => placer(true), [placer]);

  // Largeurs recalculées si la police se charge ou la fenêtre change. Un seul
  // observateur pour toute la vie de la barre : recréé à chaque changement
  // d'onglet, il se déclenchait aussitôt (comme tout observateur neuf) et
  // replaçait la pastille sans transition, annulant le glissement.
  const placerActuel = React.useRef(placer);
  placerActuel.current = placer;
  React.useEffect(() => {
    if (!conteneur.current || typeof ResizeObserver === "undefined") return;
    const observateur = new ResizeObserver(() => placerActuel.current(false));
    observateur.observe(conteneur.current);
    return () => observateur.disconnect();
  }, []);

  return (
    <div
      ref={conteneur}
      className="relative flex items-center bg-gray-50/80 p-1 rounded-full border border-gray-200/50 shadow-sm backdrop-blur-sm"
    >
      <span
        aria-hidden
        className={`absolute top-1 bottom-1 left-0 rounded-full bg-[#1A1A1B] shadow-md motion-reduce:transition-none ${
          pastille?.glisse ? "transition-[transform,width] duration-300 ease-[cubic-bezier(0.65,0,0.35,1)]" : "transition-none"
        }`}
        style={{
          width: pastille?.width ?? 0,
          transform: `translateX(${pastille?.left ?? 0}px) scale(1.05)`,
          opacity: pastille ? 1 : 0,
        }}
      />
      {navigation.map((item) => {
        const isActive = item.href === actif;
        return (
          <Link
            key={item.name}
            ref={(element: HTMLAnchorElement | null) => {
              if (element) onglets.current.set(item.href, element);
              else onglets.current.delete(item.href);
            }}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={`relative z-10 px-5 py-2.5 rounded-full text-[11px] font-bold tracking-widest uppercase transition-colors duration-300 motion-reduce:transition-none ${
              isActive
                ? `text-white ${pastille ? "" : "bg-[#1A1A1B] shadow-md scale-105"}`
                : "text-gray-500 hover:text-black hover:bg-white/60"
            }`}
          >
            {item.name}
          </Link>
        );
      })}
    </div>
  );
}

