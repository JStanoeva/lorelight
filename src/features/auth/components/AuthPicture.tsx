import Icon from "../../../shared/components/Icon.tsx";
import { useColorMode } from "../../../shared/hooks/useColorMode.ts";

const ARCH_WIDTHS = [364, 728, 1200];
const BAND_WIDTHS = [700, 1050];

export interface AuthPictureProps {
  name: "larkhaven" | "abbey";
  caption: string;
}

// An arched picture beside the form, and a low band above it on narrow windows
export default function AuthPicture({ name, caption }: AuthPictureProps) {
  const mode = useColorMode();

  function getFiles(shape: "arch" | "band", widths: number[]) {
    return widths.map((width) => `/auth/${name}-${shape}-${mode}-${width}.webp ${width}w`).join(", ");
  }

  return (
    <figure className="auth-figure">
      <div className="auth-picture">
        <picture>
          {/* The same width as in auth.css */}
          <source
            media="(max-width: 47.5rem)"
            srcSet={getFiles("band", BAND_WIDTHS)}
            sizes="(max-width: 28.75rem) calc(100vw - 2.5rem), 26.25rem"
          />
          <img
            src={`/auth/${name}-arch-${mode}-728.webp`}
            srcSet={getFiles("arch", ARCH_WIDTHS)}
            sizes="22.75rem"
            alt=""
          />
        </picture>
        <Icon name="flare" size={26} className="auth-picture-star" />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
