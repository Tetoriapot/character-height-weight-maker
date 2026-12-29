import assert from "node:assert/strict";
import test from "node:test";
import {
  initialState, newCharacter, normalizeCharacter, normalizeState, normalizeLibrary,
  weightFor, bmiFor, lockWeight, regenerate, landmarks, pairNotes,
  sharePayload, encodeShare, decodeShare, MAX_SAVED, MAX_CHARACTERS, characterName,
  automaticLayerOrder, moveLayer, insertLayer, removeLayer,
} from "../app/lib/character.ts";

test("legacy characters and shares use standard proportions and keep name, body and weight", () => {
  const c = { ...newCharacter(), name: "以前の設定", gender: "female", bodyType: "large", lockedWeight: 67.5 };
  const legacy = { ...c, age: "toddler", headScale: 1.2 };
  assert.deepEqual(normalizeCharacter(legacy), c);
  assert.deepEqual(normalizeState({ characters: [legacy, legacy] }).characters, [c, c]);
  const saved = normalizeLibrary([{ id: "prev", character: legacy, custom: "保持" }])[0];
  assert.equal(saved.custom, "保持");
  assert.deepEqual(saved.character, legacy);
  assert.deepEqual(normalizeCharacter(saved.character), c);
  const payload = sharePayload(initialState());
  payload.characters[0] = { ...legacy, weight: c.lockedWeight };
  const restored = decodeShare("#c=" + Buffer.from(JSON.stringify(payload)).toString("base64url"));
  assert.equal(restored.characters[0].name, c.name);
  assert.equal(restored.characters[0].bodyType, c.bodyType);
  assert.equal(weightFor(restored.characters[0]), c.lockedWeight);
  assert.deepEqual(landmarks(restored.characters[0]), landmarks(c));
  assert.doesNotMatch(JSON.stringify(sharePayload(restored)), /"age"|"headScale"/);
});

test("groups retain slot order, settings, guide visibility and exact weights", () => {
  assert.equal(MAX_CHARACTERS, 12);
  for (let count = 2; count <= MAX_CHARACTERS; count++) {
    const characters = Array.from({ length: count }, (_, i) => ({
      ...newCharacter(), height: 100 + Math.round(i * 130 / (count - 1)), name: "葵".repeat(39) + i.toString(16), lockedWeight: 61.5 + i,
    }));
    const state = { ...initialState(), characters, showGuides: true, overlay: true, frontSlot: count - 1,
      overlaySpacing: count * 13, overlayTransparency: count * 8 };
    assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(state))), state);
    const hash = "#c=" + encodeShare(state);
    assert.ok(hash.length < 6000);
    assert.deepEqual(sharePayload(decodeShare(hash)), sharePayload(state));
    assert.equal(characterName(newCharacter(), count - 1), "キャラクター" + "ABCDEFGHIJKL"[count - 1]);
    assert.equal(decodeShare(hash).frontSlot, count - 1);
    assert.equal(decodeShare(hash).overlay, true);
    assert.equal(decodeShare(hash).overlaySpacing, state.overlaySpacing);
    assert.equal(decodeShare(hash).overlayTransparency, state.overlayTransparency);
    state.showWeight = false;
    state.showBmi = false;
    const hidden = sharePayload(state);
    assert.doesNotMatch(JSON.stringify(hidden), /"weight"|"seed"|manualWeight|lockedWeight/);
    assert.deepEqual(sharePayload(decodeShare("#c=" + encodeShare(state))), hidden);
    state.mode = "object";
    assert.deepEqual(sharePayload(state).characters, hidden.characters.slice(0, 1));
    assert.ok(!("frontSlot" in sharePayload(state)) && !("overlay" in sharePayload(state)));
    assert.ok(!("overlaySpacing" in sharePayload(state)));
    assert.ok(!("overlayTransparency" in sharePayload(state)));
    assert.deepEqual(normalizeState(state).characters, characters);
  }
});

