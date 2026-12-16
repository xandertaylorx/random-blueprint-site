<div align="center">

# Blueprint: 3D Model Explorer

**An interactive, blueprint-style 3D explorer for everyday machines.**

<a href="https://xandertaylorx.github.io/random-blueprint-site/"><img alt="Open the live demo" src="https://img.shields.io/badge/%E2%96%B6%20Live%20demo-open%20the%20site-66ffdc?style=for-the-badge&labelColor=0846aa"></a>

<a href="https://github.com/xandertaylorx/random-blueprint-site/actions/workflows/pages.yml"><img alt="Deploy status" src="https://github.com/xandertaylorx/random-blueprint-site/actions/workflows/pages.yml/badge.svg"></a>
<img alt="Three.js" src="https://img.shields.io/badge/Three.js-0846aa?logo=threedotjs&logoColor=white">
<img alt="Vite" src="https://img.shields.io/badge/Vite-0846aa?logo=vite&logoColor=white">

<a href="https://xandertaylorx.github.io/random-blueprint-site/"><img src="screenshots/overview.png" alt="Electric motor in blueprint mode" width="900"></a>

<table>
  <tr>
    <td><img src="screenshots/turbofan.png" alt="Exploded turbofan engine" width="290"></td>
    <td><img src="screenshots/gearbox.png" alt="Exploded planetary gearbox" width="290"></td>
    <td><img src="screenshots/switch.png" alt="Exploded mechanical key switch" width="290"></td>
  </tr>
</table>

**[xandertaylorx.github.io/random-blueprint-site](https://xandertaylorx.github.io/random-blueprint-site/)**

</div>

---

You can orbit an electric motor, pull a turbofan engine apart module by module, watch a planetary gearbox mesh, or drop in your own model. Hover any part to see its name, and click it to inspect it on its own.

Built with [Three.js](https://threejs.org/) and [Vite](https://vite.dev/). No framework.

## Features

- **Hover to identify.** Point at any part to see its name in a tooltip that follows the cursor. The part lights up in mint in both views.
- **Click to inspect.** Clicking a part, or its numbered label, isolates it and shows a short description.
- **Explode view.** Parts come apart in a believable disassembly order, covers first and internals last. A slider lets you stop at any point in between.
- **Blueprint / Detailed.** Switch between hatched line-art and physically based materials, with an animated wipe between them. Detailed mode uses studio reflections, brushed steel, chrome, copper, gold contacts, rubber, glass, PCB solder mask and iridescent silicon.
- **Motion.** Spool up the turbofan, run the gearbox at its true 5:1 ratio, press the key switch, zoom the camera lens, spin the hard drive and more.
- **Keyboard shortcuts.** <kbd>E</kbd> explode, <kbd>D</kbd> detailed, <kbd>Space</kbd> run, <kbd>←</kbd> <kbd>→</kbd> switch model, <kbd>R</kbd> reset, <kbd>L</kbd> labels, <kbd>F</kbd> fullscreen, <kbd>?</kbd> help.
- **Upload your own.** Load `.glb`, `.obj` or `.stl` files. Files stay in the browser and are never uploaded anywhere.
- Responsive layout, fullscreen mode, and respects `prefers-reduced-motion`.

## Models

| Model | What comes apart |
| --- | --- |
| Electric Motor | Housing, wound stator, rotor and shaft, both bearings and end shields, fan, fan cover, terminal box |
| Smartphone | Rear glass, camera array, charging coil, battery, logic board, display, speaker, haptics, USB-C |
| Digital Camera | Lens barrel, zoom barrel, four optical groups, bayonet mount, shutter, stabilised sensor, main board, rear cover, tilting LCD, viewfinder, battery |
| Cooling Fan | Frame, impeller, hub, motor |
| Smartwatch | Straps, case, display, logic board, cell |
| Processor | Load plate, heat spreader, indium TIM, flip-chip die with solder bumps, substrate with capacitors and lands, socket contacts, LGA socket |
| Speaker | Cabinet, woofer, tweeter, driver screws |
| Circuit Board | Board, controller, headers, USB port, capacitors |
| Drone | Airframe, top shell, flight controller, battery, gimbal camera, four motors and propellers |
| Hard Drive | Top cover, head stack with voice coil, VCM magnets, clamp, two platters, spindle motor, chassis, controller board |
| **Turbofan Engine** | Inlet cowl, fan, fan case and guide vanes, split cowls, booster, HP compressor, combustor, HP and LP turbines, exhaust, shaft |
| **Planetary Gearbox** | Ring gear housing, sun gear, three planets, carrier, covers, bolts |
| **Mechanical Switch** | Keycap, stem, clear top housing, spring, gold contact leaves, bottom housing, PCB |

## Screenshots

| Hover a part to see its name | Exploded electric motor |
| --- | --- |
| ![Hover tooltip](screenshots/hover.png) | ![Exploded motor](screenshots/motor-exploded.png) |

| Camera, lens to LCD | Processor, lid to socket |
| --- | --- |
| ![Exploded camera](screenshots/camera.png) | ![Exploded processor](screenshots/processor.png) |

| Hard drive, blueprint view | Turbofan in detailed mode |
| --- | --- |
| ![Exploded hard drive](screenshots/hard-drive.png) | ![Detailed turbofan](screenshots/detailed.png) |

| Inspecting a single part |
| --- |
| ![Inspect a part](screenshots/inspect.png) |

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
| Toggle labels | Tag button or <kbd>L</kbd> |
| Explode / Detailed / Run | <kbd>E</kbd> / <kbd>D</kbd> / <kbd>Space</kbd> |
| Previous / next model | <kbd>←</kbd> / <kbd>→</kbd> |

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page layout |
| `main.js` | Renderer, camera, interaction (hover, click, explode), UI wiring and file uploads |
| `models.js` | Built-in models, built from Three.js primitives, plus their material finishes |
| `public/` | Favicon, touch icon and social preview image |
| `motion.js` | Camera transitions, explode layout and moving-part animation |
| `style.css` | Blueprint theme |

## Notes

The built-in models are illustrative. Dimensions, separation distances and motion are simplified.
