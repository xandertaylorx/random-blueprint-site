import './style.css'
import { cameraMotion, arrange, mechanisms, ease, reduced } from './motion.js'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  createIcons,
  Plus,
  Minus,
  Scan,
  Tags,
  Maximize,
  Box,
  Layers,
  Boxes,
  Play,
  Pause,
  LayoutGrid,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  X,
  Upload,
  CircleHelp,
} from 'lucide'
import { build, models } from './models'
const icons = () =>
  createIcons({
    icons: {
      Plus,
      Minus,
      Scan,
      Tags,
      Maximize,
      Box,
      Layers,
      Boxes,
      Play,
      Pause,
      LayoutGrid,
      ArrowUpRight,
      ChevronLeft,
      ChevronRight,
      X,
      Upload,
      CircleHelp,
    },
  })
const $ = (s) => document.querySelector(s),
  main = $('main'),
  cards = $('#cards'),
  aside = $('aside'),
  dialog = $('dialog'),
  V = T.Vector3
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true }),
  canvas = renderer.domElement,
  scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 1000)
$('#canvas').append(canvas)
const orbit = new OrbitControls(cam, canvas)
const camera = cameraMotion(cam, orbit)
const sweep = document.createElement('div')
sweep.className = 'sweep'
$('#canvas').append(sweep)
orbit.enablePan = true
orbit.minZoom = 0.42
orbit.maxZoom = 8
// Studio reflections for the Detailed finish. The blueprint ink shader and
// outlines ignore both the environment and tone mapping.
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
  0.04,
).texture
scene.environmentIntensity = 0.75
scene.add(new T.HemisphereLight(0xffffff, 0x9cc2ff, 0.9))
for (let [x, y, z] of [
  [4, 6, 3],
  [-4, 2, -5],
]) {
  let light = new T.DirectionalLight(0xffffff, 1.6)
  light.position.set(x, y, z)
  scene.add(light)
}
let index = 0,
  obj,
  detail = false,
  running = false,
  expanded = false,
  labels = true,
  focus,
  amount = 0,
  width,
  height,
  targetPhase = 0,
  phase = 0,
  speed = 0,
  elapsed = 0,
  wipe = 0,
  annotations = [],
  cache = new Map()
const ink = new T.ShaderMaterial({
  vertexShader: `varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 n;void main(){
vec3 v=normalize(n);
float d=dot(v,normalize(vec3(-.45,.86,.38)));
float hatch=1.-smoothstep(.0,1.4,abs(mod(gl_FragCoord.x-gl_FragCoord.y,7.)-3.5));
float l=.16+.15*d+.095*hatch*(1.-d)+.45*pow(1.-abs(v.z),4.);
gl_FragColor=vec4(mix(vec3(.003,.17,.48),vec3(.32,.69,1.),l),1.);
}`,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
  side: T.DoubleSide,
})
const line = new T.LineBasicMaterial({
  toneMapped: false,
  color: 0xe4f6ff,
  transparent: true,
  opacity: 0.92,
})
function prepare(id) {
  if (cache.has(id)) return cache.get(id)
  let model = models[id][1],
    o = typeof model === 'function' ? build(model) : model
  // Board-like models are authored Z-up; lay them flat so they stack vertically.
  if (options(id).flat) o.rotation.x = -Math.PI / 2
  for (let group of o.children) {
    group.userData.base = group.position.clone()
    for (let m of [...group.children]) {
      m.original = m.material
      m.material = ink
      let edges = new T.LineSegments(new T.EdgesGeometry(m.geometry, 13), line)
      m.add(edges)
    }
  }
  cache.set(id, o)
  return o
}
const options = (id) => models[id]?.[3] ?? {}
const direction = (id) =>
  id === 0 ? new V(1.18, 0.71, 1) : new V(...(options(id).view ?? [0.52, 0.36, 1]))
