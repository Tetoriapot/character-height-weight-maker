import { useId } from "react";
import {
  characterName, landmarks, profileFor, slotLabel, DEFAULT_OVERLAY_SPACING, MAX_OVERLAY_SPACING,
  DEFAULT_OVERLAY_TRANSPARENCY, type Character,
} from "../lib/character";
import Silhouette from "./MannequinSilhouette";
import { objectOutlines } from "./objectOutlines";

export type Comparison = {
  id: string;
  label: string;
  shortLabel: string;
  height: number;
  kind: string;
  group: string;
};

type ObjectShapeProps = {
  kind: string;
  x: number;
  baseY: number;
  pixelHeight: number;
  className?: string;
};

const objectWidths: Record<string, number> = {
  doorKnob: 92,
  traffic: 72,
  shelf: 126,
  desk: 170,
  chair: 108,
  car: 225,
  sofa: 190,
  fridge: 116,
  bed: 210,
};

function ObjectShape({ kind, x, baseY, pixelHeight, className }: ObjectShapeProps) {
  const outline = objectOutlines[kind];
  if (outline) {
    const scale = pixelHeight / outline.height;
    return (
      <path className={className ?? "object-fill"} aria-hidden="true" fillRule="evenodd"
        transform={`translate(${x - outline.width * scale / 2} ${baseY - pixelHeight}) scale(${scale})`}
        d={outline.path} />
    );
  }
  const width = className === "mini-object" ? 38 : (objectWidths[kind] ?? 120);
  const common = { className, "aria-hidden": true };
  const frame = { x: x - width / 2, y: baseY - pixelHeight, width, height: pixelHeight };

  return (
    <svg {...common} {...frame} viewBox="0 0 100 100" preserveAspectRatio="none">
      {kind === "doorKnob" && (
        <>
          <rect className="object-line" x="49" y="3" width="3" height="97" rx="1.5" />
          <circle className="object-fill" cx="50" cy="7" r="10" />
          <rect className="object-accent" x="49" y="5" width="30" height="5" rx="2.5" />
        </>
      )}
      {kind === "traffic" && (
        <>
          <rect className="object-line" x="46" y="16" width="8" height="84" rx="3" />
          <rect className="object-fill" x="24" y="1" width="52" height="36" rx="7" />
          <circle className="object-accent" cx="50" cy="19" r="9" />
        </>
      )}
      {kind === "shelf" && (
        <>
          <rect className="object-fill" x="6" y="2" width="88" height="98" rx="3" />
          {[20, 39, 58, 77].map((y) => <rect className="object-detail" key={y} x="13" y={y} width="74" height="4" rx="1" />)}
          {[13, 31, 49, 67].map((xPos) => <rect className="object-accent-soft" key={xPos} x={xPos} y="7" width="13" height="11" rx="2" />)}
        </>
      )}
      {kind === "desk" && (
        <>
          <rect className="object-fill" x="5" y="10" width="90" height="24" rx="3" />
          <path className="object-line" d="M18 30 L13 100 M82 30 L87 100" />
          <rect className="object-detail" x="16" y="37" width="68" height="10" rx="2" />
        </>
      )}
      {kind === "chair" && (
        <>
          <rect className="object-fill" x="18" y="3" width="64" height="45" rx="8" />
          <rect className="object-fill" x="13" y="48" width="74" height="17" rx="4" />
          <path className="object-line" d="M23 61 L16 100 M77 61 L84 100" />
        </>
      )}
      {kind === "car" && (
        <>
          <path className="object-fill" d="M3 55 Q8 37 25 31 L43 14 L72 16 L88 37 Q96 45 98 63 L94 81 L7 81 Z" />
          <path className="object-window" d="M31 34 L47 20 L69 21 L81 38 Z" />
          <circle className="object-dark" cx="24" cy="82" r="12" />
          <circle className="object-dark" cx="78" cy="82" r="12" />
          <circle className="object-wheel" cx="24" cy="82" r="5" />
          <circle className="object-wheel" cx="78" cy="82" r="5" />
        </>
      )}
      {kind === "sofa" && (
        <>
          <rect className="object-fill" x="5" y="27" width="90" height="55" rx="13" />
          <rect className="object-detail" x="13" y="8" width="74" height="53" rx="15" />
          <path className="object-line" d="M50 13 V61" />
          <rect className="object-dark" x="16" y="81" width="8" height="19" rx="2" />
          <rect className="object-dark" x="76" y="81" width="8" height="19" rx="2" />
        </>
      )}
      {kind === "fridge" && (
        <>
          <rect className="object-fill" x="8" y="2" width="84" height="98" rx="6" />
          <path className="object-line" d="M9 40 H91" />
          <rect className="object-accent" x="74" y="11" width="5" height="22" rx="2.5" />
          <rect className="object-accent" x="74" y="49" width="5" height="18" rx="2.5" />
        </>
      )}
      {kind === "bed" && (
        <>
          <rect className="object-fill" x="3" y="38" width="94" height="45" rx="8" />
          <rect className="object-detail" x="8" y="14" width="30" height="30" rx="10" />
          <rect className="object-line" x="7" y="79" width="5" height="21" rx="2" />
          <rect className="object-line" x="88" y="79" width="5" height="21" rx="2" />
        </>
      )}
    </svg>
  );
}

