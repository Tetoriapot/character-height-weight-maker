import profiles from "../data/bmi-profiles.json" with { type: "json" };
import comparisons from "../data/comparisons.json" with { type: "json" };

export { profiles, comparisons };
export const STORAGE_KEY = "character-maker-settings-v2";
export const LEGACY_KEY = "character-maker-settings-v1";
export const LIBRARY_KEY = "character-maker-library-v1";
export const MAX_SAVED = 40;
export const MAX_CHARACTERS = 12;
export const DEFAULT_OVERLAY_SPACING = 100;
export const MAX_OVERLAY_SPACING = 200;
export const DEFAULT_OVERLAY_TRANSPARENCY = 46;
export const genders = [{ id: "male", label: "男性" }, { id: "female", label: "女性" }, { id: "neutral", label: "中性的" }];

export function slotLabel(slot: number) {
  return String.fromCharCode(65 + slot);
}

export type Character = {
  name: string; height: number; gender: string; bodyType: string;
  transparency?: number;
  offsetX?: number;
  seed: number; weightMode: "auto" | "manual"; manualWeight: number; lockedWeight: number | null;
};
export type MakerState = {
  // Keep the v2 "pair" key for the people view, including larger groups.
  version: 2; characters: Character[]; mode: "pair" | "object";
  overlay: boolean; frontSlot: number; overlaySpacing: number; overlayTransparency: number;
  layerOrder?: number[];
  individualTransparency: boolean; individualSpacing: boolean;
  comparisonId: string; showGuides: boolean; showWeight: boolean; showBmi: boolean;
};
export type SavedCharacter = { id: string; character: Character; savedAt: string };

export function newCharacter(second = false): Character {
  return { name: "", height: second ? 158 : 172, gender: "neutral", bodyType: "average", seed: 0.34, weightMode: "auto", manualWeight: second ? 52 : 61, lockedWeight: null };
}
export function initialState(): MakerState {
  return { version: 2, characters: [newCharacter(), newCharacter(true)], mode: "pair", overlay: false, frontSlot: 0,
    overlaySpacing: DEFAULT_OVERLAY_SPACING, overlayTransparency: DEFAULT_OVERLAY_TRANSPARENCY,
    individualTransparency: false, individualSpacing: false,
    comparisonId: "average-man", showGuides: false, showWeight: true, showBmi: true };
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
function numeric(value: unknown, fallback: number, min: number, max: number, precision = 1) {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(clamp(value, min, max) * precision) / precision : fallback;
}
function choice(value: unknown, values: { id: string }[], fallback: string) {
  return typeof value === "string" && values.some(({ id }) => value === id) ? value : fallback;
}
export function normalizeCharacter(value: unknown, fallback = newCharacter()): Character {
  const v = record(value);
  return {
    name: typeof v.name === "string" ? v.name.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 40) : fallback.name,
    height: numeric(v.height, fallback.height, 100, 230),
    gender: choice(v.gender, genders, fallback.gender),
    bodyType: choice(v.bodyType, profiles, fallback.bodyType),
    ...(typeof v.transparency === "number" && Number.isFinite(v.transparency)
      ? { transparency: numeric(v.transparency, 0, 0, 100) } : {}),
    ...(typeof v.offsetX === "number" && Number.isFinite(v.offsetX)
      ? { offsetX: numeric(v.offsetX, 0, -100, 100) } : {}),
    seed: numeric(v.seed, fallback.seed, 0, 1, 1000000),
    weightMode: v.weightMode === "manual" ? "manual" : "auto",
    manualWeight: numeric(v.manualWeight, fallback.manualWeight, 1, 500, 10),
    lockedWeight: typeof v.lockedWeight === "number" && Number.isFinite(v.lockedWeight) ? numeric(v.lockedWeight, 61, 1, 500, 10) : null,
  };
}
function validLayerOrder(value: unknown, count: number): value is number[] {
  return Array.isArray(value) && value.length === count && new Set(value).size === count
    && value.every(slot => Number.isInteger(slot) && slot >= 0 && slot < count);
}

export function normalizeState(value: unknown): MakerState {
  const v = record(value);
  const d = initialState();
  const chars = Array.isArray(v.characters) ? v.characters : [v]; // Migrate the original single-character draft.
  const count = Math.min(chars.length, MAX_CHARACTERS);
  const layerOrder = count >= 2 && validLayerOrder(v.layerOrder, count) ? v.layerOrder : undefined;
  const frontSlot = typeof v.frontSlot === "number" && Number.isInteger(v.frontSlot) && v.frontSlot >= 0 && v.frontSlot < count ? v.frontSlot : 0;
  return {
    version: 2,
    characters: [
      normalizeCharacter(chars[0]),
      normalizeCharacter(chars[1], newCharacter(true)),
      ...chars.slice(2, MAX_CHARACTERS).map((entry) => normalizeCharacter(entry)),
    ],
    mode: Array.isArray(v.characters) && v.mode !== "object" ? "pair" : "object",
    overlay: v.overlay === true,
    overlaySpacing: numeric(v.overlaySpacing, d.overlaySpacing, 0, MAX_OVERLAY_SPACING),
    overlayTransparency: numeric(v.overlayTransparency, d.overlayTransparency, 0, 100),
    individualTransparency: v.individualTransparency === true,
    individualSpacing: v.individualSpacing === true,
    frontSlot: layerOrder?.[0] ?? frontSlot,
    ...(layerOrder && { layerOrder }),
    comparisonId: choice(v.comparisonId, comparisons, d.comparisonId),
    showGuides: v.showGuides === true,
    showWeight: v.showWeight !== false,
    showBmi: v.showBmi !== false,
  };
}
// List slots from front to back, including the original tie-break for equal heights.
export function automaticLayerOrder(characters: Character[], frontSlot: number) {
  const rest = characters.map((_, i) => i).filter(i => i !== frontSlot);
  return [frontSlot, ...rest.sort((a, b) => characters[a].height - characters[b].height || b - a)];
}

