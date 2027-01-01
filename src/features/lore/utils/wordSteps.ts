import { Selection, TextSelection } from "@tiptap/pm/state";
import type { Transaction } from "@tiptap/pm/state";
import { ReplaceStep } from "@tiptap/pm/transform";
import type { Editor } from "@tiptap/react";

// The page itself keeps the steps for Ctrl+Z, one list for the whole entry. Here a text says what
// counts as a step, and takes the words of another one.

const OWN_STEP = "ownStep";
const PUT_BACK = "putBack";

// For a chosen mention or a new row, which can follow the last letter at once
export function asOwnStep(transaction: Transaction) {
  return transaction.setMeta(OWN_STEP, true);
}

// Letters that come or go. Formats, lists and pasted words are steps of their own.
export function isTyping(transaction: Transaction) {
  const isOwnStep = transaction.getMeta(OWN_STEP) || ["paste", "cut", "drop"].includes(transaction.getMeta("uiEvent"));
  return !isOwnStep && transaction.steps.every((step) => step instanceof ReplaceStep);
}

export function isPutBack(transaction: Transaction): boolean {
  return transaction.getMeta(PUT_BACK) === true;
}

// Without `selection` the cursor goes to where the words have changed
export function putContent(editor: Editor, content: unknown, selection?: unknown) {
  const { state, view, schema } = editor;
  const doc = content ? schema.nodeFromJSON(content) : schema.topNodeType.createAndFill();
  const start = doc && state.doc.content.findDiffStart(doc.content);
  const end = doc && state.doc.content.findDiffEnd(doc.content);
  // The same words
  if (!doc || !end || start === null) {
    return;
  }

  // Paragraphs that haven't changed aren't drawn again
  const transaction = state.tr.replaceWith(0, state.doc.content.size, doc.content);
  transaction.setSelection(
    selection
      ? Selection.fromJSON(transaction.doc, selection)
      : // "Bell Hall" and "Bell" have the same end too, so the beginning counts first
        TextSelection.near(transaction.doc.resolve(end.b + Math.max(0, start - Math.min(end.a, end.b))), -1),
  );
  view.dispatch(transaction.setMeta(PUT_BACK, true).setMeta("preventUpdate", true).setMeta("preventAutolink", true));
}
