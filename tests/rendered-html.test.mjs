import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as character from "../app/lib/character.ts";
import { objectOutlines } from "../app/components/objectOutlines.ts";
import silhouettes from "../app/data/silhouettes.json" with { type: "json" };

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the character maker", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /身長・体重メーカー/);
  assert.match(html, /<main class="site-shell" id="top">/);
  assert.match(html, /<section class="hero"\s+hidden\b/);
  assert.match(html, /キャラクター設定/);
  assert.match(html, /ふたりの身長比較/);
  assert.equal((html.match(/data-silhouette-style="character"/g) ?? []).length, 2);
  assert.equal((html.match(/data-outfit="loose-sleeves"/g) ?? []).length, 2);
  const header = html.match(/<header class="site-header">([\s\S]*?)<\/header>/)?.[1] ?? "";
  assert.match(header, /身体位置ガイド/);
  assert.match(header, /カード・URLに表示[\s\S]*体重[\s\S]*BMI/);
  assert.equal((header.match(/type="checkbox"/g) ?? []).length, 3);
  assert.equal((html.match(/class="view-controls"/g) ?? []).length, 1);
  assert.doesNotMatch(html, /顔・頭の大きさ|年齢|head-size|age-grid/);
  assert.match(html, /キャラを追加/);
  const modes = html.match(/<div class="comparison-modes">([\s\S]*?)<section class="maker-layout"/)?.[1] ?? "";
  assert.match(modes.replaceAll("<!-- -->", ""), /2人で比べる/);
  assert.match(modes, /比較モード[\s\S]*人で比べる[\s\S]*身近な物と比べる[\s\S]*人物の並べ方[\s\S]*横並び[\s\S]*重ねて表示/);
  assert.equal((modes.match(/<button /g) ?? []).length, 4);
  assert.equal((html.match(/aria-label="人物の並べ方"/g) ?? []).length, 1);
  assert.match(html, /サイトメニュー/);
  assert.match(html, /更新情報/);
  assert.match(html, /Help/);
  assert.match(html, /ライトモード/);
  assert.match(html, /ダークモード/);
  assert.match(html, /<p class="privacy-note"\s+hidden\b/);
  assert.match(html, /<div class="library-heading"\s+hidden\b/);
  assert.match(html, /<h2 id="library-title">保存したキャラ<\/h2><span\s+hidden\b/);
  assert.match(html, /<section class="library-panel"[^>]*\shidden\b/);
  assert.match(html, /このキャラを保存/);
  assert.match(html, /<p class="field-hint"\s+hidden[^>]*>読み込み先を選んでください。/);
  assert.match(html, /<p class="library-empty"\s+hidden[^>]*>保存したキャラはここに表示されます。/);
  assert.match(html, /<ul class="saved-list"\s+hidden\b/);
  assert.match(html, /比較URLをコピー/);
  assert.match(html, /結果をPNGで保存/);
  assert.match(html, /<section class="how-it-works"[^>]*\shidden\b/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/);
});

async function loadComponent(name, imports = {}) {
  const url = new URL(`../app/components/${name}.tsx`, import.meta.url);
  const source = await readFile(url, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  });
  const require = createRequire(url);
  const componentModule = { exports: {} };
  const resolve = (id) => id === "../lib/character" ? character : imports[id] ?? require(id);
  new Function("require", "module", "exports", outputText)(resolve, componentModule, componentModule.exports);
  return componentModule.exports;
}

async function loadSilhouette() {
  return (await loadComponent("MannequinSilhouette")).default;
}

