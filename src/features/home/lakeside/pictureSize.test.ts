import { describe, expect, it } from "vitest";
import { getCottagePicture, getPictureWidth } from "./pictureSize.ts";

describe("getPictureWidth", () => {
  it("gives phones the small picture, however sharp their screen is", () => {
    expect(getPictureWidth({ width: 360, pixelRatio: 4 })).toBe(1520);
    expect(getPictureWidth({ width: 390, pixelRatio: 3 })).toBe(1520);
  });

  it("gives every window above 760 px at least 1900", () => {
    expect(getPictureWidth({ width: 760, pixelRatio: 1 })).toBe(1520);
    expect(getPictureWidth({ width: 761, pixelRatio: 1 })).toBe(1900);
    expect(getPictureWidth({ width: 1440, pixelRatio: 1 })).toBe(1900);
  });

  it("goes up in quarter steps with the dots of the screen", () => {
    expect(getPictureWidth({ width: 1900, pixelRatio: 1 })).toBe(1900);
    expect(getPictureWidth({ width: 1920, pixelRatio: 1 })).toBe(2280);
    expect(getPictureWidth({ width: 1280, pixelRatio: 2 })).toBe(2660);
  });

  it("stops at twice the drawing", () => {
    expect(getPictureWidth({ width: 3840, pixelRatio: 2 })).toBe(3040);
  });
});

describe("getCottagePicture", () => {
  it("names the file of the mode and the width", () => {
    expect(getCottagePicture("night", { width: 1440, pixelRatio: 1 })).toBe("/home/cottage-night-1900.webp");
    expect(getCottagePicture("day", { width: 390, pixelRatio: 3 })).toBe("/home/cottage-day-1520.webp");
  });
});