test("spacing defaults to the previous offset, validates saved values and only travels with overlays", () => {
  assert.equal(initialState().overlaySpacing, 100);
  assert.ok(!("overlaySpacing" in sharePayload({ ...initialState(), overlaySpacing: 143 })));
  const state = { ...initialState(), overlay: true };
  const legacy = sharePayload(state);
  delete legacy.overlaySpacing;
  assert.equal(decodeShare("#c=" + Buffer.from(JSON.stringify(legacy)).toString("base64url")).overlaySpacing, 100);
  for (const [input, expected] of [[0, 0], [200, 200], [-1, 0], [900, 200], [52.8, 53], ["50", 100], [null, 100], [NaN, 100]]) {
    const draft = { ...state, overlaySpacing: input };
    assert.equal(normalizeState(draft).overlaySpacing, expected);
    assert.equal(decodeShare("#c=" + encodeShare(draft)).overlaySpacing, expected);
  }
});

test("overlay transparency preserves legacy contrast and validates saved and shared percentages", () => {
  const state = { ...initialState(), overlay: true, overlaySpacing: 137 };
  assert.equal(state.overlayTransparency, 46);
  assert.ok(!("overlayTransparency" in sharePayload({ ...state, overlay: false })));
  const legacy = sharePayload(state);
  delete legacy.overlayTransparency;
  assert.equal(normalizeState(legacy).overlayTransparency, 46);
  const restored = decodeShare("#c=" + Buffer.from(JSON.stringify(legacy)).toString("base64url"));
  assert.equal(restored.overlayTransparency, 46);
  assert.equal(restored.overlaySpacing, 137);
  for (const [value, expected] of [[0, 0], [100, 100], [-1, 0], [110, 100], [32.6, 33], ["20", 46], [null, 46], [NaN, 46]]) {
    const draft = { ...state, overlayTransparency: value };
    assert.equal(normalizeState(draft).overlayTransparency, expected);
    assert.equal(decodeShare("#c=" + encodeShare(draft)).overlayTransparency, expected);
  }
});

test("individual percentages belong to characters and only travel in character-specific overlays", () => {
  const state = { ...initialState(), overlay: true, individualTransparency: true, frontSlot: 7,
    overlaySpacing: 163, overlayTransparency: 58,
    characters: Array.from({ length: MAX_CHARACTERS }, (_, i) => ({
      ...newCharacter(), name: "葵".repeat(39) + i.toString(16),
      ...(i === 1 ? {} : { transparency: Math.round(i * 100 / (MAX_CHARACTERS - 1)) }),
    })) };
  assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(state))), state);
  const hash = "#c=" + encodeShare(state);
  assert.ok(hash.length < 6000);
  const restored = decodeShare(hash);
  assert.deepEqual(sharePayload(restored), sharePayload(state));
  assert.equal(restored.individualTransparency, true);
  assert.deepEqual(restored.characters.map(c => c.transparency), state.characters.map(c => c.transparency));
  const saved = normalizeLibrary([{ id: "a", character: state.characters[0] }]);
  assert.equal(normalizeCharacter(saved[0].character).transparency, 0);
  assert.equal(regenerate(lockWeight(restored.characters.at(-1), true)).transparency, 100);
  for (const patch of [{ individualTransparency: false }, { overlay: false }, { mode: "object" }]) {
    const other = { ...state, ...patch };
    assert.doesNotMatch(JSON.stringify(sharePayload(other)), /"individualTransparency"|"transparency"/);
    assert.equal(normalizeState(other).characters.at(-1).transparency, 100);
  }
});

test("old drafts and invalid individual values use automatic transparency", () => {
  const old = { overlay: true, overlayTransparency: 62, characters: [newCharacter(), newCharacter(true)] };
  assert.equal(normalizeState(old).individualTransparency, false);
  assert.equal(normalizeState({ ...old, individualTransparency: "true" }).individualTransparency, false);
  assert.equal(decodeShare("#c=" + encodeShare({ ...initialState(), ...old })).individualTransparency, false);
  for (const [input, expected] of [[-1, 0], [150, 100], [19.8, 20], [null], ["43"], [NaN], [Infinity]]) {
    const c = { ...newCharacter(), transparency: input };
    assert.equal(normalizeCharacter(c).transparency, expected);
    const draft = { ...initialState(), overlay: true, individualTransparency: true, characters: [c, newCharacter()] };
    assert.equal(decodeShare("#c=" + encodeShare(draft)).characters[0].transparency, expected);
  }
});

