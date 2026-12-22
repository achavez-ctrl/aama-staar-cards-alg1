import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("every media action has a playable file for its deck", () => {
  const cues = JSON.parse(readFileSync(new URL("../public/media-cues.json", import.meta.url), "utf8"));
  const deckDir = new URL("../public/__cursor/assets/decks/", import.meta.url);
  let actions = 0;
  let decks = 0;
  for (const [deckId, cue] of Object.entries(cues.decks)) {
    decks += 1;
    const deck = JSON.parse(readFileSync(new URL(`${deckId}.json`, deckDir), "utf8"));
    const mediaActions = (deck.actions || []).filter((action) => action.action === "media");
    actions += mediaActions.length;
    for (const action of mediaActions) {
      const source = action.slide ? cue.slides && cue.slides[String(action.slide)] : cue.masterAudio;
      assert.ok(source, `${deckId} slide ${action.slide}`);
      assert.equal(existsSync(new URL(`../public/__cursor/assets/${source}`, import.meta.url)), true, source);
    }
  }
  assert.equal(decks, 48);
  assert.equal(actions, 74);
});
