# WP-012.7 — Gate 0 Mascot Benchmark & Performance Verification

> **Package:** `WP-012.7` — Procedural Kuro Mascot Integration, Home Bugfixes, and Canonical Documentation Sync
> **Decision:** **GO — ALL GATE 0 HARD LIMITS PASSED**

---

## 1. Benchmark Environment & Asset Budget

- **Workstation / GPU (`[Measured]`):** Windows 11 · `AMD Radeon(TM) 610M` (`0x00001506`, Driver `32.0.21030.13004`) via Google Chrome ANGLE Direct3D11 (`vs_5_0 ps_5_0`, hardware-accelerated WebGL2; **zero** SwiftShader software rendering).
- **Dependencies Added (`[Verified]`):** `three` (`^0.187.0` runtime) + `@types/three` (`^0.187.0` dev) only — zero `@react-three/fiber`, `drei`, `motion`, `lucide-react`, or external `.glb`/`.gltf`/HDRI/image assets.
- **Lazy Client Bundle (`[Measured]` from `.next/static/chunks/`):**
  - `0ml-qub1jiaza.js` (`603,337` B raw · `151,037` B / `147.50 KB` gzipped)
  - `2yoyr6gr9zwtq.js` (`6,865` B raw · `2,497` B / `2.44 KB` gzipped)
  - **Combined Three.js mascot chunk:** **`610,202` B raw · `153,534` B (`149.94 KB`) gzipped** (limit `<= 200 KB` gzipped).

---

## 2. Gate 0 Hard Limits vs. Measured Results

| Metric | Target | Hard Limit | Measured (`gate0-bench`) | Status |
| --- | --- | --- | --- | --- |
| Geometry triangles | `<= 12,000` | `15,000` | **`9,660`** | **PASS** |
| Draw calls | `<= 32` | `36` | **`32`** | **PASS** |
| Materials | `<= 16` | `20` | **`16`** | **PASS** |
| External textures / models | `0` | `0` | **`0`** (`5` in-memory `<canvas>` textures) | **PASS** |
| Desktop GPU FPS (active) | `>= 50 FPS` | `50 FPS` | **`79 FPS`** | **PASS** |
| Desktop steady-state long tasks (`> 50 ms`) | `0` | `0` | **`0`** | **PASS** |
| Mobile `390×844` + `4×` CPU Throttle `[Measured — Desktop GPU + 4× CPU Throttle]` | `>= 30 FPS` | `30 FPS` | **`79 FPS` (`0` long tasks)** | **PASS** |
| Visible idle throttled FPS | `<= 30 FPS` | — | **`15 FPS`** | **PASS** |
| Offscreen scroll frames (`IntersectionObserver`) | `0` | `0` | **`0`** (`offscreenDelta = 0`) | **PASS** |
| DPR ceiling | `<= 1.5` normal / `<= 1.0` low-power | Enforce | **`<= 1.5` / `<= 1.0`** | **PASS** |
| 5× consecutive mount/unmount cycles | `0` leaked contexts | `0` leaks | **`5/5` clean**, `0` console/page errors | **PASS** |

---

## 3. Lifecycle & Grille Quality Verification

- **3+3+3 Outer-Frame Capsule Grille:** Visually verified on front (`gate0-front.png`) and 3/4 deflected (`gate0-turn.png`) renders: `3` centered crown slots above `DigitalDisplayBezel`, `3` mirrored left slots, and `3` mirrored right slots cleanly clear of the digital display, eyes (`#38E8FF` with subtle inner pupil/iris texture + bright `#ECFCFF` catchlight), and smiling waveform mouth.
- **Deterministic Cleanup:** Each unmount disposes tracked `BufferGeometry`, `Material`, procedural `CanvasTexture`, `PMREMGenerator` `WebGLRenderTarget`, `ResizeObserver`, `IntersectionObserver`, `webglcontextlost` listener, `WebGLRenderer`, and detaches `<canvas>` cleanly.

---

## 4. Integrated Home Bundle & Chrome Hardware-GPU QA

- **Final Integrated Three.js Lazy Chunk (`[Measured]` from `next build`):** `3l22qyf9btdm_.js` — **`602,354` B raw · `151,128` B (`147.59 KB`) gzipped** (requested **only** on capable `/` Home visits; **`0` requests** on `#create`, `#episodes`, `prefers-reduced-motion: reduce`, `saveData`, `hardwareConcurrency <= 2`, or WebGL unavailable).
- **Integrated Home Chrome ANGLE D3D11 (`AMD Radeon(TM) 610M`):** `60 FPS` desktop (`0` long tasks), `60 FPS` at `390×844` + `4×` CPU throttle (`[Measured — Desktop GPU + 4× CPU Throttle]`, `0` long tasks), `0` horizontal overflow across `320×640`, `360×800`, `390×844`, `430×932`, `768×1024`, `1280×800`, `1440×900`, and `150%` zoom, `touchAction: "pan-y"` enforced, `5/5` Home ↔ Create cycles leak-free, and live `webglcontextlost` permanently downgraded to `SVG` (`0` console/page errors).

**Go / No-Go Verdict:** Approved and integrated across Home with zero Gate 0 regressions. Real-phone hardware performance check stays flagged for Owner verification on the PR's Vercel Preview before merge.