export function ComparisonIcon({ comparison }: { comparison: Comparison }) {
  if (["person", "child"].includes(comparison.kind)) {
    return (
      <svg className="comparison-icon" viewBox="0 0 48 48" aria-hidden="true">
        <Silhouette x={24} baseY={45} pixelHeight={39} widthScale={comparison.kind === "child" ? 0.82 : 0.92} gender={comparison.id === "average-woman" ? "female" : comparison.id === "average-man" ? "male" : "neutral"} schoolReference={comparison.kind === "child"} muted />
      </svg>
    );
  }

  return (
    <svg className="comparison-icon" viewBox="0 0 48 48" aria-hidden="true">
      <ObjectShape kind={comparison.kind} x={24} baseY={45} pixelHeight={38} className="mini-object" />
    </svg>
  );
}

function HeightGrid({ baseY, pixelsPerCm, marks = [50, 100, 150, 200], width = 800 }: {
  baseY: number; pixelsPerCm: number; marks?: number[]; width?: number;
}) {
  return <>
    {marks.map((mark) => {
      const y = baseY - mark * pixelsPerCm;
      return <g className="height-grid" key={mark}>
        <line x1="62" y1={y} x2={width - 54} y2={y} />
        <text x="42" y={y + 4}>{mark}</text>
      </g>;
    })}
    <line className="ground-line" x1="48" y1={baseY} x2={width - 48} y2={baseY} />
  </>;
}

function BodyGuides({ character, index, cx, pointX = cx, reach, baseY, pixelsPerCm, labels = true }: {
  character: Character; index: number; cx: number; pointX?: number; reach: number; baseY: number; pixelsPerCm: number; labels?: boolean;
}) {
  return <g className={`body-guides guides-${index}`}>
    {landmarks(character).map((point) => {
      const y = baseY - character.height * point.ratio * pixelsPerCm;
      return <g key={point.id}>
        <line x1={cx - reach} x2={cx + reach} y1={y} y2={y} />
        <circle cx={pointX} cy={y} r="2.6" />
        {labels && <text x={cx + reach + 5} y={y + 4}>{point.label}</text>}
      </g>;
    })}
  </g>;
}

type GroupProps = { characters: Character[]; showGuides: boolean };

type OverlaySettings = { frontSlot: number; overlaySpacing: number; overlayTransparency: number };

