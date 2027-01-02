import Loader from "../../../shared/components/Loader.tsx";
import "../styles/constellation-loading.css";

// Lantern light goes from card to card while the saved lore is on its way
export default function ConstellationLoading() {
  return (
    <div className="pin-loading">
      <div className="pin-ghosts" aria-hidden="true">
        <span className="pin-ghost" />
        <span className="pin-ghost" />
        <span className="pin-ghost" />
      </div>
      <Loader label="Loading your constellation…" />
    </div>
  );
}
