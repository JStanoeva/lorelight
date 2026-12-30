import { describe, expect, it } from "vitest";
import type { StoredField } from "./storedFields.ts";
import { isNumber, withValueType } from "./valueType.ts";

describe("isNumber", () => {
  it("takes numbers as people write them", () => {
    for (const text of ["27", "-12.50", "1,204", "1 000 000", "0,5", ".5", "+3", "−40", "1'250", "٢٧", "२७", " 27 ", "\u200f27", "", "-", "12.", ".", "-."]) {
      expect(isNumber(text), text).toBe(true);
    }
  });

  it("refuses words", () => {
    for (const text of ["twenty-seven", "27 years", "about 30", "1..2", "--3", "12-", "三十", "1\n2"]) {
      expect(isNumber(text), text).toBe(false);
    }
  });
});

describe("withValueType", () => {
  const born: StoredField = {
    id: "1",
    type: "date",
    label: "Born",
    value: "4 September 476",
    date: { calendar: "gregorian", year: 476, month: 9, day: 4 },
    hidden: true,
    cell: { width: 40 },
    textAlign: "end",
  };

  it("keeps the value, its name and everything around it", () => {
    const text = withValueType(born, "detail")!;
    expect(text).toEqual({ ...born, id: text.id, type: "detail", date: undefined });
    expect("date" in text).toBe(false);
    expect(text.id).not.toBe("1");

    const back = withValueType(text, "date")!;
    expect(back).toEqual({ ...born, id: back.id });
  });

  it("changes a field without a value into any kind", () => {
    for (const type of ["detail", "number", "date"]) {
      expect(withValueType({ id: "1", type: "detail", label: "Age", value: " " }, type)).toMatchObject({ type, label: "Age" });
      expect(withValueType({ id: "1", type: "date" }, type)).toMatchObject({ type });
    }
  });

  it("leaves out what's only space", () => {
    expect("value" in withValueType({ id: "1", type: "detail", value: "  " }, "date")!).toBe(false);
    expect(withValueType({ id: "1", type: "detail", value: "27\n" }, "number")).toMatchObject({ value: "27" });
  });

  it("never loses a value that doesn't fit", () => {
    const age: StoredField = { id: "1", type: "detail", label: "Age", value: "about 30" };
    expect(withValueType(age, "number")).toBeNull();
    expect(withValueType(age, "date")).toBeNull();
    expect(withValueType(born, "number")).toBeNull();
    expect(withValueType({ ...age, value: "1,204" }, "number")).toMatchObject({ type: "number", value: "1,204" });
    expect(withValueType({ ...age, type: "number", value: "476" }, "date")).toBeNull();
  });

  it("keeps the words of a date from another calendar", () => {
    const old = { ...born, value: "The 3rd of Thaw", date: { calendar: "thaw", day: 3 } };
    expect(withValueType(old, "detail")).toMatchObject({ type: "detail", value: "The 3rd of Thaw" });
  });
});
