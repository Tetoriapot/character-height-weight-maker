"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import CharacterEditor from "./CharacterEditor";
import HeaderTools from "./HeaderTools";
import { ComparisonIcon, GroupScene, ScaleScene } from "./ScaleScene";
import {
  slotLabel, newCharacter, genders, comparisons, profileFor, weightFor, bmiFor, characterName, landmarks, pairNotes,
  initialState, normalizeState, normalizeCharacter, normalizeLibrary, regenerate, encodeShare, decodeShare,
  automaticLayerOrder, moveLayer, insertLayer, removeLayer,
  STORAGE_KEY, LEGACY_KEY, LIBRARY_KEY, MAX_SAVED, MAX_CHARACTERS,
  DEFAULT_OVERLAY_SPACING, MAX_OVERLAY_SPACING, DEFAULT_OVERLAY_TRANSPARENCY, overlayLayout, overlayPaint,
  type Character, type MakerState, type SavedCharacter,
} from "../lib/character";

function Brand({ compact = false }: { compact?: boolean }) {
  return <span className={compact ? "mini-brand" : "brand"}><span className="brand-mark" aria-hidden="true">↕</span><span>身長・体重メーカー</span></span>;
}

function CharacterSummary({ character: c, slot, state }: { character: Character; slot: number; state: MakerState }) {
  const profile = profileFor(c);
  return <section className={`character-summary summary-${slot}`} aria-label={`${slotLabel(slot)}の結果`}>
    <h3><span className={`slot-dot slot-${slot}`}>{slotLabel(slot)}</span>{characterName(c, slot)}</h3>
    <div className="stat-grid" style={{ gridTemplateColumns: `repeat(${2 + Number(state.showWeight) + Number(state.showBmi)}, minmax(0, 1fr))` }}>
      <div className="primary-stat"><span>HEIGHT</span><strong>{c.height}</strong><b>cm</b></div>
      {state.showWeight && <div className="primary-stat"><span>WEIGHT</span><strong>{weightFor(c)}</strong><b>kg</b></div>}
      {state.showBmi && <div className="secondary-stat"><span>BMI</span><strong>{bmiFor(c).toFixed(1)}</strong></div>}
      <div className="secondary-stat"><span>BODY</span><strong>{profile.label}</strong></div>
    </div>
    <div className="character-meta"><span>{genders.find((g) => g.id === c.gender)?.label}</span></div>
  </section>;
}

function OverlaySlider({ id, label, value, min = 0, max, onChange, onReset, resetDisabled, slot, caption = label }: {
  id: string; label: string; value: number; min?: number; max: number; onChange: (value: number) => void;
  onReset: () => void; resetDisabled: boolean; slot?: number; caption?: string;
}) {
  const reset = slot === undefined ? "標準に戻す" : "自動に戻す";
  const display = min === 0 ? `${value}%` : value === 0 ? "中央" : `${value < 0 ? "左" : "右"}${Math.abs(value)}%`;
  return <div className={min < 0 ? "overlay-slider position-slider" : "overlay-slider"}>
    <label htmlFor={id}>
      {slot !== undefined && <span className={`slot-dot slot-${slot}`}>{slotLabel(slot)}</span>}
      <span className="slider-caption" title={caption}>{caption}</span>
    </label>
    <input id={id} className="height-range" type="range" min={min} max={max} aria-label={label}
      value={value} aria-valuetext={display}
      style={{ "--range-progress": `${100 * (value - min) / (max - min)}%` } as CSSProperties}
      onChange={e => onChange(e.currentTarget.valueAsNumber)} />
    <output htmlFor={id}>{display}</output>
    <button type="button" aria-label={`${label}を${reset}`} disabled={resetDisabled} onClick={onReset}>{reset}</button>
  </div>;
}