function bounds(o) {
  return new T.Box3().setFromObject(o, true)
}
function frame(o, id, ratio, thumb = false) {
  let center = bounds(o).getCenter(new V())
  cam.position.copy(direction(id).normalize().multiplyScalar(30).add(center))
  cam.lookAt(center)
  cam.updateMatrixWorld()
  let box = new T.Box3(),
    v = new V()
  o.traverseVisible((m) => {
    if (!m.isMesh) return
    const pos = m.geometry.attributes.position,
      mat = new T.Matrix4().multiplyMatrices(
        cam.matrixWorldInverse,
        m.matrixWorld,
      )
    for (let i = 0; i < pos.count; i++)
      box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(mat))
  })
  let size = box.getSize(new V()),
    mid = box.getCenter(new V()).applyMatrix4(cam.matrixWorld)
  if (!thumb) {
    orbit.target.copy(mid)
    cam.position.copy(direction(id).normalize().multiplyScalar(30).add(mid))
  }
  let h = Math.max(
    size.y / (thumb ? 0.89 : width < 600 ? 0.57 : 0.76),
    size.x / ratio / (thumb ? 0.91 : width < 760 ? 0.75 : 0.54),
  )
  if (!thumb && focus) {
    // Reserve space for the part description without moving the projection centre.
    const mobile = width <= 760
    const dx = mobile ? 0 : Math.max(0, (340 - width * 0.21) / width)
    const dy = mobile ? 0.105 : 0
    if (mobile) h = Math.max(h, size.y / 0.4)
    const offset = new V(dx * h * ratio, dy * h, 0).applyQuaternion(
      cam.quaternion,
    )
    orbit.target.add(offset)
    cam.position.add(offset)
  }
  if (!thumb && !focus) h *= 1 + spread() * amount
  cam.left = (-ratio * h) / 2
  cam.right = -cam.left
  cam.top = h * (thumb ? 0.5 : width < 491 ? 0.42 : 0.45)
  cam.bottom = cam.top - h
  cam.zoom = 1
  cam.updateProjectionMatrix()
  if (thumb) {
    cam.position.copy(direction(id).normalize().multiplyScalar(30).add(mid))
    cam.lookAt(mid)
  } else {
    if (!focus) turnForSeparation(amount)
    orbit.update()
  }
}
function thumb(id) {
  if (obj) {
    highlight(null)
    scene.remove(obj)
  }
  let o = prepare(id)
  scene.add(o)
  renderer.setPixelRatio(1)
  renderer.setSize(300, 180, false)
  frame(o, id, 300 / 180, true)
  renderer.render(scene, cam)
  let url = canvas.toDataURL()
  scene.remove(o)
  return url
}
function addCard(i) {
  let el = document.createElement('button')
  el.className = 'card'
  let img = new Image()
  img.src = thumb(i)
  img.alt = ''
  el.append(img, document.createElement('span'))
  el.lastChild.textContent = models[i][0]
  el.onclick = () => select(i)
  cards.append(el)
  $('#count').textContent = models.length
}
function fit() {
  width = main.clientWidth
  height = main.clientHeight
  camera.cancel()
  const density = Math.min(devicePixelRatio * 1.5, 2)
  if (renderer.getPixelRatio() !== density) renderer.setPixelRatio(density)
  if (
    canvas.clientWidth !== width ||
    canvas.clientHeight !== height ||
    renderer.getSize(new T.Vector2()).x !== width
  )
    renderer.setSize(width, height)
  if (!focus) arrange(obj, 0)
  frame(focus || obj, index, width / height)
  arrange(obj, phase)
  mechanisms(obj, elapsed)
  previous = ''
}
function mode(value) {
  detail = value
  $('#blue').classList.toggle('active', !value)
  $('#solid').classList.toggle('active', value)
  if (reduced.matches) wipe = +value
}
// Shaded hover highlight: a mint-tinted twin of each finish, made on demand.
const lit = new Map()
function hot(mat) {
  if (!mat.emissive) return mat
  if (!lit.has(mat)) {
    const twin = mat.clone()
    twin.emissive.set(0x66ffdc)
    twin.emissiveIntensity = 0.4
    lit.set(mat, twin)
  }
  return lit.get(mat)
}
function material(value) {
  obj.traverse((m) => {
    if (m.isMesh)
      m.material = value
        ? m.parent === hovered
          ? hot(m.original)
          : m.original
        : ink
    if (m.isLineSegments) m.visible = !value
  })
}
// Two complementary viewports reveal the same live geometry under each finish.
function renderModel() {
  const split = Math.round(height * (0.55 * wipe + 0.45 * ease(wipe)))
  if (split > 0 && split < height) {
    renderer.setScissorTest(true)
    renderer.setScissor(0, 0, width, height - split)
    material(false)
    renderer.render(scene, cam)
    renderer.setScissor(0, height - split, width, split)
    material(true)
    renderer.render(scene, cam)
    renderer.setScissorTest(false)
    sweep.style.top = split + 'px'
    sweep.style.opacity = Math.sin((Math.PI * split) / height)
  } else {
    sweep.style.opacity = 0
    material(split === height)
    renderer.render(scene, cam)
  }
}
function play(value) {
  running = value
  $('#play').classList.toggle('running', running)
  $('#play').setAttribute('aria-pressed', running)
  $('#play').innerHTML =
    '<i data-lucide="' +
    (value ? 'pause' : 'play') +
    '"></i><span>' +
    (value ? 'Pause' : models[index][2] || 'Rotate') +
    '</span>'
  icons()
}
function select(i) {
  previous = ''
  if (obj) {
    highlight(null)
    scene.remove(obj)
  }
  index = i
  obj = prepare(i)
  scene.add(obj)
  expanded = false
  dragging = seek = false
  targetPhase = phase = wipe = speed = elapsed = amount = 0
  obj.children.forEach((g) => {
    g.position.copy(g.userData.base)
    g.rotation.z = 0
  })
  $('h1').textContent = models[i][0]
  $('#fig').textContent = 'FIG. ' + String(i + 1).padStart(2, '0')
  ;[...cards.children].forEach((c, j) =>
    c.classList.toggle('selected', j === i),
  )
  cards.children[i].scrollIntoView({ block: 'nearest', inline: 'nearest' })
  $('#parts span').textContent =
    obj.children.length + (obj.children.length === 1 ? ' part' : ' parts')
  $('#scrub').hidden = true
  $('#explode').title =
    typeof models[index][1] === 'function'
      ? 'Separate parts'
      : 'Estimated mesh separation'
  $('#explode').disabled = obj.children.length < 2
  $('#explode').classList.remove('active')
  $('#explode').setAttribute('aria-pressed', 'false')
  play(false)
  mode(false)
  reset(false)
  camera.intro()
  if (!reduced.matches) {
    $('.heading').animate(
      [
        { opacity: 0, translate: '0 12px' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 450, easing: 'ease-out' },
    )
    canvas.animate([{ opacity: 0.12 }, { opacity: 1 }], { duration: 340 })
  }
  makeTags()
}
function reset(animate = true) {
  const start = camera.pose()
  focus = null
  aside.hidden = true
  obj.children.forEach((g) => (g.visible = true))
  fit()
  if (animate) camera.move(start)
}
function inspect(g) {
  if (focus === g) return
  const start = camera.pose()
  arrange(obj, phase)
  mechanisms(obj, elapsed)
  focus = g
  obj.children.forEach((p) => (p.visible = p === g))
  aside.hidden = false
  aside.innerHTML =
    '<button aria-label="Close"><i data-lucide="x"></i></button><h2></h2><p></p><button class="active">Back to assembly</button>'
  aside.querySelector('h2').textContent = g.name
  aside.querySelector('p').textContent = g.userData.desc
  aside.querySelectorAll('button').forEach((b) => (b.onclick = reset))
  icons()
  fit()
  camera.move(start)
}
const motorTags = [
  [15, [0.33, 1.82, -0.12], 1, -0.36],
  [0, [1.2, 0.36, -0.51], 1, 0.01],
  [1, [-0.64, 0.77, 1.58], -1, -0.12],
  [2, [0.16, 0.12, 2.84], -1, 0.32],
  [4, [1.18, -1.23, 0.64], 1, 0.34],
]
function makeTags() {
  $('#labels').replaceChildren()
  $('#leads').replaceChildren()
  let data =
    index === 0
      ? expanded
        ? [
            motorTags[0],
            motorTags[1],
            [1, [-0.64, 0.77, 1.58], -1, 0.31],
            [9, [0.38, 0.15, 1.55], -1, 0.45],
            motorTags[4],
            [7, [0.59, 0.46, 0.08], -1, 0.036],
            [6, [0.36, 0.13, -1.86], 1, -0.17],
          ]
        : motorTags
      : index === 1
        ? expanded
          ? [
              [4, null, 1, 0.28],
              [5, null, 1, -0.25],
              [3, null, -1, 0.26],
              [2, null, -1, -0.2],
            ]
          : [
              [0, [0.99, 0.4, 0], 1, 0.28],
              [1, [0.56, 1.5, 0.16], 1, -0.25],
              [2, [-0.55, 1.53, 0.25], -1, -0.22],
            ]
        : obj.children
            .slice(0, 4)
            .map((g, i) => [i, null, i % 2 ? 1 : -1, i < 2 ? -0.2 : 0.27])
  obj.updateMatrixWorld(true)
  annotations = data.map(([i, p, side, level], j) => {
    let group = obj.children[i],
      point = p
        ? new V(...p)
        : group.worldToLocal(bounds(group).getCenter(new V()))
    let btn = document.createElement('button')
    btn.className = 'tag'
    btn.innerHTML = '<b>' + String(j + 1).padStart(2, '0') + '</b><span></span>'
    btn.lastChild.textContent = group.name.slice(0, 22)
    btn.title = group.name
    btn.onclick = () => inspect(group)
    $('#labels').append(btn)
    let path = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    path.innerHTML =
      '<path fill="none" stroke="#dcf1ff" stroke-width="1.1"/><circle r="4" fill="#fff" stroke="#1261bb" stroke-width="1.3"/>'
    $('#leads').append(path)
    path.firstChild.setAttribute('pathLength', '1')
    path.style.setProperty('--delay', 130 + j * 54 + 'ms')
    btn.style.setProperty('--delay', 390 + j * 54 + 'ms')
    return { btn, path, point, group, side, level }
  })
}
function drawTags() {
  let hide = !!focus || !labels || cam.zoom > 1.45
  $('#labels').style.display = $('#leads').style.display = hide
    ? 'none'
    : 'block'
  if (hide) return
  for (let { btn, path, point, group, side, level } of annotations) {
    let pt = point.clone().applyMatrix4(group.matrixWorld).project(cam),
      x = ((pt.x + 1) * width) / 2,
      y = ((1 - pt.y) * height) / 2
    let narrow = width < 761
    let targetY =
      height * ((width < 491 ? 0.42 : 0.45) + level * (narrow ? 0.62 : 0.89))
    if (!narrow && expanded && index === 1 && side === -1 && level < 0)
      targetY = Math.max(168, targetY)
    let dist = Math.min(width * (narrow ? 0.39 : 0.29), height * 0.58)
    if (!narrow && index === 0) dist += amount * width * 0.04
    let targetX = width / 2 + side * dist

    if (!narrow)
      targetX =
        side === 1
          ? Math.min(targetX, width * 0.965 - 66 - btn.offsetWidth)
          : Math.max(targetX, width * 0.035 + btn.offsetWidth)
    btn.style.top = targetY + 'px'
    btn.style.left = targetX - (side < 0 ? btn.offsetWidth : 0) + 'px'
    let elbow =
      x + side * Math.min(Math.abs(targetY - y), Math.abs(targetX - x) * 0.69)
    path.firstChild.setAttribute(
      'd',
      `M${x} ${y}L${elbow} ${targetY}H${targetX}`,
    )
    path.lastChild.setAttribute('cx', x)
    path.lastChild.setAttribute('cy', y)
  }
}
// Show the gaps between layers while keeping the user's orbit adjustments.
function turnForSeparation(delta) {
  const turn =
    options(index).turn ??
    [0.32, 0.76, 0.33, 0.54, 0.66, 0.61, 0.39, 0.32, 0.24, 0.52][index] ??
    0
  if (turn) orbit.rotateLeft(-turn * delta)
}
function spread() {
  if (index === 0)
    return width < 760
      ? 2.25
      : Math.max(0.73, Math.min(2.2, (4.2 * height) / width - 0.72))
  if (index === 1) return width < 760 ? 0.96 : 0.34
  return options(index).spread ?? 0.53
}
let last = 0,
  previous = ''
function axis() {
  const ends = [new V(0, 1, 0), new V(0, 0, 1), new V(1, 0, 0)].map((v) =>
    v.applyQuaternion(cam.quaternion.clone().invert()),
  )
  let path = ''
  ends.forEach(({ x, y }, i) => {
    path += 'M38 41L' + (38 + 29 * x) + ' ' + (41 - 29 * y)
    const label = $('#axis svg').querySelectorAll('text')[i]
    label.setAttribute('x', 35 + 39 * x)
    label.setAttribute('y', 45 - 39 * y)
  })
  $('#axis path').setAttribute('d', path)
  $('#axis circle').setAttribute('cy', 41)
}
document.fonts.ready.then(() => (previous = ''))
function signature() {
  return [
    index,
    detail,
    labels,
    focus?.id,
    width,
    height,
    amount,
    phase,
    wipe,
    elapsed,
    cam.top,
    cam.zoom,
    ...cam.matrixWorld.elements,
  ].join(',')
}
function tick(time) {
  let dt = Math.min(0.085, (time - last) / 1000)
  last = time
  camera.update(dt)
  const old = amount,
    oldTime = elapsed
  const approach = (current, target, duration) =>
    reduced.matches
      ? target
      : current +
        Math.sign(target - current) *
          Math.min(Math.abs(target - current), dt / duration)
  if (!focus)
    phase = seek
      ? targetPhase
      : approach(phase, targetPhase, index === 0 ? 2.35 : 1.55)
  seek = false
  amount = index === 0 ? ease(phase / 0.68) : ease(phase)
  if (index === 0) amount = 0.85 * amount + 0.15 * phase
  if (old !== amount || !previous) {
    if (!dragging) $('#scrub input').value = Math.round(phase * 100)
    $('#scrub output').value = Math.round(phase * 100) + '%'
  }
  wipe = approach(wipe, +detail, 0.72)
  speed = approach(speed, +running, running ? 0.68 : 0.34)
  elapsed += dt * ease(speed)
  if (old !== amount && !focus) turnForSeparation(amount - old)
  if (old !== amount && !focus)
    cam.zoom *= (1 + spread() * old) / (1 + spread() * amount)
  if (old !== amount || oldTime !== elapsed) {
    arrange(obj, phase)
    mechanisms(obj, elapsed)
  }
  orbit.autoRotate = speed > 0 && !models[index][2]
  orbit.autoRotateSpeed = 2.6 * ease(speed)
  orbit.update(dt)
  cam.updateProjectionMatrix()
  const current = signature()
  if (running || current !== previous) {
    renderModel()
    drawTags()
    axis()
    previous = current
  }
  requestAnimationFrame(tick)
}
$('#play').onclick = () => play(!running)
// Keyboard shortcuts. Ignored while typing or while a dialog is open.
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || dialog.open) return
  if (e.target.closest?.('input, textarea')) return
  const go = (i) => select((i + models.length) % models.length)
  const keys = {
    e: () => !$('#explode').disabled && $('#explode').click(),
    d: () => mode(!detail),
    l: () => $('#tags').click(),
    r: () => $('#home').click(),
    f: () => $('#full').click(),
    ' ': () => play(!running),
    ArrowRight: () => go(index + 1),
    ArrowLeft: () => go(index - 1),
    Escape: () => focus && reset(),
    '?': () => $('#help').click(),
  }
  const action = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]
  if (!action) return
  if (e.key === ' ' && e.target.closest?.('button')) return
  e.preventDefault()
  action()
})
$('#blue').onclick = () => mode(false)
$('#solid').onclick = () => mode(true)
let dragging = false,
  seek = false
