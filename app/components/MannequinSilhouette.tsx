import { standardProportions as standard } from "../lib/character";
import silhouettes from "../data/silhouettes.json";

type SilhouetteProps = {
  x: number;
  baseY: number;
  pixelHeight: number;
  widthScale?: number;
  bodyType?: string;
  gender?: string;
  schoolReference?: boolean;
  className?: string;
  muted?: boolean;
};

const outfits = { female: "ribbon-dress", male: "long-coat", neutral: "loose-sleeves" };

// The fixed schoolchild in the object list retains its original outline.
const schoolProportions = {
  radius: 19.5, eyes: 220 - 19.5 * 1.18, shoulder: 220 - 19.5 * 2 - 12,
  waist: 125, hip: 104, knee: 49, shoulderScale: 0.9,
};

// All contours use the same 220-unit, floor-based scale as the guides.
// At the standard proportions and width the original artwork is unchanged.
function fitOutline(contours: number[][][], p: typeof standard, width: number, bodyType?: string) {
  const head = p.radius / standard.radius;
  const muscular = bodyType === "muscular";
  const shoulder = (0.32 + 0.68 * width) * p.shoulderScale * (muscular ? 1.07 : 1);
  const waist = width * (bodyType === "plump" ? 1.1 : muscular ? 0.94 : 1);

  // Original height, adjusted height and horizontal scale at each landmark.
  const bands = [
    [0, 0, 0.75 + 0.25 * width],
    [standard.knee, p.knee, 0.58 + 0.42 * width],
    [standard.hip, p.hip, 0.28 + 0.72 * width],
    [standard.waist, p.waist, waist],
    [standard.shoulder, p.shoulder, shoulder],
    [220 - 2 * standard.radius, 220 - 2 * p.radius, (shoulder + head) / 2],
    [standard.eyes, p.eyes, head],
    [220, 220, head],
  ];
  const round = (v: number) => Math.round(v * 100) / 100;
  function project([x, y]: number[]) {
    let i = 1;
    while (y > bands[i][0]) i++;
    const [from, bottom, lowerWidth] = bands[i - 1];
    const [to, top, upperWidth] = bands[i];
    const t = (y - from) / (to - from);
    const blend = t * t * (3 - 2 * t);
    const scale = lowerWidth + (upperWidth - lowerWidth) * blend;
    // Keep the loose ends of the ribbon, sleeves and coat from stretching
    // as much as the body underneath them.
    const offset = Math.max(-22, Math.min(22, x)) * (scale - 1);
    return `${round(x + offset)},${round(-bottom - (top - bottom) * t)}`;
  }
  return contours.map((ring) => `M${ring.map(project).join(" ")}Z`).join("");
}

export default function MannequinSilhouette({ x, baseY, pixelHeight, widthScale = 1, bodyType, gender = "neutral", schoolReference = false, className, muted }: SilhouetteProps) {
  const p = schoolReference ? schoolProportions : standard;
  const figure = gender === "female" || gender === "male" ? gender : "neutral";
  const transform = `translate(${x} ${baseY}) scale(${pixelHeight / 220})`;
  return <g className={className} data-muted={muted ? "true" : undefined} data-silhouette-style="character" data-outfit={outfits[figure]} transform={transform} aria-hidden="true">
    <path fillRule="evenodd" d={fitOutline(silhouettes[figure], p, widthScale, bodyType)} />
  </g>;
}