function OverlayScene({ characters, showGuides, frontSlot, description, overlaySpacing, overlayTransparency }:
  GroupProps & OverlaySettings & { description: string }) {
  const baseY = 430;
  const pixelsPerCm = 1.65;
  const gaps = characters.length - 1;
  const shortest = Math.min(...characters.map(c => c.height)) * pixelsPerCm;
  const maxStandardSpan = Math.min(32 * gaps, 92);
  const standardStep = Math.min(shortest * 0.12, maxStandardSpan / gaps);
  const step = standardStep * (overlaySpacing / 100);
  // Reserve space for the widest setting so moving the slider never rescales the figures.
  const pad = Math.max(0, (maxStandardSpan * MAX_OVERLAY_SPACING / 100 - 92) / 2);
  const width = 800 + 2 * pad;
  const figures = characters.map((c, i) => ({
    c, i, cx: 400 + (i - (characters.length - 1) / 2) * step, top: baseY - c.height * pixelsPerCm,
  }));
  const front = figures[frontSlot];
  const ranked = [...figures].sort((a, b) => a.top - b.top);
  const layers = [...ranked.filter(f => f.i !== frontSlot), front];
  // Keep the original, count-dependent contrast at the default. Below it, fill
  // each figure towards solid. Above it, fade the outline and fill together.
  const frontFill = (100 - DEFAULT_OVERLAY_TRANSPARENCY) / 100;
  const backFill = Math.min(0.32, 1.2 / characters.length);
  const solidMix = Math.max(0, 1 - overlayTransparency / DEFAULT_OVERLAY_TRANSPARENCY);
  const opacity = Math.min(1, (100 - overlayTransparency) / (100 - DEFAULT_OVERLAY_TRANSPARENCY));
  // Split by slot, even when all figures have the same x at zero spacing.
  const remaining = [Math.ceil(figures.length / 2), Math.floor(figures.length / 2)];
  const nextY = [40, 40];
  const labels = ranked.map(({ c, i, cx, top }) => {
    const side = i <= gaps / 2 ? 0 : 1;
    remaining[side]--;
    const y = Math.min(Math.max(top, nextY[side]), baseY - 34 - remaining[side] * 56);
    nextY[side] = y + 56;
    const x = side ? 654 + pad : 146 - pad;
    const direction = side ? -1 : 1;
    return <g key={i} className={`overlay-marker slot-${i}${i === frontSlot ? " foreground" : ""}`}>
      <path d={`M${x + direction * 80} ${y} L${400 - direction * (92 + pad)} ${top} H${cx}`} />
      <rect x={x - 80} y={y - 21} width="160" height="42" rx="12" />
      <text x={x} y={y + 8}>{slotLabel(i)}　{c.height}cm</text>
    </g>;
  });
  return <svg className="scale-scene overlay-scene" viewBox={`${-pad} 0 ${width} 482`} role="img"
    aria-label={`重ねて表示　最前面は${slotLabel(frontSlot)}　${description}`}>
    <g transform={`translate(${-pad} 0)`}>
      <rect className="scene-background" width={width} height="482" rx="22" />
      <HeightGrid baseY={baseY} pixelsPerCm={pixelsPerCm} width={width} />
    </g>
    {labels}
    {layers.map(({ c, i, cx }) => {
      const fill = i === frontSlot ? frontFill : backFill;
      return <g key={i} className={`group-person slot-${i}${i === frontSlot ? " foreground" : ""}`}
        opacity={opacity} fillOpacity={fill + (1 - fill) * solidMix}>
        <Silhouette x={cx} baseY={baseY} pixelHeight={c.height * pixelsPerCm} widthScale={profileFor(c).width} bodyType={c.bodyType} gender={c.gender} />
      </g>;
    })}
    {showGuides && <BodyGuides character={front.c} index={frontSlot} cx={400} pointX={front.cx} reach={142 + pad} baseY={baseY} pixelsPerCm={pixelsPerCm} />}
    <text className={`front-label slot-${frontSlot}`} x="400" y="464">最前面　{slotLabel(frontSlot)}　{front.c.height}cm</text>
  </svg>;
}