test("door, vending machine and kei car share one proportional outline between the scene and icon", async () => {
  const { ScaleScene, ComparisonIcon } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (const [id, height] of [["door", 200], ["vending-machine", 183], ["kei-car", 165]]) {
    const comparison = character.comparisons.find(c => c.id === id);
    assert.equal(comparison.height, height);
    const outline = objectOutlines[comparison.kind];
    const scene = renderToStaticMarkup(createElement(ScaleScene, { character: character.newCharacter(), comparison }));
    const icon = renderToStaticMarkup(createElement(ComparisonIcon, { comparison }));
    const shape = scene.match(/class="comparison-object">([\s\S]+?)<\/g>/)[1];
    for (const svg of [shape, icon]) {
      assert.equal(svg.match(/ d="([^"]+)"/)[1], outline.path);
      assert.match(svg, /fill-rule="evenodd"/);
      assert.doesNotMatch(svg, /\sfill="|NaN|Infinity/);
    }
    const [, x, top, scale] = shape.match(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/).map(Number);
    const measurement = scene.split('class="measurement comparison-measurement"')[1].split("</g>")[0];
    const shift = Number(measurement.match(/translate\(([\d.]+) /)[1]);
    const lineTop = Number(measurement.match(/y1="([\d.]+)"/)[1]);
    const floor = Number(measurement.match(/y2="([\d.]+)"/)[1]);
    const labelX = Number(measurement.match(/<rect x="([\d.]+)"/)[1]);
    assert.equal(top, lineTop);
    assert.equal(top + outline.height * scale, floor);
    assert.ok(x + outline.width * scale < labelX + shift);
  }
});

test("all three silhouettes match their supplied contours at standard settings", async () => {
  const Silhouette = await loadSilhouette();
  for (const { id: gender } of character.genders) {
    const html = renderToStaticMarkup(Silhouette({ x: 0, baseY: 330, pixelHeight: 330, gender }));
    assert.match(html, /translate\(0 330\) scale\(1\.5\)/);
    const rings = [...html.matchAll(/M([^Z]+)Z/g)].map(([, ring]) =>
      ring.split(" ").map(pair => {
        const [x, y] = pair.split(",").map(Number);
        return [x, Math.abs(y)];
      })
    );
    assert.deepEqual(rings, silhouettes[gender]);
  }
});

test("character silhouettes keep hair and shoes on the height marks for every profile", async () => {
  const Silhouette = await loadSilhouette();
  const outfits = { female: "ribbon-dress", male: "long-coat", neutral: "loose-sleeves" };

  for (const { id: gender } of character.genders) {
    const shapes = new Set();
    for (const { id: bodyType, width: widthScale } of character.profiles) {
      const html = renderToStaticMarkup(Silhouette({ x: 100, baseY: 300, pixelHeight: 220, gender, bodyType, widthScale }));
      assert.match(html, /data-silhouette-style="character"/);
      assert.doesNotMatch(html, /NaN|Infinity|undefined/);
      assert.match(html, /translate\(100 300\) scale\(1\)/);
      assert.ok(html.includes('data-outfit="' + outfits[gender] + '"'));
      assert.match(html, /fill-rule="evenodd"/);
      const d = html.match(/ d="([^"]+)"/)[1];
      const coords = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)];
      const ys = coords.map(([, , y]) => Number(y));
      assert.equal(Math.min(...ys), -220);
      assert.equal(Math.max(...ys), 0);
      assert.equal((d.match(/M/g) ?? []).length, silhouettes[gender].length);
      assert.equal(Number(coords[0][1]), silhouettes[gender][0][0][0]);
      shapes.add(d);
    }
    assert.equal(shapes.size, character.profiles.length);
  }
});

