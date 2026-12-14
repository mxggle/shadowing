import { describe, expect, it } from "vitest";
import { base64Bytes, fitWithin, isImage, MAX_SHOTS, room } from "./screenshots";

describe("screenshots", () => {
  it("takes only as many as still fit", () => {
    expect(room(0, 5)).toBe(MAX_SHOTS);
    expect(room(2, 5)).toBe(1);
    expect(room(MAX_SHOTS, 1)).toBe(0);
    expect(room(1, 1)).toBe(1);
  });

  it("scales down to the longest side, never up", () => {
    expect(fitWithin(2880, 1800, 2400)).toEqual({ w: 2400, h: 1500 });
    expect(fitWithin(1000, 3000, 2400)).toEqual({ w: 800, h: 2400 });
    expect(fitWithin(800, 600, 2400)).toEqual({ w: 800, h: 600 });
  });

  it("counts the bytes behind base64", () => {
    expect(base64Bytes(btoa("abc"))).toBe(3);
    expect(base64Bytes(btoa("abcd"))).toBe(4);
    expect(base64Bytes(btoa("abcde"))).toBe(5);
  });

  it("knows images by type or by name", () => {
    expect(isImage("x", "image/png")).toBe(true);
    expect(isImage("截屏 2026-12-14 10.00.00.png")).toBe(true);
    expect(isImage("photo.HEIC")).toBe(true);
    expect(isImage("notes.txt", "text/plain")).toBe(false);
    expect(isImage("song.mp3")).toBe(false);
  });
});