function OverlayAdjustment({ kind, state, change, changeCharacter }: {
  kind: "spacing" | "transparency"; state: MakerState; change: (next: MakerState) => void;
  changeCharacter: (character: Character, slot: number) => void;
}) {
  const spacing = kind === "spacing";
  const title = spacing ? "横のずれ幅" : "シルエットの透明度";
  const label = spacing ? title : "透明度";
  const mode = spacing ? "individualSpacing" : "individualTransparency";
  const common = spacing ? "overlaySpacing" : "overlayTransparency";
  const field = spacing ? "offsetX" : "transparency";
  const standard = spacing ? DEFAULT_OVERLAY_SPACING : DEFAULT_OVERLAY_TRANSPARENCY;
  const { characters } = state;
  const layout = spacing && state.individualSpacing ? overlayLayout(characters, state.overlaySpacing, true) : null;

  return <div className="overlay-adjustment">
    <div className="overlay-mode">
      <span>{title}</span>
      <div className="mode-switch" role="group" aria-label={`${label}の調整方法`}>
        {[false, true].map(individual => <button key={String(individual)} type="button"
          aria-pressed={state[mode] === individual} className={state[mode] === individual ? "selected" : ""}
          onClick={() => change({ ...state, [mode]: individual })}>
          {individual ? "キャラ別" : "一括"}
        </button>)}
      </div>
    </div>
    {state[mode]
      ? <div className="individual-sliders" role="group" aria-label={`キャラ別の${label}`}>
          {characters.map((c, i) => {
            const caption = c.name.trim() || `${c.height}cm`;
            const value = layout ? layout.positions[i].percent
              : overlayPaint(state.overlayTransparency, i === state.frontSlot, characters.length, c.transparency).transparency;
            return <OverlaySlider key={i} id={`overlay-${kind}-${i}`} slot={i} caption={caption}
              label={`${slotLabel(i)} ${caption}の${label}`} value={value} min={spacing ? -100 : 0} max={100}
              resetDisabled={c[field] === undefined}
              onReset={() => changeCharacter({ ...c, [field]: undefined }, i)}
              onChange={next => changeCharacter({ ...c, [field]: next }, i)} />;
          })}
        </div>
      : <OverlaySlider id={`overlay-${kind}`} label={title} caption="全員" value={state[common]}
          max={spacing ? MAX_OVERLAY_SPACING : 100} resetDisabled={state[common] === standard}
          onReset={() => change({ ...state, [common]: standard })}
          onChange={value => change({ ...state, [common]: value })} />}
  </div>;
}

function LayerOrder({ state, onChange }: {
  state: MakerState; onChange: (order: number[] | undefined) => void;
}) {
  const { characters, frontSlot, layerOrder } = state;
  const order = layerOrder ?? automaticLayerOrder(characters, frontSlot);
  return <div className="overlay-adjustment layer-order" role="group" aria-label="シルエットの重なり順">
    <div className="overlay-mode">
      <span>重なり順<small>1番目が最前面</small></span>
      <button type="button" disabled={!layerOrder} aria-label="重なり順を自動に戻す"
        onClick={() => onChange(undefined)}>自動に戻す</button>
    </div>
    <div className="layer-choices">
      {characters.map((c, slot) => {
        const caption = c.name.trim() || `${c.height}cm`;
        return <label key={slot}>
          <span className={`slot-dot slot-${slot}`}>{slotLabel(slot)}</span>
          <span className="slider-caption" title={caption}>{caption}</span>
          <select aria-label={`${slotLabel(slot)} ${caption}の重なり順`} value={order.indexOf(slot) + 1}
            onChange={e => onChange(moveLayer(order, slot, Number(e.target.value) - 1))}>
            {characters.map((_, i) => <option key={i} value={i + 1}>{i + 1}番目</option>)}
          </select>
        </label>;
      })}
    </div>
    <div className="layer-preview" aria-live="polite" aria-atomic="true">
      <span>手前</span>
      {order.map(slot => <span key={slot} className={`slot-dot slot-${slot}`}
        title={characterName(characters[slot], slot)}>{slotLabel(slot)}</span>)}
      <span>奥</span>
    </div>
  </div>;
}

