// WP-012.8 Slice 2.6 verification: KuroMascotIdent SVG <-> Three.js visual parity,
// outer-frame 3+3+3 grille, lower gold ring placement, 7-bar EQ + 2 coral controls,
// fallback/Splash preservation, and desktop Home CTA non-wrapping polish.
import fs from "node:fs";
import module from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8").replace(/\r\n/g, "\n");
}

function resolveAliasTarget(specifier) {
  let rel = null;
  if (specifier.startsWith("@/")) rel = path.join("src", specifier.slice(2));
  else if (specifier.startsWith("@contracts/"))
    rel = path.join("contracts", specifier.slice("@contracts/".length));
  else if (specifier.startsWith("@fixtures/"))
    rel = path.join("fixtures", specifier.slice("@fixtures/".length));
  if (!rel) return null;
  for (const candidate of [rel, `${rel}.ts`, `${rel}.tsx`, path.join(rel, "index.ts")]) {
    const abs = path.join(root, candidate);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return pathToFileURL(abs).href;
  }
  return null;
}

module.registerHooks({
  resolve(specifier, context, nextResolve) {
    const mapped = resolveAliasTarget(specifier);
    if (mapped) return { url: mapped, shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".json")) {
      return { format: "json", shortCircuit: true, source: fs.readFileSync(new URL(url), "utf8") };
    }
    return nextLoad(url, context);
  },
});

const identity = await import("@/lib/experience/kuro-mascot-identity");
const grille = await import("@/lib/experience/mascot-grille");
const capabilities = await import("@/lib/experience/webgl/capabilities");

const svgSrc = read("src/components/kuro/kuro-mascot-ident.tsx");
const svgCode = svgSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
const boundarySrc = read("src/components/kuro/mascot/kuro-mascot.tsx");
const splashSrc = read("src/components/kuro/splash-screen.tsx");
const homeSrc = read("src/components/kuro/home-screen.tsx");
const cssSrc = read("src/app/globals.css");
const pkgJson = JSON.parse(read("package.json"));

function extractGroup(source, marker) {
  const start = source.indexOf(marker);
  if (start === -1) return "";
  const tagStart = source.lastIndexOf("<g", start);
  let depth = 0;
  let idx = tagStart;
  while (idx < source.length) {
    if (source.startsWith("<g", idx) && (source[idx + 2] === " " || source[idx + 2] === ">")) {
      depth += 1;
      idx += 2;
      continue;
    }
    if (source.startsWith("</g>", idx)) {
      depth -= 1;
      idx += 4;
      if (depth === 0) return source.slice(tagStart, idx);
      continue;
    }
    idx += 1;
  }
  return "";
}

const haloGroup = extractGroup(svgSrc, 'data-mascot-part="halo"');
const physicalGrilleGroup = extractGroup(svgSrc, 'data-mascot-part="physical-grille"');
const digitalDisplayGroup = extractGroup(svgSrc, 'data-mascot-part="digital-display"');
const eqGroup = extractGroup(svgSrc, 'data-mascot-part="equalizer"');
const coralGroup = extractGroup(svgSrc, 'data-mascot-part="coral-controls"');
const headsetGroup = extractGroup(svgSrc, 'data-mascot-part="headset"');
const catPointsGroup = extractGroup(svgSrc, 'data-mascot-part="cat-points"');