function setSeparation(value) {
  if (focus) reset()
  targetPhase = value
  const active = value > 0
  if (expanded === active) return
  expanded = active
  $('#scrub').hidden = !expanded
  makeTags()
  $('#explode').classList.toggle('active', expanded)
  $('#explode').setAttribute('aria-pressed', expanded)
}
$('#explode').onclick = () => setSeparation(expanded ? 0 : 1)
$('#scrub input').oninput = (e) => {
  dragging = seek = true
  targetPhase = Number(e.target.value) / 100
}
$('#scrub input').onchange = () => {
  dragging = false
}
$('#parts').onclick = () => {
  modal('<h2></h2><div class="parts-list"></div><p></p>')
  $('article h2').textContent = models[index][0]
  for (const group of obj.children) {
    const item = document.createElement('button')
    item.textContent = group.name
    item.onclick = () => {
      dialog.close()
      inspect(group)
    }
    $('.parts-list').append(item)
  }
  const sources = [
    [
      'WEG W22 spare parts, p. 80',
      'https://static.weg.net/medias/downloadcenter/h1a/h70/WEG-w22-three-phase-induction-motor-technical-african-market-50024206-brochure-english-web.pdf#page=80',
    ],
    ['Apple repair manual', 'https://support.apple.com/en-mo/104872'],
  ]
  $('article p').textContent =
    typeof models[index][1] === 'function'
      ? 'Illustrative assembly. Dimensions and separation distances are approximate. '
      : 'Imported mesh groups. Separation is estimated from geometry.'
  if (sources[index]) {
    const link = document.createElement('a')
    link.textContent = sources[index][0]
    link.href = sources[index][1]
    link.target = '_blank'
    link.rel = 'noopener'
    $('article p').append('Layout reference — ', link)
  }
}
$('#tags').onclick = () => $('#tags').classList.toggle('on', (labels = !labels))
$('#home').onclick = () => {
  play(false)
  speed = 0
  reset()
}
$('#plus').onclick = () => camera.magnify(1.25)
$('#minus').onclick = () => camera.magnify(0.8)
$('#full').onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
let down
const ray = new T.Raycaster()
function pick(e) {
  let r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    {
      x: ((e.clientX - r.left) / width) * 2 - 1,
      y: 1 - ((e.clientY - r.top) / height) * 2,
    },
    cam,
  )
  let hit = ray
    .intersectObject(obj)
    .find((h) => h.object.isMesh && h.object.parent.visible)
  return hit && hit.object.parent
}
// Hover: name tooltip that follows the cursor + mint outline on the part.
const tip = document.createElement('div')
tip.id = 'tip'
tip.setAttribute('role', 'tooltip')
main.append(tip)
const glow = new T.LineBasicMaterial({ color: 0x66ffdc, toneMapped: false })
let hovered = null
function highlight(g) {
  if (hovered === g) return
  for (let [group, mat] of [
    [hovered, line],
    [g, glow],
  ])
    group?.traverse((m) => m.isLineSegments && (m.material = mat))
  hovered = g
  previous = ''
}
function hover(e) {
  if (e.buttons || !obj) return
  let g = pick(e)
  highlight(g)
  canvas.style.cursor = g ? 'pointer' : ''
  tip.classList.toggle('show', !!g)
  if (!g) return
  tip.textContent = g.name
  let m = main.getBoundingClientRect(),
    x = e.clientX - m.left,
    y = e.clientY - m.top,
    flip = x + tip.offsetWidth + 24 > m.width
  tip.style.transform = `translate(${flip ? x - tip.offsetWidth - 14 : x + 14}px, ${y + 16}px)`
}
canvas.onpointermove = hover
canvas.onpointerleave = () => {
  highlight(null)
  tip.classList.remove('show')
}
canvas.onpointerdown = (e) => {
  down = [e.clientX, e.clientY]
  tip.classList.remove('show')
}
canvas.onclick = (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return
  let g = pick(e)
  if (g) inspect(g)
  else if (focus) reset()
}
function arrows() {
  $('#prev').disabled = cards.scrollLeft < 2
  $('#next').disabled =
    cards.scrollLeft + cards.clientWidth >= cards.scrollWidth - 2
}
cards.onscroll = arrows
for (let s of [-1, 1])
  $(s < 0 ? '#prev' : '#next').onclick = () =>
    cards.scrollBy({
      left: s * cards.clientWidth * 0.88,
      behavior: reduced.matches ? 'instant' : 'smooth',
    })
