import Ornament from "./Ornament.tsx";
import StartLink from "./StartLink.tsx";

interface HomeClosingProps {
  isLoggedIn: boolean;
  isAuthLoading: boolean;
}

export default function HomeClosing({ isLoggedIn, isAuthLoading }: HomeClosingProps) {
  return (
    <div className="home-closing">
      <Ornament />
      <div className={isAuthLoading ? "invisible" : undefined}>
        <h2>{isLoggedIn ? "Back to your worlds" : "What will you call your world?"}</h2>
        <StartLink isLoggedIn={isLoggedIn} />
      </div>
    </div>
  );
}