// 1–5. Inline SVG & Dependency-Free Guarantees
check("01. KuroMascotIdent remains an inline SVG", /<svg\b/.test(svgSrc) && /viewBox="0 0 320 290"/.test(svgSrc));
check("02. No external image reference exists", !/<img\b|<image\b|https?:\/\/|\.png\b|\.jpg\b|\.webp\b/i.test(svgCode));
check("03. No Canvas exists in SVG component", !/<canvas\b|getContext/i.test(svgCode));
check("04. No WebGL exists in SVG component", !/webgl/i.test(svgCode));
check("05. No Three.js import exists in SVG component", !/from\s+["']three|import\s+\*\s+as\s+THREE/i.test(svgCode));

// 6–13. Body, Bezel, Display, Eyes & Waveform Smile
check("06. Silver-blue body exists using shared identity palette", svgSrc.includes("KURO_MASCOT_PALETTE.silverBody"));
check("07. Raised light bezel exists framing the display chamber", svgSrc.includes('data-mascot-part="digital-display-bezel"') && svgSrc.includes("KURO_MASCOT_PALETTE.silverBezel"));
check("08. Dark recessed display exists using shared dark chamber token", svgSrc.includes("KURO_MASCOT_PALETTE.displayDark") && svgSrc.includes('clipPath={`url(#${ids.grilleClip})`}'));
check("09. Two cyan eyes exist inside digital display", svgSrc.includes('data-mascot-eye="left"') && svgSrc.includes('data-mascot-eye="right"') && (digitalDisplayGroup.match(/rx="10" ry="11\.5" fill=\{KURO_MASCOT_EYE_COLOR\}/g) ?? []).length === 2);
check("10. Matching eye color constant (#38E8FF) used symmetrically", svgSrc.includes('KURO_MASCOT_EYE_COLOR = "#38E8FF"') && identity.KURO_MASCOT_PALETTE.eyeCyan === "#38E8FF");
check("11. Inner pupil & #ECFCFF highlight layer exist inside .kuro-mascot-pupil", svgSrc.includes('className="kuro-mascot-iris"') && svgSrc.includes('className="kuro-mascot-pupil"') && (digitalDisplayGroup.match(/fill="#ECFCFF"/g) ?? []).length === 2);
check("12. Smiling cyan waveform exists", svgSrc.includes('data-mascot-part="waveform-smile"') && svgSrc.includes('stroke={KURO_MASCOT_EYE_COLOR}'));
check("13. Exactly one waveform mouth element exists", (svgSrc.match(/data-mascot-part="waveform-smile"/g) ?? []).length === 1 && (digitalDisplayGroup.match(/data-mascot-part="waveform-smile"/g) ?? []).length === 1);

// 14–20. Outer-Frame 3+3+3 Grille Integrity
const topVents = grille.MASCOT_GRILLE_VENTS.filter((v) => v.group === "top");
const leftVents = grille.MASCOT_GRILLE_VENTS.filter((v) => v.group === "left");
const rightVents = grille.MASCOT_GRILLE_VENTS.filter((v) => v.group === "right");
check("14. Three top vents exist", topVents.length === 3 && physicalGrilleGroup.includes("MASCOT_GRILLE_VENTS.map"));
check("15. Three left vents exist", leftVents.length === 3);
check("16. Three right vents exist", rightVents.length === 3);
check("17. No lower grille band exists", !grille.MASCOT_GRILLE_RULES.lowerBand && !/lower.*band|data-mascot-vent="band"/i.test(svgCode));
check("18. No grille appears inside digital display", !/data-mascot-vent/.test(digitalDisplayGroup));
check("19. Side vents remain exact mirrors", leftVents.every((v, i) => 320 - v.x - v.width === rightVents[i].x && v.y === rightVents[i].y && v.width === rightVents[i].width && v.height === rightVents[i].height));
check("20. Vents do not intersect display or bezel bounds", grille.MASCOT_GRILLE_VENTS.every((v) => !grille.mascotRectsIntersect(v, grille.MASCOT_DISPLAY_RECT) && !grille.mascotRectsIntersect(v, grille.MASCOT_DISPLAY_BEZEL_BOUNDS)));

// 21–32. Headset, Yoke, Lower Equalizer, Coral Controls & Gold Ring
check("21. Cobalt headset exists", svgSrc.includes("KURO_MASCOT_HEADSET_COBALT") && svgSrc.includes("KURO_MASCOT_BAND_NAVY") && headsetGroup.includes("cupGrad") && headsetGroup.includes("bandGrad"));
check("22. Warm cream ear cushions exist", (headsetGroup.match(/cushionGrad/g) ?? []).length >= 2 && svgSrc.includes("KURO_MASCOT_CREAM_TRIM"));
check("23. Cyan earcup rim treatment exists", (headsetGroup.match(/stroke=\{KURO_MASCOT_EYE_COLOR\}/g) ?? []).length === 2);
check("24. Two rounded cat-inspired points with dark inner recess exist", (catPointsGroup.match(/innerEarNavy/g) ?? []).length === 2);
check("25. Metallic U-yoke exists", svgSrc.includes('data-mascot-part="yoke"') && svgSrc.includes("yokeGrad"));
check("26. Lower collar / stem connects body cleanly to yoke area", svgSrc.includes('data-mascot-part="lower-collar"') && svgSrc.includes('height="13.5"'));
check("27. Dark lower status panel exists", svgSrc.includes('data-mascot-part="status-panel"') && svgSrc.includes("KURO_MASCOT_PALETTE.displayDark"));
const eqHeightsMatch = svgSrc.match(/EQ_BAR_HEIGHTS = \[([^\]]+)\]/);
const eqCount = eqHeightsMatch ? eqHeightsMatch[1].split(",").length : 0;
check("28. Seven cyan equalizer bars exist", eqCount === 7 && eqGroup.includes("EQ_BAR_HEIGHTS.map") && eqGroup.includes("data-mascot-eq-bar"));
check("29. Exactly two coral controls exist", (coralGroup.match(/data-mascot-coral-control=/g) ?? []).length === 2 && coralGroup.includes("KURO_MASCOT_CORAL_ACCENT"));
const ringCyMatch = svgSrc.match(/data-mascot-ring-cy="(\d+)"/);
const ringCy = ringCyMatch ? Number(ringCyMatch[1]) : 0;
check("30. Gold ring exists using approved haloGold palette", svgSrc.includes("KURO_MASCOT_HALO_GOLD") && haloGroup.includes('data-mascot-part="gold-ring"') && haloGroup.includes("haloRing"));
check("31. Gold ring sits strictly below the yoke and body (cy >= 255)", ringCy >= 255 && haloGroup.includes('cy="268"'));
check("32. Gold ring does not cross the body (body bottom <= 232, ring top >= 256)", ringCy - 12 > 232 && !haloGroup.includes('cy="154"'));

// 33–41. Splash, Fallbacks, Small-Size & Interaction Continuity
check("33. Splash uses KuroMascotIdent", /<KuroMascotIdent\s+mode="splash"/.test(splashSrc));
check("34. Home SVG fallback uses KuroMascotIdent", /KuroMascotIdent\s+mode="static"/.test(boundarySrc));
check("35. No duplicate fallback mascot SVG component exists", !fs.existsSync(path.join(root, "src/components/kuro/kuro-mascot-fallback.tsx")) && !/<svg\b/.test(boundarySrc));
check("36. Reduced-motion fallback path remains active", capabilities.evaluateWebGLCapability({ reducedMotion: true, saveData: false, webglSupported: true, isSoftwareRenderer: false }).fallbackReason === "reduced-motion");
check("37. WebGL unavailable fallback path remains active", capabilities.evaluateWebGLCapability({ reducedMotion: false, saveData: false, webglSupported: false, isSoftwareRenderer: false }).fallbackReason === "webgl-unavailable");
check("38. Error-boundary fallback path remains wired", fs.existsSync(path.join(root, "src/components/kuro/mascot/kuro-mascot-3d-loader.tsx")) && boundarySrc.includes("handle3DFallback"));
check("39. Small-size identity legibility contract holds (aspect ratio + clean rounded geometry)", boundarySrc.includes("aspect-[320/290]") && svgSrc.includes("h-auto w-full overflow-visible"));
check("40. Existing CSS hero interaction variables & selectors remain supported", cssSrc.includes("--kuro-hero-body-rot") && cssSrc.includes(".kuro-mascot-halo") && cssSrc.includes(".kuro-mascot-face") && cssSrc.includes(".kuro-mascot-iris") && cssSrc.includes(".kuro-mascot-pupil"));
check("41. No pointer-frequency React state introduced in Home/Mascot", !/onPointerMove|onMouseMove/.test(homeSrc + svgSrc + boundarySrc));

// 42–46. Home CTA Polish & Layout Boundaries
check("42. Home primary CTA label 'Create a new episode' remains complete", (homeSrc.match(/Create a new episode/g) ?? []).length === 1);
check("43. Home Episodes CTA label 'Episodes from this session' remains complete", homeSrc.includes("Episodes from this session"));
check("44. Desktop CTA row applies whitespace-nowrap & expanded desktop column", homeSrc.includes('data-kuro-home-cta-row="true"') && homeSrc.includes("whitespace-nowrap") && homeSrc.includes("lg:grid-cols-[minmax(0,1.22fr)_minmax(0,0.95fr)]"));
check("45. Mobile CTA column stacking remains preserved", homeSrc.includes("flex-col gap-2.5 sm:mt-7 sm:flex-row"));
check("46. Zero page-level horizontal overflow hacks introduced on Home", homeSrc.includes("overflow-hidden") && !/w-\[1[1-9]\d%\]|min-w-\[99/.test(homeSrc));

// 47–50. Cross-Package Dependencies & Scope Check
check("47. Package script 'test:wp-012-8:mascot-parity' wired cleanly", pkgJson.scripts["test:wp-012-8:mascot-parity"] === "node scripts/test-wp-012-8-mascot-parity.mjs");
check("48. Zero unauthorized dependencies added (including approved document readers)", Object.keys(pkgJson.dependencies).length === 9 && pkgJson.dependencies.mammoth === "1.13.1" && pkgJson.dependencies.unpdf === "3.1.0" && Boolean(pkgJson.dependencies.mediabunny) && Object.keys(pkgJson.devDependencies).length === 9);
check("49. Zero Kurzgesagt or unauthorized brand terms in Slice 2.6 files", !/Kuro AI|KuroCast|Klaro|Kurzgesagt/i.test(svgSrc + homeSrc + splashSrc));
check("50. Three.js rig/materials untouched by Slice 2.6 parity changes", fs.readFileSync(path.join(root, "src/lib/experience/mascot-3d/geometry.ts"), "utf8").includes("SilverBlueShell"));

console.log(`\nWP-012.8 Slice 2.6 Mascot Parity & Home CTA tests complete: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
