import { useInView } from "../../../shared/hooks/useInView.ts";
import { useColorMode } from "../../../shared/hooks/useColorMode.ts";

// Six see-through pictures on top of each other, because the back, the tail and one ear move.
// home-questions.css moves them, and only while the cat can be seen.
export default function SleepingCat() {
  const mode = useColorMode();
  const [setCat, isInView] = useInView();

  return (
    <div ref={setCat} className={`sleeping-cat ${isInView ? "is-dreaming" : ""}`} aria-hidden="true">
      <img src={`/home/sleeping-cat-books-${mode}.webp`} alt="" loading="lazy" />
      <img src="/home/sleeping-cat-back.webp" alt="" loading="lazy" className="cat-back" />
      <img src="/home/sleeping-cat-body.webp" alt="" loading="lazy" />
      <img src="/home/sleeping-cat-tail.webp" alt="" loading="lazy" className="cat-tail" />
      <div className="cat-tilt">
        <img src="/home/sleeping-cat-ear.webp" alt="" loading="lazy" className="cat-ear" />
      </div>
      <img src="/home/sleeping-cat-head.webp" alt="" loading="lazy" />
    </div>
  );
}