function modal(html) {
  $('article').innerHTML = html
  dialog.showModal()
  icons()
}
$('#close').onclick = () => dialog.close()
$('#all').onclick = () => {
  modal('<h2>Model library</h2><div class="catalog"></div>')
  ;[...cards.children].forEach((card, i) => {
    let c = card.cloneNode(true)
    c.onclick = () => {
      dialog.close()
      select(i)
    }
    $('.catalog').append(c)
  })
}
$('#help').onclick = () =>
  modal(
    '<h2>Explore a model</h2><p>Drag to orbit. Right-drag to pan. Scroll or pinch to zoom. The square frame resets your view.</p><p>Select a part or its numbered label to inspect it. Use Explode to separate components. Drag the slider to study intermediate positions. The parts list includes hidden components. Detailed shows shaded, physically based surfaces.</p><p class="keys"><kbd>E</kbd> explode <kbd>D</kbd> detailed <kbd>Space</kbd> run <kbd>←</kbd><kbd>→</kbd> switch model <kbd>R</kbd> reset <kbd>L</kbd> labels <kbd>F</kbd> fullscreen</p><p>Use the mint button to animate moving parts or rotate the model. These are illustrative models with simplified motion.</p>',
  )
$('#upload').onclick = () => {
  modal(
    '<h2>Upload model</h2><button id="drop"><i data-lucide="upload"></i>Drop a 3D file or click to browse<small>GLB · OBJ · STL</small></button><p>Files stay on this device for this session. Use a self-contained model with separate meshes to inspect and explode individual parts. Uploads support turntable rotation.</p><p id="status"></p>',
  )
  $('#drop').onclick = () => $('input[type=file]').click()
  $('#drop').ondragover = (e) => e.preventDefault()
  $('#drop').ondrop = (e) => {
    e.preventDefault()
    load(e.dataTransfer.files[0])
  }
}
$('input[type=file]').onchange = (e) => {
  load(e.target.files[0])
  e.target.value = ''
}
async function load(file) {
  if (!file) return
  let status = $('#status')
  status.textContent = 'Preparing blueprint…'
  try {
    let raw,
      ext = file.name.split('.').pop().toLowerCase()
    if (ext === 'glb') {
      let manager = new T.LoadingManager()
      manager.setURLModifier((url) => {
        if (!/^(blob:|data:)/.test(url)) throw Error()
        return url
      })
      raw = (
        await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), '')
      ).scene
    } else if (ext === 'obj') raw = new OBJLoader().parse(await file.text())
    else if (ext === 'stl')
      raw = new T.Mesh(
        new STLLoader().parse(await file.arrayBuffer()),
        new T.MeshStandardMaterial(),
      )
    else throw Error()
    raw.updateMatrixWorld(true)
    let o = new T.Group(),
      box = bounds(raw),
      size = box.getSize(new V()).length(),
      center = box.getCenter(new V())
    if (!Number.isFinite(size) || !size) throw Error()
    raw.traverse((m) => {
      if (!m.isMesh) return
      let geo = m.geometry
        .clone()
        .applyMatrix4(m.matrixWorld)
        .translate(...center.clone().negate().toArray())
        .scale(4 / size, 4 / size, 4 / size)
      if (!geo.attributes.normal) geo.computeVertexNormals()
      geo.computeBoundingBox()
      let group = new T.Group(),
        offset = geo.boundingBox.getCenter(new V())
      if (offset.length() < 0.05)
        offset.set(0, 0, o.children.length % 2 ? 1 : -1)
      group.name = m.name || 'Part ' + (o.children.length + 1)
      group.userData = {
        offset: offset.normalize().toArray(),
        desc:
          geo.attributes.position.count.toLocaleString() +
          ' vertices · Imported mesh',
      }
      group.add(new T.Mesh(geo, m.material))
      o.add(group)
    })
    if (!o.children.length) throw Error()
    models.push([file.name.replace(/\.[^.]+$/, ''), o])
    addCard(models.length - 1)
    select(models.length - 1)
    dialog.close()
  } catch {
    status.textContent =
      'Could not read this model. Try a self-contained GLB, OBJ or STL with mesh geometry.'
  }
}
models.forEach((_, i) => addCard(i))
select(0)
new ResizeObserver(() => {
  if (width !== main.clientWidth || height !== main.clientHeight) fit()
  arrows()
}).observe(main)
requestAnimationFrame(tick)