export function GroupScene({
  characters, showGuides, frontSlot, overlaySpacing = DEFAULT_OVERLAY_SPACING,
  overlayTransparency = DEFAULT_OVERLAY_TRANSPARENCY,
}: GroupProps & Partial<OverlaySettings>) {
  const heights = characters.map((c) => c.height);
  const tallest = Math.max(...heights);
  const range = tallest - Math.min(...heights);
  const description = characters.map((c, i) => `${slotLabel(i)} ${characterName(c, i)} ${c.height}cm`).join("、");
  return <div className="group-scene">
    <div className="group-range">最大の身長差 <strong>{range}cm</strong></div>
    {frontSlot !== undefined
      ? <OverlayScene characters={characters} frontSlot={frontSlot} description={description} showGuides={showGuides}
          overlaySpacing={overlaySpacing} overlayTransparency={overlayTransparency} />
      : <LineupScene characters={characters} tallest={tallest} description={description} showGuides={showGuides} />}
  </div>;
}

function LineupScene({ characters, showGuides, tallest, description }: GroupProps & { tallest: number; description: string }) {
  const width = Math.max(800, 100 + characters.length * 110);
  const column = (width - 100) / characters.length;
  // Even the widest coat or skirt fits within 56% of the figure's height.
  // Reserve a gap between neighbours and apply the same scale to everyone.
  const pixelsPerCm = Math.min(1.55, (column - 16) / (0.56 * tallest));
  const baseY = 60 + tallest * pixelsPerCm;
  const marks = [50, 100, 150, 200].filter((height) => height <= tallest);
  return <div className="lineup-scroll" role="region" aria-label="横並びの比較図" tabIndex={0}>
    <svg className="scale-scene" style={{ minWidth: characters.length * 58 + 40 }}
      viewBox={`0 0 ${width} ${baseY + 58}`} role="img" aria-label={`身長比較　${description}`}>
      <rect className="scene-background" width={width} height={baseY + 58} rx="22" />
      <HeightGrid baseY={baseY} pixelsPerCm={pixelsPerCm} marks={marks} width={width} />
      {characters.map((c, i) => {
        const x = 60 + column * (i + 0.5);
        const h = c.height * pixelsPerCm;
        const top = baseY - h;
        const name = Array.from(c.name.trim());
        const limit = Math.floor((column - 44) / 18);
        const label = name.length > limit ? name.slice(0, limit - 1).join("") + "…" : name.join("");
        return <g className={`group-person slot-${i}`} key={i}>
          <Silhouette x={x} baseY={baseY} pixelHeight={h} widthScale={profileFor(c).width} bodyType={c.bodyType} gender={c.gender} />
          <g className="measurement">
            <rect x={x - 46} y={top - 45} width="92" height="34" rx="17" />
            <text x={x} y={top - 21}>{c.height}cm</text>
          </g>
          {showGuides && <BodyGuides character={c} index={i} cx={x} reach={column / 2 - 6} baseY={baseY} pixelsPerCm={pixelsPerCm} labels={false} />}
          <text className="figure-label" x={x} y={baseY + 36}>{slotLabel(i)}{label && `  ${label}`}</text>
        </g>;
      })}
    </svg>
  </div>;
}