export function moveLayer(order: number[], slot: number, position: number) {
  const next = order.filter(i => i !== slot);
  next.splice(position, 0, slot);
  return next;
}

// Adding or removing a comparison slot renumbers the subsequent A–L labels.
export function insertLayer(order: number[], slot: number, position = order.length) {
  const next = order.map(i => i >= slot ? i + 1 : i);
  next.splice(position, 0, slot);
  return next;
}

export function removeLayer(order: number[], slot: number) {
  return order.filter(i => i !== slot).map(i => i > slot ? i - 1 : i);
}

// Keep the scale and space for labels fixed while a slider moves. Automatic
// positions retain full precision so changing modes alone never shifts a figure.
export function overlayLayout(characters: Character[], spacing: number, individual: boolean) {
  const pixelsPerCm = 1.65;
  const gaps = characters.length - 1;
  const shortest = Math.min(...characters.map(c => c.height)) * pixelsPerCm;
  const maxStandardSpan = Math.min(32 * gaps, 92);
  const standardStep = Math.min(shortest * 0.12, maxStandardSpan / gaps);
  const step = standardStep * (spacing / 100);
  const limit = Math.max(46, maxStandardSpan * MAX_OVERLAY_SPACING / 200);
  const positions = characters.map((c, i) => {
    const manual = individual ? c.offsetX : undefined;
    const offset = manual === undefined ? (i - gaps / 2) * step : manual * limit / 100;
    return { offset, percent: manual ?? Math.round(offset * 100 / limit) };
  });
  return { pixelsPerCm, pad: limit - 46, positions };
}

// Automatic layers keep the original contrast. A manual percentage describes
// the actual fill, regardless of the character's position or the group size.
export function overlayPaint(common: number, isFront: boolean, count: number, individual?: number) {
  const value = individual ?? common;
  const frontFill = (100 - DEFAULT_OVERLAY_TRANSPARENCY) / 100;
  const fill = isFront || individual !== undefined ? frontFill : Math.min(0.32, 1.2 / count);
  const solidMix = Math.max(0, 1 - value / DEFAULT_OVERLAY_TRANSPARENCY);
  const opacity = Math.min(1, (100 - value) / (100 - DEFAULT_OVERLAY_TRANSPARENCY));
  const fillOpacity = fill + (1 - fill) * solidMix;
  return { opacity, fillOpacity, transparency: Math.round(100 * (1 - opacity * fillOpacity)) };
}

export function normalizeLibrary(value: unknown): SavedCharacter[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  return value.slice(0, MAX_SAVED).flatMap((entry) => {
    const v = record(entry);
    if (typeof v.id !== "string" || !v.id || !v.character || typeof v.character !== "object" || Array.isArray(v.character)) return [];
    const id = v.id.slice(0, 80);
    if (ids.has(id)) return [];
    ids.add(id);
    // Retain older fields on existing library entries when other entries are
    // saved or removed. Only the current fields are loaded into the editor.
    const character = { ...record(v.character), ...normalizeCharacter(v.character) };
    return [{ ...v, id, character, savedAt: typeof v.savedAt === "string" ? v.savedAt.slice(0, 40) : "" }];
  });
}
export function profileFor(character: Character) {
  return profiles.find(({ id }) => id === character.bodyType) ?? profiles[2];
}
export function weightFor(character: Character) {
  if (character.lockedWeight !== null) return character.lockedWeight;
  if (character.weightMode === "manual") return character.manualWeight;
  const profile = profileFor(character);
  return Math.round((profile.min + (profile.max - profile.min) * character.seed) * (character.height / 100) ** 2);
}
export function bmiFor(character: Character) {
  return weightFor(character) / (character.height / 100) ** 2;
}
export function lockWeight(character: Character, locked: boolean): Character {
  return { ...character, lockedWeight: locked ? weightFor(character) : null };
}
export function regenerate(character: Character, random: () => number = Math.random): Character {
  return character.lockedWeight !== null || character.weightMode === "manual" ? character : { ...character, seed: clamp(random(), 0, 1) };
}
export function characterName(character: Character, slot = 0) {
  return character.name.trim() || `キャラクター${slotLabel(slot)}`;
}

