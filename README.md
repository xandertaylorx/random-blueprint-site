<div align="center">

# Blueprint: 3D Model Explorer

**An interactive, blueprint-style 3D explorer for everyday machines.**

<a href="https://xandertaylorx.github.io/random-blueprint-site/"><img alt="Open the live demo" src="https://img.shields.io/badge/%E2%96%B6%20Live%20demo-open%20the%20site-66ffdc?style=for-the-badge&labelColor=0846aa"></a>

<a href="https://github.com/xandertaylorx/random-blueprint-site/actions/workflows/pages.yml"><img alt="Deploy status" src="https://github.com/xandertaylorx/random-blueprint-site/actions/workflows/pages.yml/badge.svg"></a>
<img alt="Three.js" src="https://img.shields.io/badge/Three.js-0846aa?logo=threedotjs&logoColor=white">
<img alt="Vite" src="https://img.shields.io/badge/Vite-0846aa?logo=vite&logoColor=white">

<a href="https://xandertaylorx.github.io/random-blueprint-site/"><img src="screenshots/overview.png" alt="Electric motor in blueprint mode" width="900"></a>

**[xandertaylorx.github.io/random-blueprint-site](https://xandertaylorx.github.io/random-blueprint-site/)**

</div>

---

You can orbit an electric motor, explode a drone into its parts, run a hard drive's spindle, or drop in your own model. Hover any part to see its name, and click it to inspect it on its own.

Built with [Three.js](https://threejs.org/) and [Vite](https://vite.dev/). No framework.

## Features

- **Hover to identify.** Point at any part to see its name in a tooltip that follows the cursor, with the part's outline lit up in mint.
- **Click to inspect.** Clicking a part, or its numbered label, isolates it and shows a short description.
- **Explode view.** Separates the assembly into its components. A slider lets you stop at any point in between.
- **Blueprint / Detailed.** Switch between hatched line-art and shaded surfaces, with an animated wipe between them.
- **Motion.** Run the motor, spin the fan, pulse the speaker cones, zoom the camera lens and more.
- **Model library.** 10 built-in models: Electric Motor, Smartphone, Digital Camera, Cooling Fan, Smartwatch, Processor, Speaker, Circuit Board, Drone and Hard Drive.
- **Upload your own.** Load `.glb`, `.obj` or `.stl` files. Files stay in the browser and are never uploaded anywhere.
- Responsive layout, fullscreen mode, and respects `prefers-reduced-motion`.

## Screenshots

| Hover a part to see its name | Exploded assembly |
| --- | --- |
| ![Hover tooltip](screenshots/hover.png) | ![Exploded view](screenshots/exploded.png) |

| Detailed (shaded) mode | Inspecting a single part |
| --- | --- |
| ![Detailed mode](screenshots/detailed.png) | ![Inspect a part](screenshots/inspect.png) |

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

### Build for production

```bash
npm run build
```

The static site is written to `dist/`.

### Deploy

Every push to `main` builds the site and publishes it to GitHub Pages, using [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

### Tests

```bash
npx playwright install chromium   # first time only
npm test
```

`assembly.test.mjs` checks that every exploded part returns to its original position. `test.mjs` drives the real page in headless Chromium: it covers explode, detailed mode, part inspection, model switching and uploads.

## Controls

| Action | How |
| --- | --- |
| Orbit | Drag |
| Pan | Right-drag |
| Zoom | Scroll / pinch, or the + / − buttons |
| Identify a part | Hover it |
| Inspect a part | Click it, or its numbered label |
| Reset view | Square frame button |
| Toggle labels | Tag button |

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page layout |
| `main.js` | Renderer, camera, interaction (hover, click, explode), UI wiring and file uploads |
| `models.js` | Built-in models, built from Three.js primitives |
| `motion.js` | Camera transitions, explode layout and moving-part animation |
| `style.css` | Blueprint theme |

## Notes

The built-in models are illustrative. Dimensions, separation distances and motion are simplified.
