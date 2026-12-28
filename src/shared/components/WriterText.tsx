import { getTextAttributes } from "../utils/writingSystem.ts";

// A title or name inside a sentence of ours. <bdi> keeps the text's direction to itself, so an
// Arabic title doesn't pull the words around it out of order.
export default function WriterText({ text }: { text: string }) {
  return <bdi {...getTextAttributes(text)}>{text}</bdi>;
}