// Normalized illustration proportions, shared by the silhouette, guides and prose.
// These are drawing aids, not measurements inferred from BMI or medical reference values.
export const standardProportions = {
  radius: 14.7, eyes: 220 - 14.7 * 1.18, shoulder: 220 - 14.7 * 2 - 12,
  waist: 132, hip: 112, knee: 57, shoulderScale: 1,
};

export function landmarks(character: Character) {
  const p = standardProportions;
  return [
    { id: "eyes", label: "目", ratio: p.eyes / 220 },
    { id: "shoulder", label: "肩", ratio: p.shoulder / 220 },
    { id: "waist", label: "腰", ratio: p.waist / 220 },
    { id: "knee", label: "膝", ratio: p.knee / 220 },
  ].map((point) => ({ ...point, height: Math.round(character.height * point.ratio * 10) / 10 }));
}
export function pairNotes(a: Character, b: Character) {
  const diff = a.height - b.height;
  const an = characterName(a, 0), bn = characterName(b, 1);
  const eyeDiff = Math.abs(landmarks(a)[0].height - landmarks(b)[0].height).toFixed(1);
  const taller = diff >= 0 ? a : b;
  const shorter = diff >= 0 ? b : a;
  const tn = diff >= 0 ? an : bn, sn = diff >= 0 ? bn : an;
  const closest = [{ label: "頭頂", height: taller.height }, ...landmarks(taller)]
    .reduce((best, p) => Math.abs(p.height - shorter.height) < Math.abs(best.height - shorter.height) ? p : best);
  return [
    diff === 0 ? `${an}と${bn}は同じ身長` : `${tn}は${sn}より${Math.abs(diff)}cm高い`,
    `目の位置の差は約${eyeDiff}cm`,
    Math.abs(closest.height - shorter.height) <= 10 ? `${sn}の頭頂は${tn}の${closest.label}付近` : `${sn}の頭頂は${tn}の${closest.label}から約${Math.round(Math.abs(closest.height - shorter.height))}cm${shorter.height > closest.height ? "上" : "下"}`,
  ];
}

// Only the displayed cast goes into a share URL. The local character library never does.
// When both weight and BMI are hidden, no seed or exact weight is serialized.
export function sharePayload(state: MakerState) {
  const overlay = state.mode === "pair" && state.overlay;
  const individual = overlay && state.individualTransparency;
  const individualSpacing = overlay && state.individualSpacing;
  return {
    v: 2, mode: state.mode, comparisonId: state.comparisonId, showGuides: state.showGuides,
    ...(overlay ? {
      overlay: true, frontSlot: state.frontSlot,
      ...(state.layerOrder && { layerOrder: state.layerOrder }),
      overlaySpacing: state.overlaySpacing, overlayTransparency: state.overlayTransparency,
      ...(individual ? { individualTransparency: true } : {}),
      ...(individualSpacing ? { individualSpacing: true } : {}),
    } : {}),
    showWeight: state.showWeight, showBmi: state.showBmi,
    characters: (state.mode === "pair" ? state.characters : state.characters.slice(0, 1)).map((c) => ({
      name: c.name, height: c.height, gender: c.gender, bodyType: c.bodyType,
      ...(individual && c.transparency !== undefined ? { transparency: c.transparency } : {}),
      ...(individualSpacing && c.offsetX !== undefined ? { offsetX: c.offsetX } : {}),
      ...(state.showWeight || state.showBmi ? { weight: weightFor(c) } : {}),
    })),
  };
}
export function encodeShare(state: MakerState) {
  const bytes = new TextEncoder().encode(JSON.stringify(sharePayload(state)));
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
export function decodeShare(hash: string): MakerState | null {
  if (!hash.startsWith("#c=")) return null;
  const encoded = hash.slice(3);
  if (encoded.length > 6000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error("共有URLの形式を確認してください。");
  try {
    const bytes = Uint8Array.from(atob(encoded.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));
    const parsed = record(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
    if (parsed.v !== 2 || !Array.isArray(parsed.characters)) throw new Error();
    const count = parsed.characters.length;
    if (parsed.mode === "pair") {
      if (count < 2 || count > MAX_CHARACTERS) throw new Error();
    } else if (parsed.mode !== "object" || count !== 1) throw new Error();
    const characters = parsed.characters.map((entry: unknown) => {
      const c = record(entry);
      if (typeof c.height !== "number" || !Number.isFinite(c.height) || c.height < 100 || c.height > 230) throw new Error();
      const showExact = parsed.showWeight !== false || parsed.showBmi !== false;
      if (showExact && (typeof c.weight !== "number" || !Number.isFinite(c.weight) || c.weight < 1 || c.weight > 500)) throw new Error();
      return normalizeCharacter({ ...c, weightMode: showExact ? "manual" : "auto", manualWeight: showExact ? c.weight : 61, lockedWeight: showExact ? c.weight : null });
    });
    return normalizeState({ ...parsed, characters });
  } catch {
    throw new Error("共有URLを読み込めませんでした。リンクが途中で切れていないか確認してください。");
  }
}
