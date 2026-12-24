import { FAQ_ITEMS } from "../constants/faq.ts";
import { SECTION_IDS } from "../constants/homeSections.ts";
import { useSectionReveal } from "../hooks/useSectionReveal.ts";
import FaqItem from "./FaqItem.jsx";
import SectionHeading from "./SectionHeading.jsx";

export default function FaqSection() {
  const setSectionElement = useSectionReveal();

  return (
    <section
      ref={setSectionElement}
      id={SECTION_IDS.faq}
      aria-labelledby="faq-title"
      className="home-section faq-section"
    >
      <div className="home-container">
        <SectionHeading titleId="faq-title" numeral="III" eyebrow="FAQ" title="Questions, answered">
          Short answers about accounts, privacy and sharing.
        </SectionHeading>

        <ul className="faq-list mt-12 lg:mt-16">
          {FAQ_ITEMS.map((item) => (
            <FaqItem key={item.id} item={item} />
          ))}
        </ul>
      </div>
    </section>
  );
}