test("character offsets persist independently from transparency and are only shared when active", () => {
  const state = { ...initialState(), overlay: true, overlaySpacing: 165, frontSlot: 4,
    characters: Array.from({ length: MAX_CHARACTERS }, (_, i) => ({
      ...newCharacter(), name: "葵".repeat(39) + i.toString(16), transparency: i * 8,
      ...(i === 11 ? {} : { offsetX: i * 20 - 100 }),
    })) };
  for (const individualSpacing of [false, true]) {
    for (const individualTransparency of [false, true]) {
      const draft = { ...state, individualSpacing, individualTransparency };
      assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(draft))), draft);
      const hash = "#c=" + encodeShare(draft);
      assert.ok(hash.length < 6000);
      const shared = decodeShare(hash);
      assert.equal(shared.individualSpacing, individualSpacing);
      assert.equal(shared.individualTransparency, individualTransparency);
      assert.equal(shared.overlaySpacing, 165);
      for (const [i, c] of shared.characters.entries()) {
        assert.equal(c.offsetX, individualSpacing ? state.characters[i].offsetX : undefined);
        assert.equal(c.transparency, individualTransparency ? state.characters[i].transparency : undefined);
      }
      for (const other of [{ mode: "object" }, { overlay: false }]) {
        assert.doesNotMatch(JSON.stringify(sharePayload({ ...draft, ...other })), /"offsetX"|"individualSpacing"/);
      }
    }
  }
  const [saved] = normalizeLibrary([{ id: "left", character: state.characters[0] }]);
  assert.equal(normalizeCharacter(saved.character).offsetX, -100);
});

test("legacy and malformed offsets fall back to automatic positions and zero stays centered", () => {
  assert.equal(normalizeState({ overlay: true }).individualSpacing, false);
  assert.equal(normalizeState({ individualSpacing: "true" }).individualSpacing, false);
  for (const [input, expected] of [[-102, -100], [0, 0], [130, 100], [-23.7, -24], [null], ["12"], [NaN], [Infinity]]) {
    const c = { ...newCharacter(), offsetX: input };
    assert.equal(normalizeCharacter(c).offsetX, expected);
    const draft = { ...initialState(), overlay: true, individualSpacing: true, characters: [c, newCharacter()] };
    assert.equal(decodeShare("#c=" + encodeShare(draft)).characters[0].offsetX, expected);
  }
});

test("moving a layer keeps all other relative positions and restoring it reverses renumbering", () => {
  for (let n = 2; n <= MAX_CHARACTERS; n++) {
    const cast = Array.from({ length: n }, (_, i) => ({ ...newCharacter(), height: 155 + i % 3 }));
    const order = automaticLayerOrder(cast, 1);
    const original = cast.map((_, i) => i).filter(i => i !== 1).sort((a, b) => cast[b].height - cast[a].height);
    assert.deepEqual(order, [1, ...original.reverse()]);
    for (const slot of order) {
      for (let position = 0; position < n; position++) {
        const moved = moveLayer(order, slot, position);
        assert.equal(moved[position], slot);
        assert.deepEqual(moved.filter(i => i !== slot), order.filter(i => i !== slot));
        const remaining = removeLayer(moved, slot);
        assert.deepEqual(insertLayer(remaining, slot, position), moved);
        assert.deepEqual([...remaining].sort((a, b) => a - b), Array.from({ length: n - 1 }, (_, i) => i));
      }
    }
    if (n < MAX_CHARACTERS) assert.deepEqual(insertLayer(order, n), [...order, n]);
  }
});

test("custom order follows comparisons, survives sharing, and skips inactive settings", () => {
  const characters = Array.from({ length: MAX_CHARACTERS }, (_, i) => ({
    ...newCharacter(), name: "名".repeat(40), transparency: i * 8, offsetX: i * 12 - 70,
  }));
  const layerOrder = [5, 7, 3, 9, 8, 4, 0, 11, 2, 1, 10, 6];
  const draft = { ...initialState(), characters, overlay: true, layerOrder, frontSlot: 5,
    individualSpacing: true, individualTransparency: true };
  for (const variant of [{}, { overlay: false }, { mode: "object" }]) {
    const state = { ...draft, ...variant };
    assert.deepEqual(normalizeState(JSON.parse(JSON.stringify(state))), state);
    const hash = "#c=" + encodeShare(state);
    assert.ok(hash.length < 6000);
    const shared = decodeShare(hash);
    if (state.mode === "pair" && state.overlay) {
      assert.deepEqual(shared.layerOrder, layerOrder);
      assert.equal(shared.frontSlot, layerOrder[0]);
      assert.deepEqual(sharePayload(shared), sharePayload(state));
    } else {
      assert.equal(shared.layerOrder, undefined);
      assert.ok(!("layerOrder" in sharePayload(state)));
    }
  }
});

