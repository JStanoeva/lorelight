// Sorts names in every script: Á stands next to A, and "Chapter 2" comes before "Chapter 10"
export const compareNames = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" }).compare;
