import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import { isWebp, sliceRange } from "../public/pack.js";

test("a pack range slices one WebP image", () => {
  const packPath = new URL(
    "../public/__cursor/assets/decks/algebra-1-asc-a1-2-c-linear-functions-tables-20-cards.pack",
    import.meta.url,
  );
  const jsonPath = new URL(
    "../public/__cursor/assets/decks/algebra-1-asc-a1-2-c-linear-functions-tables-20-cards.json",
    import.meta.url,
  );
  if (!existsSync(packPath) || !existsSync(jsonPath)) {
    const bytes = Uint8Array.from([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1, 2, 3, 4,
    ]);
    const slice = sliceRange(bytes.buffer, [0, 12]);
    assert.equal(isWebp(slice), true);
    assert.throws(() => sliceRange(bytes.buffer, [8, 20]));
    return;
  }
  const deck = JSON.parse(readFileSync(jsonPath, "utf8"));
  const pack = readFileSync(packPath);
  const buffer = pack.buffer.slice(pack.byteOffset, pack.byteOffset + pack.byteLength);
  assert.equal(buffer.byteLength, deck.packBytes);
  for (const slide of deck.slides) {
    const base = sliceRange(buffer, slide.baseRange);
    const final = sliceRange(buffer, slide.finalRange);
    assert.equal(isWebp(base), true);
    assert.equal(isWebp(final), true);
  }
});