test("older or malformed orders use the existing foreground and automatic order", () => {
  const state = { ...initialState(), overlay: true, frontSlot: 1 };
  for (const layerOrder of [undefined, null, {}, "1,0", [], [0], [0, 0], [1, 0, 2], [1, 2], [-1, 1], [0.5, 1], ["0", 1]]) {
    const draft = { ...state, layerOrder };
    assert.deepEqual(normalizeState(draft), state);
    const shared = decodeShare("#c=" + encodeShare(draft));
    assert.equal(shared.frontSlot, 1);
    assert.equal(shared.layerOrder, undefined);
  }
  assert.equal(normalizeState({ ...state, layerOrder: [0, 1] }).frontSlot, 0);
});

test("existing links stay side by side and invalid foreground selections fall back to A", () => {
  const state = initialState();
  assert.equal(decodeShare("#c=" + encodeShare(state)).overlay, false);
  for (const frontSlot of [-1, 1.5, 2, "1", null]) {
    const restored = normalizeState({ ...state, overlay: true, frontSlot });
    assert.equal(restored.frontSlot, 0);
    assert.equal(restored.overlay, true);
  }
});

test("group limits apply to drafts and invalid share counts are rejected", () => {
  const state = initialState();
  const payload = sharePayload(state);
  const encode = (value) => "#c=" + Buffer.from(JSON.stringify(value)).toString("base64url");
  for (const n of [1, MAX_CHARACTERS + 1]) {
    const characters = Array(n).fill(payload.characters[0]);
    assert.throws(() => decodeShare(encode({ ...payload, characters })));
    assert.equal(normalizeState({ characters }).characters.length, n === 1 ? 2 : MAX_CHARACTERS);
  }
  assert.throws(() => decodeShare(encode({ ...payload, mode: "object" })));
  assert.throws(() => decodeShare(encode({ ...payload, characters: [...payload.characters, null] })));
});

test("normalizes untrusted input and preserves safe defaults", () => {
  const c = normalizeCharacter({ height: 999, manualWeight: -10, seed: NaN, age: "unknown", gender: "unknown", name: "テスト\u0000\nキャラ" });
  assert.equal(c.height, 230);
  assert.equal(c.manualWeight, 1);
  assert.equal(c.seed, 0.34);
  assert.ok(!("age" in c));
  assert.equal(c.gender, "neutral");
  assert.equal(c.name, "テストキャラ");
  assert.equal(normalizeCharacter({ height: -1 }).height, 100);
  assert.equal(normalizeCharacter({ height: Infinity }).height, 172);
});

test("migrates the previous single-character draft without losing weight", () => {
  const legacy = { height: 185, gender: "male", age: "25-39", bodyType: "muscular", seed: 0.8, comparisonId: "door" };
  const migrated = normalizeState(legacy);
  assert.equal(migrated.mode, "object");
  assert.equal(migrated.characters[0].height, 185);
  assert.equal(migrated.comparisonId, "door");
  assert.equal(weightFor(migrated.characters[0]), weightFor(normalizeCharacter(legacy)));
  assert.equal(migrated.characters[1].height, 158);
});

test("manual and locked weights survive regeneration and height/body edits", () => {
  const auto = newCharacter();
  assert.notEqual(weightFor(regenerate(auto, () => 0)), weightFor(regenerate(auto, () => 1)));
  const manual = { ...auto, weightMode: "manual", manualWeight: 72.3 };
  assert.equal(weightFor(regenerate(manual, () => 1)), 72.3);
  const locked = lockWeight(auto, true);
  const edited = { ...regenerate(locked, () => 1), height: 210, bodyType: "large" };
  assert.equal(weightFor(edited), weightFor(auto));
  assert.equal(bmiFor(edited), weightFor(auto) / 2.1 ** 2);
  assert.notEqual(weightFor(lockWeight(edited, false)), weightFor(auto));
});

