import { useAuth } from "../../features/auth/hooks/useAuth.ts";
import CreateSection from "../../features/home/components/CreateSection.tsx";
import CustomizeSection from "../../features/home/components/CustomizeSection.tsx";
import DiscoverSection from "../../features/home/components/DiscoverSection.tsx";
import HomeClosing from "../../features/home/components/HomeClosing.tsx";
import HomeHero from "../../features/home/components/HomeHero.tsx";
import HomeQuestions from "../../features/home/components/HomeQuestions.tsx";
import Ornament from "../../features/home/components/Ornament.tsx";
import "../../features/home/styles/home-page.css";
import "../../features/home/styles/sample-project.css";
import "../../features/home/styles/writer-page.css";
import "../../features/home/styles/saved-sky.css";
import "../../features/home/styles/home-questions.css";

// Loads no data: everything on it is part of the app
export default function HomePage() {
  const { user, isAuthLoading } = useAuth();
  const isLoggedIn = Boolean(user);

  return (
    <div className="home">
      <HomeHero isLoggedIn={isLoggedIn} isAuthLoading={isAuthLoading} />
      <div className="home-column">
        <Ornament />
        <CreateSection />
        <CustomizeSection />
        <DiscoverSection />
        <HomeQuestions />
        <HomeClosing isLoggedIn={isLoggedIn} isAuthLoading={isAuthLoading} />
      </div>
    </div>
  );
}
