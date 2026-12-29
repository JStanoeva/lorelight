const WIDTHS = [480, 960, 1440];

interface DrawnPictureProps {
  name: string;
  // How wide the picture is on the page, so the browser downloads the file that fits
  sizes: string;
}

// One of the drawings in public/covers. The parent sets the size and must be `relative overflow-hidden`.
export default function DrawnPicture({ name, sizes }: DrawnPictureProps) {
  return (
    <img
      sizes={sizes}
      srcSet={WIDTHS.map((width) => `/covers/${name}-${width}.webp ${width}w`).join(", ")}
      src={`/covers/${name}-960.webp`}
      alt=""
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  );
}