test("landmark heights share one scale for all current profiles", () => {
  for (const height of [100, 158, 172, 230]) {
    const points = landmarks({ ...newCharacter(), height });
    assert.deepEqual(points.map(p => p.height), [202.654, 178.6, 132, 57].map(y => Math.round(y / 220 * height * 10) / 10));
    assert.ok(points.every((p) => p.height > 0 && p.height < height));
  }
});

test("pair notes cover equal height and either character being taller", () => {
  const a = { ...newCharacter(), name: "アオ", height: 160 };
  const b = { ...newCharacter(), name: "レン", height: 185 };
  assert.equal(pairNotes(a, b)[0], "レンはアオより25cm高い");
  assert.equal(pairNotes(b, a)[0], "レンはアオより25cm高い");
  assert.match(pairNotes(a, { ...b, height: 160 })[0], /同じ身長/);
});

test("share links round-trip Japanese names, settings and exact weight", () => {
  const state = initialState();
  state.characters[0] = { ...state.characters[0], name: "蒼 & 月🌙", weightMode: "manual", manualWeight: 62.7 };
  state.showGuides = true;
  const shared = decodeShare(`#c=${encodeShare(state)}`);
  assert.equal(shared.characters[0].name, "蒼 & 月🌙");
  assert.equal(weightFor(shared.characters[0]), 62.7);
  assert.equal(weightFor(shared.characters[1]), weightFor(state.characters[1]));
  assert.equal(shared.showGuides, true);
  assert.equal(shared.mode, "pair");
});

test("hidden weight removes original weight and seed from share payload", () => {
  const state = initialState();
  state.showWeight = false; state.showBmi = false;
  state.characters[0] = { ...state.characters[0], manualWeight: 412.7, weightMode: "manual", lockedWeight: 412.7, seed: 0.99821 };
  const json = JSON.stringify(sharePayload(state));
  assert.doesNotMatch(json, /412\.7|0\.99821|"weight"|"seed"|lockedWeight|manualWeight/);
  const shared = decodeShare(`#c=${encodeShare(state)}`);
  assert.equal(shared.showWeight, false);
  assert.equal(shared.showBmi, false);
  assert.equal(shared.characters[0].weightMode, "auto");
  assert.notEqual(weightFor(shared.characters[0]), 412.7);
  state.showBmi = true;
  assert.equal(sharePayload(state).characters[0].weight, 412.7);
});

test("single-character links do not serialize the unused partner", () => {
  const state = initialState(); state.mode = "object"; state.characters[1].name = "非公開の相手";
  assert.equal(sharePayload(state).characters.length, 1);
  assert.doesNotMatch(JSON.stringify(sharePayload(state)), /非公開の相手/);
  assert.equal(decodeShare(`#c=${encodeShare(state)}`).mode, "object");
});

test("rejects malformed, oversized, unsupported and incomplete links", () => {
  assert.equal(decodeShare("#top"), null);
  for (const hash of ["#c=", "#c=%%%", `#c=${"x".repeat(6001)}`, "#c=e30"]) assert.throws(() => decodeShare(hash));
  const encode = (payload) => `#c=${Buffer.from(JSON.stringify(payload)).toString("base64url")}`;
  const payload = sharePayload(initialState());
  assert.throws(() => decodeShare(encode({ ...payload, v: 99 })));
  assert.throws(() => decodeShare(encode({ ...payload, characters: [] })));
  assert.throws(() => decodeShare(encode({ ...payload, characters: [{ height: 240 }, payload.characters[1]] })));
  assert.throws(() => decodeShare(encode({ ...payload, characters: [{ ...payload.characters[0], weight: null }, payload.characters[1]] })));
});

test("saved library validates entries, deduplicates IDs and caps count", () => {
  const item = { id: "saved", character: newCharacter(), savedAt: "2026-09-25" };
  assert.deepEqual(normalizeLibrary(null), []);
  assert.equal(normalizeLibrary([null, item, item, { id: "bad", character: [] }]).length, 1);
  assert.equal(normalizeLibrary(Array.from({ length: 60 }, (_, i) => ({ ...item, id: String(i) }))).length, MAX_SAVED);
  assert.equal(normalizeLibrary([{ ...item, id: "x".repeat(81) }, { ...item, id: "x".repeat(82) }]).length, 1);
});