function GroupSummary({ state }: { state: MakerState }) {
  const reference = state.characters[0].height;
  return <table className="group-summary" aria-label="キャラクター別の比較">
    <thead><tr>
      <th scope="col">キャラ</th><th scope="col">身長</th><th scope="col">Aとの差</th>
      {state.showWeight && <th scope="col">体重</th>}
      {state.showBmi && <th scope="col">BMI</th>}
    </tr></thead>
    <tbody>{state.characters.map((c, i) => {
      const delta = c.height - reference;
      return <tr key={i}>
        <th scope="row"><div className="group-name">
          <span className={`slot-dot slot-${i}`}>{slotLabel(i)}</span>
          <span>{characterName(c, i)}<small>{genders.find((g) => g.id === c.gender)?.label}・{profileFor(c).label}</small></span>
        </div></th>
        <td><span aria-hidden="true">身長</span>{c.height}cm</td>
        <td><span aria-hidden="true">Aとの差</span>{i === 0 ? "基準" : `${delta > 0 ? "+" : ""}${delta}cm`}</td>
        {state.showWeight && <td><span aria-hidden="true">体重</span>{weightFor(c)}kg</td>}
        {state.showBmi && <td><span aria-hidden="true">BMI</span>{bmiFor(c).toFixed(1)}</td>}
      </tr>;
    })}</tbody>
  </table>;
}

