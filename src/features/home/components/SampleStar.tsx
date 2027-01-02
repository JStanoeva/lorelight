import DrawnPicture from "../../../shared/components/DrawnPicture.tsx";
import Icon from "../../../shared/components/Icon.tsx";
import CategoryLabel from "../../lore/components/CategoryLabel.tsx";

interface SampleStarProps {
  title: string;
  world: string;
  picture: string;
  // The thread starts at this star and leads to the next one
  isThreaded?: boolean;
}

export default function SampleStar({ title, world, picture, isThreaded = false }: SampleStarProps) {
  return (
    <article className="saved-star">
      {isThreaded && (
        <svg viewBox="0 0 100 40" className="star-thread" aria-hidden="true" focusable="false">
          <path
            d="M0 40C38 38 57 -1 88 0S126 24 156 16"
            fill="none"
            stroke="currentColor"
            strokeDasharray="2.2 2.8"
            strokeLinecap="round"
          />
          <path d="M88 -5Q89 0 92 0Q89 0 88 5Q87 0 84 0Q87 0 88 -5" className="fill-gold" />
        </svg>
      )}
      <span className="star-mark">
        <Icon name="starFive" size={21} className="fill-current" />
      </span>
      <div className="star-picture">
        <DrawnPicture name={picture} sizes="(max-width: 47.5rem) 10rem, 17rem" />
      </div>
      <CategoryLabel value="location" />
      <h3>{title}</h3>
      <p>{world}</p>
    </article>
  );
}