export function ScaleScene({
  character, partner, comparison, showGuides = false,
}: {
  character: Character;
  partner?: Character;
  comparison: Comparison;
  showGuides?: boolean;
}) {
  const baseY = 416;
  const pixelsPerCm = 1.55;
  const { height, gender } = character;
  const widthScale = profileFor(character).width;
  const characterHeight = height * pixelsPerCm;
  const referenceHeight = partner?.height ?? comparison.height;
  const comparisonHeight = referenceHeight * pixelsPerCm;
  const outline = !partner && objectOutlines[comparison.kind];
  // Split any extra width between the object and its label, leaving a 16-unit gap.
  const halfWidth = outline ? comparisonHeight * outline.width / outline.height / 2 : 0;
  const offset = Math.max(0, halfWidth + 16 - (666 - 566)) / 2;
  const referenceX = 566 - offset;
  // The flared skirt and coat can reach a quarter of the figure height
  // on either side. Move the guides and labels together on tall figures.
  const extraRoom = (c: Character) => c.gender === "neutral" ? 0 : Math.max(0, c.height * pixelsPerCm / 4 - 74);
  const difference = height - referenceHeight;
  const relativeText = difference === 0 ? "同じ高さ" : `身長差 ${Math.abs(difference)}cm`;
  const firstName = characterName(character, 0);
  const secondName = partner ? characterName(partner, 1) : comparison.shortLabel;
  const gradientId = `glow-${useId().replaceAll(":", "")}`;

  return (
    <div className="scene-wrap">
      <svg
        className="scale-scene"
        viewBox="0 0 800 470"
        role="img"
        aria-label={`${firstName} ${height}cmと${secondName} ${referenceHeight}cmの比較`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--scene-glow-start)" />
            <stop offset="1" stopColor="var(--scene-glow-end)" />
          </linearGradient>
        </defs>
        <rect className="scene-background" x="0" y="0" width="800" height="470" rx="22" />
        <circle className="scene-glow" cx="400" cy="198" r="178" fill={`url(#${gradientId})`} />
        <HeightGrid baseY={baseY} pixelsPerCm={pixelsPerCm} />

        <g className="character-figure">
          <Silhouette x={270} baseY={baseY} pixelHeight={characterHeight} widthScale={widthScale} bodyType={character.bodyType} gender={gender} />
        </g>
        {partner ? (
          <g className="partner-figure">
            <Silhouette x={566} baseY={baseY} pixelHeight={comparisonHeight} widthScale={profileFor(partner).width} bodyType={partner.bodyType} gender={partner.gender} />
          </g>
        ) : ["person", "child"].includes(comparison.kind) ? (
          <g className="comparison-figure">
            <Silhouette
              x={566}
              baseY={baseY}
              pixelHeight={comparisonHeight}
              widthScale={comparison.kind === "child" ? 0.82 : 0.94}
              gender={comparison.id === "average-woman" ? "female" : comparison.id === "average-man" ? "male" : "neutral"}
              schoolReference={comparison.kind === "child"}
              muted
            />
          </g>
        ) : (
          <g className="comparison-object">
            <ObjectShape kind={comparison.kind} x={referenceX} baseY={baseY} pixelHeight={comparisonHeight} />
          </g>
        )}

        <g className="measurement character-measurement" transform={`translate(${-extraRoom(character)} 0)`}>
          <line x1="144" y1={baseY - characterHeight} x2="144" y2={baseY} />
          <line x1="136" y1={baseY - characterHeight} x2="152" y2={baseY - characterHeight} />
          <line x1="136" y1={baseY} x2="152" y2={baseY} />
          <rect x="101" y={baseY - characterHeight / 2 - 17} width="86" height="34" rx="17" />
          <text x="144" y={baseY - characterHeight / 2 + 5}>{height}cm</text>
        </g>
        <g className="measurement comparison-measurement" transform={`translate(${partner ? extraRoom(partner) : offset} 0)`}>
          <line x1="705" y1={baseY - comparisonHeight} x2="705" y2={baseY} />
          <line x1="697" y1={baseY - comparisonHeight} x2="713" y2={baseY - comparisonHeight} />
          <line x1="697" y1={baseY} x2="713" y2={baseY} />
          <rect x="666" y={baseY - comparisonHeight / 2 - 15} width="78" height="30" rx="15" />
          <text x="705" y={baseY - comparisonHeight / 2 + 5}>{referenceHeight}cm</text>
        </g>
        {showGuides && [character, ...(partner ? [partner] : [])].map((c, index) => (
          <BodyGuides key={index} character={c} index={index} cx={index === 0 ? 270 : 566}
            reach={76 + extraRoom(c)} baseY={baseY} pixelsPerCm={pixelsPerCm} />
        ))}
        <text className="figure-label character-label" x="270" y="449">{firstName.length > 14 ? `${firstName.slice(0, 13)}…` : firstName}</text>
        <text className="figure-label" x={referenceX} y="449">{secondName.length > 14 ? `${secondName.slice(0, 13)}…` : secondName}</text>
      </svg>
      <div className="scene-difference" aria-label={`比較結果：${relativeText}`}>
        <span>{partner ? "A × B" : comparison.shortLabel}</span>
        <strong>{relativeText}</strong>
      </div>
    </div>
  );
}
