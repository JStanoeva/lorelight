import type { ReactNode } from "react";
import { Link } from "react-router";
import Icon from "../../../shared/components/Icon.tsx";
import SleepingCat from "./SleepingCat.tsx";

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: "What kinds of lore can I create?",
    answer:
      "There are 14 categories, including characters, locations, history, magic and flora. Each comes with an illustrated cover and suggestions for fields. You can start with just a name.",
  },
  {
    question: "Can I publish just one entry?",
    answer:
      "Yes. Make the project public, then publish the entry you want to share. It will appear in the catalogue. The other entries stay private until you choose to publish them.",
  },
  {
    question: "Can I read without an account?",
    answer: (
      <>
        Yes. Anyone can <Link to="/lore">browse the catalogue</Link> and read public entries. An account lets you write
        your own lore, appreciate other writers’ work and save favourites.
      </>
    ),
  },
  {
    question: "Who can see my constellation?",
    answer:
      "Anyone who visits your profile can see the public entries you’ve saved and follow them back to their authors.",
  },
];

export default function HomeQuestions() {
  return (
    <section className="home-questions" aria-labelledby="questions-title">
      <div className="questions-head">
        <h2 id="questions-title">A few questions</h2>
        <SleepingCat />
      </div>
      <div className="answers">
        {QUESTIONS.map(({ question, answer }) => (
          <details key={question}>
            <summary>
              {question}
              <Icon name="chevronDown" size={18} />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