test("3–12 figures use one floor and scale with optional guides and correct height range", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (let n = 3; n <= character.MAX_CHARACTERS; n++) {
    for (const sameHeight of [false, true]) {
      const characters = Array.from({ length: n }, (_, i) => ({
        ...character.newCharacter(), gender: "female", bodyType: "large",
        height: sameHeight || i % 2 === 0 ? 230 : 100,
      }));
      const renderScene = showGuides => renderToStaticMarkup(createElement(GroupScene, { characters, showGuides }));
      const html = renderScene(true);
      assert.doesNotMatch(html, /NaN|Infinity|undefined/);
      assert.ok(html.includes(sameHeight ? "<strong>0cm" : "<strong>130cm"));
      assert.equal((html.match(/class="body-guides/g) ?? []).length, n);
      assert.doesNotMatch(renderScene(false), /class="body-guides/);
      const figures = [...html.matchAll(/transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"/g)];
      assert.equal(figures.length, n);
      const scale = Number(figures[0][3]) / characters[0].height;
      const floor = Number(html.match(/class="ground-line"[^>]+y1="([\d.]+)"/)[1]);
      for (const [i, [, x, y, s]] of figures.entries()) {
        assert.equal(Number(y), floor);
        assert.ok(Math.abs(Number(s) - characters[i].height * scale) < 1e-8);
        if (i) assert.ok(Number(x) - Number(figures[i-1][1]) > 2 * 61 * Math.max(Number(s), Number(figures[i-1][3])));
      }
    }
  }
});

test("overlays stagger figures on one floor and keep labels and guides attached to their subjects", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (let n = 2; n <= character.MAX_CHARACTERS; n++) {
    for (const [height, overlaySpacing] of [[100], [230], [null], [100, 0], [230, 0], [null, 41], [230, 200], [null, 200]]) {
      const characters = Array.from({ length: n }, (_, i) => ({
        ...character.newCharacter(), height: height ?? (i % 2 ? 230 : 100),
      }));
      const frontSlot = height === 100 ? 0 : n - 1;
      const html = renderToStaticMarkup(createElement(GroupScene, { characters, showGuides: true, frontSlot, overlaySpacing }));
      assert.doesNotMatch(html, /NaN|Infinity|undefined/);
      const floor = Number(html.match(/class="ground-line"[^>]+y1="([\d.]+)"/)[1]);
      const figures = [...html.matchAll(/class="group-person slot-(\d+)[^"]*"[^>]*><g [^>]*transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/g)];
      assert.equal(new Set(figures.map(f => f[1])).size, n);
      assert.equal(Number(figures.at(-1)[1]), frontSlot);
      const centers = [];
      for (const [, slot, x, y, scale] of figures) {
        centers[Number(slot)] = Number(x);
        assert.equal(Number(y), floor);
        assert.ok(Math.abs(Number(scale) * 220 - characters[slot].height * 1.65) < 1e-8);
      }
      assert.equal(centers[0] + centers.at(-1), 800);
      const standard = Math.min((height ?? 100) * 1.65 * 0.12, 32, 92 / (n - 1));
      const expected = standard * (overlaySpacing ?? 100) / 100;
      assert.ok(centers.slice(1).every((x, i) => Math.abs(x - centers[i] - expected) < 1e-8));
      const leaders = [...html.matchAll(/class="overlay-marker slot-(\d+)[^"]*"><path d="[^"]*H([\d.]+)"/g)];
      assert.equal(leaders.length, n);
      for (const [, slot, endpoint] of leaders) assert.equal(Number(endpoint), centers[Number(slot)]);
      const guides = [...html.matchAll(/<circle cx="([\d.]+)"/g)];
      assert.equal(guides.length, 4);
      assert.ok(guides.every(g => Number(g[1]) === centers[frontSlot]));
      const labels = [...html.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="160" height="42"/g)];
      assert.equal(labels.length, n);
      assert.equal(labels.filter(([, x]) => Number(x) < 400).length, Math.ceil(n / 2));
      labels.forEach(([, x, y], i) => {
        assert.ok(Number(y) >= 0 && Number(y) + 42 < floor);
        assert.ok(labels.slice(0, i).every(other => other[1] !== x || Math.abs(other[2] - y) >= 42));
      });
      assert.ok(html.includes(`body-guides guides-${frontSlot}`));
      assert.equal((html.match(/class="body-guides/g) ?? []).length, 1);
    }
  }
});

test("transparency changes only the silhouettes and preserves the original foreground contrast", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (const n of [2, 5, 12]) {
    const characters = Array.from({ length: n }, () => character.newCharacter());
    const draw = (overlayTransparency, overlay = true) => renderToStaticMarkup(createElement(GroupScene, {
      characters, showGuides: true, frontSlot: overlay ? 1 : undefined, overlaySpacing: 135, overlayTransparency,
    }));
    const standard = draw();
    assert.equal(draw(46), standard);
    assert.equal(draw(0, false), draw(100, false));
    const paint = /class="group-person slot-(\d+)[^"]*" opacity="([\d.]+)" fill-opacity="([\d.]+)"/g;
    const previous = Array(n).fill(Infinity);
    for (const value of [0, 23, 46, 73, 100]) {
      const svg = draw(value);
      assert.equal(svg.replace(paint, "person-$1"), standard.replace(paint, "person-$1"));
      const layers = [...svg.matchAll(paint)];
      assert.equal(layers.length, n);
      for (const [, slot, opacity, fill] of layers) {
        const alpha = Number(opacity) * Number(fill);
        assert.ok(alpha < previous[slot]);
        previous[slot] = alpha;
        if (slot === "1") assert.ok(Math.abs(alpha - (100 - value) / 100) < 1e-8);
        if (value === 0) assert.equal(alpha, 1);
        if (value === 46) assert.equal(alpha, slot === "1" ? 0.54 : Math.min(0.32, 1.2 / n));
        if (value === 100) assert.equal(Number(opacity), 0);
      }
    }
  }
});

test("individual overlay settings track each silhouette across foreground and group changes", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (const count of [2, 3, 12]) {
    const characters = Array.from({ length: count }, (_, i) => ({
      ...character.newCharacter(), height: 188 - i * 3, transparency: [0, 100, 17, 81, undefined][i % 5],
    }));
    const draw = (frontSlot, individualTransparency, cast = characters) => renderToStaticMarkup(createElement(GroupScene, {
      characters: cast, frontSlot, individualTransparency, overlaySpacing: 150, showGuides: true,
    }));
    const automatic = characters.map(() => ({ ...character.newCharacter() }));
    for (const i of [0, count - 1]) {
      const html = draw(i, true);
      const paint = /class="group-person slot-(\d+)[^"]*" opacity="([\d.]+)" fill-opacity="([\d.]+)"/g;
      const layers = [...html.matchAll(paint)];
      assert.equal(layers.length, count);
      assert.equal(html.replace(paint, "person-$1"), draw(i, false).replace(paint, "person-$1"));
      for (const [, slot, opacity, fill] of layers) {
        const custom = characters[slot].transparency;
        const auto = Number(slot) === i ? .54 : Math.min(.32, 1.2 / count);
        assert.ok(Math.abs(opacity * fill - (custom === undefined ? auto : 1 - custom / 100)) < 1e-8);
        if (custom === 100) assert.equal(Number(opacity), 0);
      }
      assert.equal(draw(i, true, automatic), draw(i, false, automatic));
    }
    assert.equal(draw(undefined, true), draw(undefined, false));
  }
});

test("each horizontal slider moves only its own silhouette, leader and guide anchor", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (let n = 2; n <= character.MAX_CHARACTERS; n++) {
    const cast = Array.from({ length: n }, (_, i) => ({
      ...character.newCharacter(), height: i % 2 ? 100 : 230, transparency: 10 + i,
    }));
    const front = Math.floor(n / 2);
    const draw = (characters, individualSpacing = true, frontSlot = front) => renderToStaticMarkup(createElement(GroupScene, {
      characters, frontSlot: frontSlot ?? undefined, individualSpacing, overlaySpacing: 173, individualTransparency: true, showGuides: true,
    }));
    const coords = svg => Object.fromEntries([...svg.matchAll(/class="group-person slot-(\d+)[^"]*"[^>]*><g [^>]*transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/g)]
      .map(([, slot, x, y, scale]) => [slot, { x: Number(x), y, scale }]));
    const bulk = draw(cast, false);
    assert.equal(draw(cast), bulk);
    const original = coords(bulk);
    const limit = Math.max(46, Math.min(32 * (n - 1), 92));
    for (const offsetX of [-100, -35, 0, 72, 100]) {
      const adjusted = cast.map((c, i) => i === front ? { ...c, offsetX } : c);
      const svg = draw(adjusted);
      const figures = coords(svg);
      assert.deepEqual(figures, { ...original, [front]: { ...original[front], x: 400 + limit * offsetX / 100 } });
      const leaders = [...svg.matchAll(/class="overlay-marker slot-(\d+)[^"]*"><path d="[^"]*H([\d.]+)"/g)];
      assert.equal(leaders.length, n);
      for (const [, i, x] of leaders) assert.equal(Number(x), figures[i].x);
      assert.deepEqual([...svg.matchAll(/<circle cx="([\d.]+)"/g)].map(m => Number(m[1])), Array(4).fill(figures[front].x));
      assert.equal(draw(adjusted, false), bulk);
      assert.equal(draw(adjusted, true, null), draw(cast, false, null));
    }
  }
});

test("manual layers paint back to front without moving, recoloring or relabeling characters", async () => {
  const { GroupScene } = await loadComponent("ScaleScene", {
    "./MannequinSilhouette": await loadSilhouette(),
    "./objectOutlines": { objectOutlines },
  });
  for (let n = 2; n <= character.MAX_CHARACTERS; n++) {
    const characters = Array.from({ length: n }, (_, i) => ({
      ...character.newCharacter(), height: 153 + i % 4, transparency: i * 7, offsetX: 90 - i * 16,
    }));
    const draw = (frontSlot, layerOrder) => renderToStaticMarkup(createElement(GroupScene, {
      characters, frontSlot, layerOrder, showGuides: true, individualTransparency: true, individualSpacing: true,
    }));
    const layers = svg => [...svg.matchAll(/class="group-person slot-(\d+)[^"]*"[^>]*><g [^>]*transform="[^"]+"/g)];
    const order = characters.map((_, i) => i).reverse();
    for (const front of [0, n - 1]) {
      const moved = character.moveLayer(order, front, 0);
      const manual = draw(front, moved);
      assert.deepEqual(layers(manual).map(m => Number(m[1])), [...moved].reverse());
      assert.deepEqual(layers(manual).map(m => m[0]).sort(), layers(draw(front)).map(m => m[0]).sort());
      assert.ok(manual.includes('class="body-guides guides-' + front + '"'));
      assert.ok(manual.includes('class="overlay-marker slot-' + front + ' foreground"'));
    }
    assert.equal(draw(undefined, order), draw(undefined));
  }
});

test("keeps editable BMI and comparison data external", async () => {
  const [bmiSource, comparisonSource, packageSource] = await Promise.all([
    readFile(new URL("../app/data/bmi-profiles.json", import.meta.url), "utf8"),
    readFile(new URL("../app/data/comparisons.json", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);
  const bmiProfiles = JSON.parse(bmiSource);
  const comparisons = JSON.parse(comparisonSource);

  assert.equal(bmiProfiles.length, 7);
  assert.ok(bmiProfiles.every((item) => item.min < item.max && item.width > 0));
  assert.ok(comparisons.length >= 15);
  assert.ok(comparisons.every((item) => item.id && item.height > 0 && item.kind));
  assert.match(packageSource, /"html2canvas": "1\.4\.1"/);
});