function GuideTable({ characters }: { characters: Character[] }) {
  const columns = characters.map(landmarks);
  if (columns.length > 6) {
    return <div className="guide-table-wrap">
      <table className="guide-table">
        <caption>身体位置の目安（床からの高さ・cm）</caption>
        <thead><tr><th scope="col">キャラ</th>{columns[0].map(point => <th key={point.id} scope="col">{point.label}</th>)}</tr></thead>
        <tbody>{columns.map((points, i) => <tr key={i}>
          <th scope="row">{slotLabel(i)}</th>
          {points.map(point => <td key={point.id}>{point.height.toFixed(1)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>;
  }
  return <div className="guide-table-wrap">
    <table className="guide-table">
      <caption>身体位置の目安（床からの高さ・cm）</caption>
      <thead><tr><th scope="col">位置</th>{columns.map((_, i) => <th key={i} scope="col">{slotLabel(i)}</th>)}</tr></thead>
      <tbody>{columns[0].map((point, i) => <tr key={point.id}>
        <th scope="row">{point.label}</th>
        {columns.map((points, j) => <td key={j}>{points[i].height.toFixed(1)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function lifeNotes(c: Character) {
  const ref = (id: string) => comparisons.find((item) => item.id === id)!.height;
  const diff = (id: string, label: string) => {
    const delta = c.height - ref(id);
    return delta === 0 ? `${label}と同じ高さ` : `${label}より${Math.abs(delta)}cm${delta > 0 ? "高い" : "低い"}`;
  };
  const nearest = (id: string, label: string) => {
    const point = landmarks(c).reduce((best, item) => Math.abs(item.height - ref(id)) < Math.abs(best.height - ref(id)) ? item : best);
    const delta = Math.round(ref(id) - point.height);
    return Math.abs(delta) < 8 ? `${label}は${point.label}のあたり` : `${label}は${point.label}から約${Math.abs(delta)}cm${delta > 0 ? "上" : "下"}`;
  };
  return [diff("average-man", "男性の目安身長"), diff("average-woman", "女性の目安身長"), nearest("door-knob", "ドアノブ"), diff("kei-car", "軽自動車の屋根"), nearest("school-desk", "学校の机"), diff("vending-machine", "自動販売機")];
}

export default function CharacterMaker() {
  const [state, setState] = useState<MakerState>(initialState);
  const [activeSlot, setActiveSlot] = useState(0);
  const [removed, setRemoved] = useState<{ character: Character; slot: number; layerIndex: number } | null>(null);
  const [library, setLibrary] = useState<SavedCharacter[]>([]);
  const [undo, setUndo] = useState<{ item: SavedCharacter; index: number } | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [ready, setReady] = useState(false);
  const [storageStatus, setStorageStatus] = useState("読み込み中…");
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [transparent, setTransparent] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [restoredShared, setRestoredShared] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
      // Hydrate browser-only data after SSR; the draft is not persisted until the user edits it.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setState(normalizeState(JSON.parse(stored)));
      setStorageStatus("");
    } catch { setStorageStatus("保存データを読み込めませんでした"); }
    try {
      const saved = localStorage.getItem(LIBRARY_KEY);
      if (saved) setLibrary(normalizeLibrary(JSON.parse(saved)));
    } catch { setMessage("保存キャラを読み込めませんでした。この画面では引き続き作成できます。"); }
    try {
      const savedTheme = localStorage.getItem("character-maker-theme");
      setTheme(savedTheme === "dark" || (savedTheme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light");
    } catch { /* Optional preference; the default light theme remains usable. */ }
    function readShared() {
      try {
        const shared = decodeShare(window.location.hash);
        if (shared) {
          setState(shared); setActiveSlot(0); setRemoved(null); setRestoredShared(true);
          setShareUrl(""); setStorageStatus("共有データを表示中");
          setMessage("共有された比較を読み込みました。保存キャラ一覧はそのままです。");
        }
      } catch (error) { setMessage(error instanceof Error ? error.message : "共有URLを読み込めませんでした。"); }
    }
    readShared();
    window.addEventListener("hashchange", readShared);
    setReady(true);
    return () => window.removeEventListener("hashchange", readShared);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("character-maker-theme", theme); } catch { /* Theme still works for this visit. */ }
  }, [theme, ready]);

  const { characters } = state;
  const [a, b] = characters;
  const current = characters[activeSlot];
  const comparison = comparisons.find((entry) => entry.id === state.comparisonId) ?? comparisons[0];
  const people = state.mode === "pair";
  const group = people && characters.length > 2;
  const overlay = people && state.overlay;
  const notes = !people ? lifeNotes(a) : group ? [] : pairNotes(a, b);

  function change(next: MakerState) {
    setState(next); setShareUrl(""); setRestoredShared(false);
    if (ready) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); setStorageStatus(""); }
      catch { setStorageStatus("自動保存できません・この画面のみ保持"); }
    }
    if (window.location.hash.startsWith("#c=")) history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  function changeLayerOrder(layerOrder: number[] | undefined) {
    change({ ...state, layerOrder, frontSlot: layerOrder?.[0] ?? state.frontSlot });
  }
  function changeCharacter(character: Character, slot = activeSlot) {
    const next = [...characters];
    next[slot] = character;
    change({ ...state, characters: next });
  }
  function addCharacter() {
    if (characters.length >= MAX_CHARACTERS) return;
    setActiveSlot(characters.length);
    const layerOrder = state.layerOrder && insertLayer(state.layerOrder, characters.length);
    change({ ...state, characters: [...characters, newCharacter()], layerOrder });
  }
  function removeCharacter() {
    if (!group) return;
    const next = characters.filter((_, i) => i !== activeSlot);
    const order = state.layerOrder ?? automaticLayerOrder(characters, state.frontSlot);
    setRemoved({ character: current, slot: activeSlot, layerIndex: order.indexOf(activeSlot) });
    setActiveSlot(Math.min(activeSlot, next.length - 1));
    const layerOrder = state.layerOrder && removeLayer(state.layerOrder, activeSlot);
    const frontSlot = state.frontSlot > activeSlot ? state.frontSlot - 1 : Math.min(state.frontSlot, next.length - 1);
    change({ ...state, characters: next, layerOrder, frontSlot: layerOrder?.[0] ?? frontSlot });
  }
  function restoreCharacter() {
    if (!removed || characters.length >= MAX_CHARACTERS) return;
    const next = [...characters];
    next.splice(removed.slot, 0, removed.character);
    setActiveSlot(removed.slot);
    setRemoved(null);
    const layerOrder = state.layerOrder && insertLayer(state.layerOrder, removed.slot, removed.layerIndex);
    const frontSlot = removed.layerIndex === 0 ? removed.slot : state.frontSlot + Number(state.frontSlot >= removed.slot);
    change({ ...state, characters: next, layerOrder, frontSlot: layerOrder?.[0] ?? frontSlot });
  }
  function persistLibrary(next: SavedCharacter[], success: string) {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(next)); setLibrary(next); setMessage(success); return true;
    } catch { setMessage("保存できませんでした。ブラウザの保存設定や空き容量を確認してください。"); return false; }
  }
  function saveCharacter() {
    if (library.length >= MAX_SAVED) { setMessage(`保存は${MAX_SAVED}件までです。不要なキャラを削除してから保存してください。`); return; }
    const snapshot = { ...current, name: characterName(current, activeSlot) };
    const entry = { id: crypto.randomUUID(), character: snapshot, savedAt: new Date().toISOString() };
    persistLibrary([entry, ...library], `${snapshot.name}を保存しました。現在の体重も再現できます。`);
  }
  function loadCharacter(entry: SavedCharacter, slot: number) {
    const next = [...characters];
    next[slot] = normalizeCharacter(entry.character);
    change({ ...state, characters: next, mode: slot > 0 ? "pair" : state.mode });
    setActiveSlot(slot); setMessage(`${entry.character.name}を${slotLabel(slot)}に読み込みました。`);
  }
  async function savePng() {
    if (!resultRef.current || saving) return;
    setSaving(true); setSaveError("");
    try {
      const { downloadCard } = await import("../lib/export-card");
      const filename = group ? `${characters.length}人の身長比較` : people ? `${characterName(a)}-${characterName(b, 1)}-身長比較` : `${characterName(a)}-${a.height}cm`;
      await downloadCard(resultRef.current, transparent, filename);
      setMessage("PNGを作成しました。ダウンロード先を確認してください。");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "画像保存に失敗しました。もう一度お試しください。");
    } finally { setSaving(false); }
  }
  async function share() {
    const url = new URL(window.location.href);
    url.search = ""; url.hash = `c=${encodeShare(state)}`;
    setShareUrl(url.href);
    try {
      await navigator.clipboard.writeText(url.href);
      setMessage("比較URLをコピーしました。相手も同じ設定を開けます。");
    } catch {
      setMessage("下の共有URLを選択してコピーしてください。");
      requestAnimationFrame(() => { shareRef.current?.focus(); shareRef.current?.select(); });
    }
  }

  return <main className="site-shell" id="top">
    <header className="site-header">
      <h1><a href="#top" aria-label="身長・体重メーカー トップへ"><Brand /></a></h1>
      <div className="view-controls" role="group" aria-label="比較結果の表示設定">
        <label className="check-control"><input type="checkbox" checked={state.showGuides} onChange={(e) => change({ ...state, showGuides: e.target.checked })} />身体位置ガイド</label>
        <div className="visibility-controls" role="group" aria-labelledby="visibility-label">
          <span id="visibility-label">カード・URLに表示</span>
          <label className="check-control"><input type="checkbox" checked={state.showWeight} onChange={(e) => change({ ...state, showWeight: e.target.checked })} />体重</label>
          <label className="check-control"><input type="checkbox" checked={state.showBmi} onChange={(e) => change({ ...state, showBmi: e.target.checked })} />BMI</label>
        </div>
      </div>
      <HeaderTools theme={theme} onThemeChange={setTheme} />
    </header>
    <section className="hero" hidden><p className="eyebrow"><span />CREATOR&apos;S TOOL #01</p><h1>キャラクターの<br className="mobile-break" /><em>身長・体格</em>を比較</h1>
      <p className="hero-copy">最大{MAX_CHARACTERS}人の身長差と、目・肩・腰・膝の位置を確認。<br />身近な物との比較を、創作資料として保存できます。</p>
      <div className="hero-points"><span>✓ 2〜{MAX_CHARACTERS}人で比較</span><span>✓ キャラ保存</span><span>✓ PNG・URL共有</span></div>
    </section>
    <div className="workspace-toolbar">
      <div className="comparison-modes">
        <div className="mode-switch" role="group" aria-label="比較モード">
          <button type="button" aria-pressed={people} className={people ? "selected" : ""} onClick={() => change({ ...state, mode: "pair" })}>{characters.length}人で比べる</button>
          <button type="button" aria-pressed={!people} className={!people ? "selected" : ""} onClick={() => { change({ ...state, mode: "object" }); setActiveSlot(0); }}>身近な物と比べる</button>
        </div>
        {people && <div className="mode-switch" role="group" aria-label="人物の並べ方">
          <button type="button" className={!overlay ? "selected" : ""} aria-pressed={!overlay}
            onClick={() => change({ ...state, overlay: false })}>横並び</button>
          <button type="button" className={overlay ? "selected" : ""} aria-pressed={overlay}
            onClick={() => change({ ...state, overlay: true })}>重ねて表示</button>
        </div>}
      </div>
      {overlay && <label className="front-select">最前面
        <select value={state.frontSlot} aria-label="最前面に表示するキャラ" onChange={e => {
          const frontSlot = Number(e.target.value);
          if (state.layerOrder) changeLayerOrder(moveLayer(state.layerOrder, frontSlot, 0));
          else change({ ...state, frontSlot });
        }}>
          {characters.map((c, i) => <option key={i} value={i}>{slotLabel(i)}　{c.height}cm{c.name.trim() && `　${c.name.trim()}`}</option>)}
        </select>
      </label>}
      {storageStatus && <span className="save-note" role="status">{storageStatus}</span>}
    </div>
    <section className="maker-layout" aria-label="キャラクター設定と生成結果">
      <div className="editor-column">
        <aside className="settings-card" aria-labelledby="settings-heading">
          <div className="section-heading"><span className="step-number">01</span><div><p>CHARACTER SETUP</p><h2 id="settings-heading">キャラクター設定</h2></div></div>
          {people && <>
            <div className="character-tabs" role="group" aria-label="編集するキャラクター">
              {characters.map((c, i) => <button type="button" key={i} className={activeSlot === i ? "selected" : ""} aria-pressed={activeSlot === i} onClick={() => setActiveSlot(i)}>
                <span className={`slot-dot slot-${i}`}>{slotLabel(i)}</span>
                <span>{characterName(c, i)}<small>{c.height}cm</small></span>
              </button>)}
            </div>
            <div className="cast-actions">
              <button type="button" className="add-character" disabled={!ready || characters.length >= MAX_CHARACTERS} onClick={addCharacter}>
                ＋ キャラを追加（{characters.length}/{MAX_CHARACTERS}）
              </button>
              {group && <button type="button" className="remove-character" onClick={removeCharacter}>{slotLabel(activeSlot)}を外す</button>}
            </div>
            {removed && characters.length < MAX_CHARACTERS && <button type="button" className="text-button restore-character" onClick={restoreCharacter}>
              「{characterName(removed.character, removed.slot)}」を比較に戻す
            </button>}
          </>}
          <CharacterEditor key={activeSlot} character={current} slot={activeSlot} onChange={changeCharacter} ready={ready}
            onSave={saveCharacter} onGenerate={() => { changeCharacter(regenerate(current)); setMessage(current.lockedWeight !== null || current.weightMode === "manual" ? "指定した体重で結果を更新しました。" : "体重の候補を更新しました。"); resultRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); }} />
        </aside>
        <section className="library-panel" aria-labelledby="library-title" hidden={library.length === 0}>
          <div className="library-heading" hidden><h2 id="library-title">保存したキャラ</h2><span hidden>{library.length} / {MAX_SAVED}</span></div>
          <p className="field-hint" hidden>読み込み先を選んでください。編集後に保存すると、元のキャラを残して新しく保存します。</p>
          {library.length === 0 && <p className="library-empty" hidden>保存したキャラはここに表示されます。</p>}
          <ul className="saved-list" hidden={library.length === 0}>{library.map((entry, index) => <li key={entry.id}>
            <div><strong>{entry.character.name || "名前なし"}</strong><small>{entry.character.height}cm · {weightFor(entry.character)}kg · {profileFor(entry.character).label}</small></div>
            <div className="library-buttons">
              {characters.map((_, slot) => <button type="button" key={slot} aria-label={`${entry.character.name}を${slotLabel(slot)}に読み込む`} onClick={() => loadCharacter(entry, slot)}>{slotLabel(slot)}へ</button>)}
              <button className="delete-saved" type="button" aria-label={`${entry.character.name}の保存を削除`} onClick={() => { if (persistLibrary(library.filter((c) => c.id !== entry.id), "保存を削除しました。元に戻せます。")) setUndo({ item: entry, index }); }}>×</button></div>
          </li>)}</ul>
        </section>
        {undo && <button type="button" className="text-button" onClick={() => {
          if (library.length >= MAX_SAVED) { setMessage("保存件数が上限のため復元できません。1件空けてください。"); return; }
          const restored = [...library]; restored.splice(Math.min(undo.index, restored.length), 0, undo.item);
          if (persistLibrary(restored, "削除したキャラを復元しました。")) setUndo(null);
        }}>直前の削除を元に戻す</button>}
      </div>
      <section className="result-column" aria-labelledby="result-heading">
        {!people && <div className="object-choices"><div className="comparison-controls"><h3>何と比べる？</h3><label className="comparison-select-wrap"><span className="sr-only">比較対象を選択</span><select value={state.comparisonId} onChange={(e) => change({ ...state, comparisonId: e.target.value })}>
          {Array.from(new Set(comparisons.map((c) => c.group))).map((group) => <optgroup key={group} label={group}>{comparisons.filter((c) => c.group === group).map((c) => <option key={c.id} value={c.id}>{c.label}（{c.height}cm）</option>)}</optgroup>)}
        </select></label></div><div className="quick-comparisons">{["average-man", "average-woman", "door", "vending-machine", "kei-car"].map((id) => {
          const item = comparisons.find((c) => c.id === id)!;
          return <button type="button" key={id} className={id === state.comparisonId ? "selected" : ""} aria-pressed={id === state.comparisonId} onClick={() => change({ ...state, comparisonId: id })}><ComparisonIcon comparison={item} /><span>{item.shortLabel}</span></button>;
        })}</div></div>}
        <div className="result-card" id="character-result" ref={resultRef}>
          <div className="result-topline"><div className="section-heading compact"><span className="step-number">02</span><div><p>{overlay ? "OVERLAY" : people ? "SIDE BY SIDE" : "LIFE SIZE"}</p><h2 id="result-heading">{group ? `${characters.length}人の身長比較` : people ? "ふたりの身長比較" : "生成結果"}</h2></div></div><span className="result-badge">CHARACTER DATA</span></div>
          {!group &&
            <div className={people ? "summary-grid paired" : "summary-grid"}>
              <CharacterSummary character={a} slot={0} state={state} />
              {people && <CharacterSummary character={b} slot={1} state={state} />}
            </div>}
          {overlay && <div className="overlay-controls" data-html2canvas-ignore="true"
            data-compact={state.individualSpacing && state.individualTransparency}>
            <OverlayAdjustment kind="spacing" state={state} change={change} changeCharacter={changeCharacter} />
            <OverlayAdjustment kind="transparency" state={state} change={change} changeCharacter={changeCharacter} />
            <LayerOrder state={state} onChange={changeLayerOrder} />
          </div>}
          {group || overlay
            ? <GroupScene characters={characters} showGuides={state.showGuides} frontSlot={overlay ? state.frontSlot : undefined}
                layerOrder={state.layerOrder} overlaySpacing={state.overlaySpacing} overlayTransparency={state.overlayTransparency}
                individualSpacing={state.individualSpacing} individualTransparency={state.individualTransparency} />
            : <ScaleScene character={a} partner={people ? b : undefined} comparison={comparison} showGuides={state.showGuides} />}
          {group && <GroupSummary state={state} />}
          {state.showGuides && <GuideTable characters={people ? characters : [a]} />}
          {!group && <div className="insights-section"><div className="insights-heading"><div><p>{people ? "RELATIONSHIP NOTES" : "LIFE-SIZE NOTES"}</p><h3>{people ? "ふたりを描くヒント" : "このキャラは…"}</h3></div><span>サイズ感のメモ</span></div>
            <div className={`insight-grid${people ? " pair-notes" : ""}`}>{notes.map((note, i) => <div className="insight-item" key={i}><span>{String(i + 1).padStart(2, "0")}</span><p>{note}</p></div>)}</div>
          </div>}
          <p className="result-disclaimer">シルエットと身体位置は創作向けの目安です。個人差や姿勢は反映しません。{!people && "比較対象の寸法は代表例です。"}</p>
          <div className="card-footer"><Brand compact /><p>FOR CHARACTER CREATORS</p></div>
        </div>
        <div className="result-actions">
          <label className="check-control transparent-option"><input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />背景を透過して保存</label>
          <div className="export-buttons"><button className="save-button" type="button" onClick={savePng} disabled={!ready || saving}>{saving ? "画像を作成中…" : "↓ 結果をPNGで保存"}</button><button className="secondary-button" type="button" disabled={!ready} onClick={share}>↗ 比較URLをコピー</button></div>
          <p>カード全体を幅1800pxで保存。体重・BMIの表示設定も反映します。</p>
          {saveError && <p className="error-message" role="alert">{saveError}</p>}
          {shareUrl && <div className="share-panel"><label htmlFor="share-url">共有URL</label><input id="share-url" ref={shareRef} value={shareUrl} readOnly onFocus={(e) => e.target.select()} /><p>表示中のキャラの名前・身長・体型などを含みます。保存キャラ一覧は含みません。{state.showWeight || state.showBmi ? "体重またはBMIを表示しているため、正確な体重も含まれます。" : "非表示の体重・BMIは含みません。"}</p></div>}
          {restoredShared && !state.showWeight && !state.showBmi && <p>共有元の体重は含まれていません。表示を有効にすると、この画面での推定値が表示されます。</p>}
        </div>
      </section>
    </section>
    <div className="toast" role="status" aria-live="polite" aria-atomic="true">{message && <><span>{message}</span><button type="button" aria-label="通知を閉じる" onClick={() => setMessage("")}>×</button></>}</div>
    <section className="how-it-works" hidden aria-labelledby="how-heading"><p className="eyebrow"><span />QUICK GUIDE</p><h2 id="how-heading">設定・比較・保存の手順</h2><div className="guide-grid">
      <div><span>1</span><strong>キャラを設定する</strong><p>名前・身長・体型を設定。よく使うキャラは保存して、いつでも呼び出せます。</p></div>
      <div><span>2</span><strong>並べて確かめる</strong><p>身長差や目線、肩・腰・膝の位置を比較。身近な物との比較にも切り替えられます。</p></div>
      <div><span>3</span><strong>創作の資料にする</strong><p>必要な情報だけ表示してPNG保存。比較URLなら同じ設定を相手も開けます。</p></div>
    </div></section>
    <footer className="site-footer"><Brand /><p>キャラクターの身長・体格を比較する創作資料ツール</p><small>体重・BMIは創作向けの目安です。医療的な判断には使用しないでください。保存データはブラウザのデータ削除で消去されます。</small></footer>
  </main>;
}
