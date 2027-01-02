import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import { useColorMode } from "../../../shared/hooks/useColorMode.ts";
import CottagePicture from "./CottagePicture.tsx";
import StartLink from "./StartLink.tsx";

interface HomeHeroProps {
  isLoggedIn: boolean;
  isAuthLoading: boolean;
}

export default function HomeHero({ isLoggedIn, isAuthLoading }: HomeHeroProps) {
  const mode = useColorMode();

  return (
    <section className="home-hero" aria-labelledby="home-title">
      <CottagePicture key={mode} mode={mode} />
      <div className="home-column">
        <div className="home-invitation">
          <h1 id="home-title">
            A home for the
            <br /> <em>worlds you write.</em>
          </h1>
          <p>
            Gather your characters, places and histories in one quiet space. Keep your lore private or share it with
            other worldbuilders.
          </p>
          {/* Keeps its place until it's known whether somebody is logged in */}
          <div className={`home-actions ${isAuthLoading ? "invisible" : ""}`}>
            <StartLink isLoggedIn={isLoggedIn} />
            <Link to="/lore" className="home-link">
              Explore the catalogue <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
