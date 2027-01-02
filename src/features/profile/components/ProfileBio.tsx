import { useLayoutEffect, useRef, useState } from "react";
import { getTextAttributes } from "../../../shared/utils/writingSystem.ts";

// As many as .profile-bio.is-short shows
const SHORT_LINES = 5;

// Back from an entry finds the page as it was left
let openedBio = "";

// "Read more" always opens at least two lines
function isLongText(text: HTMLElement) {
  return text.scrollHeight > (SHORT_LINES + 1.5) * parseFloat(getComputedStyle(text).lineHeight);
}

// A long bio begins short, so the lore below it stays near
export default function ProfileBio({ bio }: { bio: string }) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isLong, setIsLong] = useState(false);
  const [isOpen, setIsOpen] = useState(bio === openedBio);

  // Before the first paint, so a long bio never stands there whole for a moment
  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;

    const measure = () => setIsLong(isLongText(text));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    // The lines are new ones when their font arrives
    document.fonts.addEventListener("loadingdone", measure);

    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [bio]);

  function handleToggle() {
    openedBio = isOpen ? "" : bio;
    setIsOpen(!isOpen);
  }

  return (
    <>
      <p
        ref={textRef}
        className={isLong && !isOpen ? "profile-bio is-short" : "profile-bio"}
        {...getTextAttributes(bio)}
      >
        {bio}
      </p>
      {isLong && (
        <button type="button" className="profile-bio-more" onClick={handleToggle}>
          {isOpen ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}
