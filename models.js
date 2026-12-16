import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const pi = Math.PI,
  steel = 'steel',
  dark = 'dark',
  blue = 'blue',
  copper = 'copper',
  glass = 'glass',
  chrome = 'chrome',
  alu = 'alu',
  gold = 'gold',
  rubber = 'rubber',
  plastic = 'plastic',
  pcb = 'pcb',
  silicon = 'silicon',
  black = 'black',
  brass = 'brass',
  red = 'red',
  clear = 'clear',
  ceramic = 'ceramic',
  titanium = 'titanium'
// Physically based finishes for the Detailed view. Blueprint mode swaps these
// for the hatched ink shader, so they only need to look right when shaded.
const finishes = {
  steel: { color: 0xc3ccd6, metalness: 1, roughness: 0.32, grain: 'brushed' },
  chrome: { color: 0xeef3f8, metalness: 1, roughness: 0.08 },
  alu: { color: 0xb7c2cc, metalness: 0.95, roughness: 0.42, grain: 'brushed' },
  titanium: { color: 0x8d8a86, metalness: 1, roughness: 0.38, grain: 'brushed' },
  dark: { color: 0x2b3038, metalness: 0.55, roughness: 0.42, clearcoat: 0.25 },
  blue: {
    color: 0x14507e,
    metalness: 0.35,
    roughness: 0.45,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    grain: 'cast',
  },
  copper: { color: 0xe08a5c, metalness: 1, roughness: 0.27 },
  brass: { color: 0xd2a75a, metalness: 1, roughness: 0.3 },
  gold: { color: 0xf3c862, metalness: 1, roughness: 0.18 },
  glass: {
    color: 0x0b1a29,
    metalness: 0.1,
    roughness: 0.03,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
  },
  clear: {
    color: 0xdff2ff,
    metalness: 0,
    roughness: 0.08,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1,
    depthWrite: false,
  },
  rubber: { color: 0x202327, metalness: 0, roughness: 0.9, grain: 'cast' },
  plastic: { color: 0xdfe4ea, metalness: 0, roughness: 0.5, clearcoat: 0.15 },
  black: { color: 0x15171b, metalness: 0.05, roughness: 0.34, clearcoat: 0.6 },
  red: { color: 0xd8432f, metalness: 0, roughness: 0.45, clearcoat: 0.3 },
  pcb: {
    color: 0x16503c,
    metalness: 0.15,
    roughness: 0.42,
    clearcoat: 0.85,
    clearcoatRoughness: 0.3,
  },
  silicon: {
    color: 0x30355c,
    metalness: 0.75,
    roughness: 0.16,
    iridescence: 1,
    iridescenceIOR: 1.7,
    iridescenceThicknessMinimum: 200,
    iridescenceThicknessMaximum: 600,
  },
  ceramic: { color: 0xf1ede4, metalness: 0, roughness: 0.32 },
}
const grains = {}
function grain(kind) {
  if (typeof document === 'undefined') return null
  if (grains[kind]) return grains[kind]
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d'),
    img = x.createImageData(256, 256)
  let streak = 0
  for (let y = 0; y < 256; y++) {
    if (kind === 'brushed') streak = 150 + Math.random() * 105
    for (let i = 0; i < 256; i++) {
      const v =
        kind === 'brushed'
          ? streak * 0.7 + Math.random() * 76
          : 200 + Math.random() * 55
      const o = (y * 256 + i) * 4
      img.data[o] = img.data[o + 1] = img.data[o + 2] = v
      img.data[o + 3] = 255
    }
  }
  x.putImageData(img, 0, 0)
  const t = new T.CanvasTexture(c)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(2, 2)
  return (grains[kind] = t)
}
const finished = new Map()
function finish(c) {
  if (finished.has(c)) return finished.get(c)
  const { grain: kind, ...props } = finishes[c] ?? {
    color: c,
    metalness: 0.3,
    roughness: 0.5,
  }
  const m = new T.MeshPhysicalMaterial(props)
  const map = kind && grain(kind)
  if (map) {
    m.roughnessMap = map
    if (kind !== 'brushed') {
      m.bumpMap = map
      m.bumpScale = 0.6
    }
  }
  finished.set(c, m)
  return m
}
let root, g
function part(name, desc, offset = [0, 0, 0], spin = 0) {
  g = new T.Group()
  root.add(g)
  g.name = name
  g.userData = { desc, offset, spin }
  return g
}
function mesh(geo, x, y, z, c) {
  const m = new T.Mesh(geo, finish(c))
  m.position.set(x, y, z)
  g.add(m)
  return m
}
// Revolve a profile of [radius, z] points around the Z axis.
function lathe(points, x, y, z, c, n = 64) {
  const m = mesh(
    new T.LatheGeometry(
      points.map(([r, h]) => new T.Vector2(r, h)),
      n,
    ),
    x,
    y,
    z,
    c,
  )
  m.material = m.material.clone()
  m.material.side = T.DoubleSide
  m.rotation.x = pi / 2
  return m
}
function sphere(r, x, y, z, c, n = 16) {
  return mesh(new T.SphereGeometry(r, n, Math.ceil(n * 0.7)), x, y, z, c)
}
// A tapered aerofoil blade along X whose pitch twists from root to tip.
function blade(len, thick, chord, root, tip, x, y, z, a, c, taper = 0.75) {
  const geo = new T.BoxGeometry(len, thick, chord, 12, 1, 2),
    pos = geo.attributes.position,
    v = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const t = v.x / len + 0.5,
      pitch = root + (tip - root) * t,
      w = 1 - (1 - taper) * t,
      // Cambered section: thicker toward the leading edge.
      yy = v.y * (1 - Math.abs(v.z / chord)) + 0.08 * chord * (1 - (2 * v.z / chord) ** 2),
      zz = v.z * w
    pos.setXYZ(
      i,
      v.x,
      yy * Math.cos(pitch) - zz * Math.sin(pitch),
      yy * Math.sin(pitch) + zz * Math.cos(pitch),
    )
  }
  geo.computeVertexNormals()
  const m = mesh(geo, x, y, z, c)
  m.rotation.z = a
  return m
}
// Helical coil spring along Y.
function spring(r, wire, turns, h, x, y, z, c = steel) {
  const pts = []
  for (let i = 0; i <= turns * 24; i++) {
    const a = (i / 24) * 2 * pi
    pts.push(new T.Vector3(r * Math.cos(a), (i / (turns * 24)) * h, r * Math.sin(a)))
  }
  return mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(pts), turns * 24, wire, 8),
    x,
    y,
    z,
    c,
  )
}
// Involute-ish spur gear outline. Tooth centres sit at angle 0.325 * pitch.
function teeth(n, r, depth, inward = false) {
  const pts = [],
    P = (2 * pi) / n,
    root = inward ? r + depth / 2 : r - depth / 2,
    tip = inward ? r - depth / 2 : r + depth / 2
  for (let i = 0; i < n; i++) {
    const a = i * P
    for (const [k, rad] of [
      [0, root],
      [0.15, tip],
      [0.5, tip],
      [0.65, root],
      [0.82, root],
    ])
      pts.push(new T.Vector2(rad * Math.cos(a + k * P), rad * Math.sin(a + k * P)))
  }
  return pts
}
function gear(n, r, depth, thick, bore, z, c = steel, x = 0, y = 0) {
  const shape = new T.Shape(teeth(n, r, depth))
  if (bore) hole(shape, 0, 0, bore)
  return plate(shape, thick, z, c, x, y)
}
function b(w, h, d, x, y, z, c = steel, r = 0) {
  return mesh(
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    x,
    y,
    z,
    c,
  )
}
function cyl(r, d, x, y, z, c = steel, n = 64) {
  const m = mesh(new T.CylinderGeometry(r, r, d, n), x, y, z, c)
  m.rotation.x = pi / 2
  return m
}
function ring(r, t, x, y, z, c = steel) {
  return mesh(new T.TorusGeometry(r, t, 8, 80), x, y, z, c)
}
function around(n, r, fn, shift = 0) {
  for (let i = 0; i < n; i++) {
    const a = (2 * pi * i) / n + shift
    fn(r * Math.cos(a), r * Math.sin(a), a, i)
  }
}
function bolt(x, y, z, s = 1) {
  cyl(0.108 * s, 0.04 * s, x, y, z, dark, 32)
  cyl(0.086 * s, 0.105 * s, x, y, z + 0.05 * s, steel, 6)
  cyl(0.041 * s, 0.009 * s, x, y, z + 0.104 * s, dark, 6)
}
// All axial parts share the Z axis. Dimensions are in model units.
// Layout reference: WEG W22 spare-parts plate (see assembly references).
function tube(inner, outer, d, z, c = steel, x = 0, y = 0) {
  const shape = new T.Shape()
  shape.absarc(0, 0, outer, 0, 2 * pi, false)
  const bore = new T.Path()
  bore.absarc(0, 0, inner, 0, 2 * pi, true)
  shape.holes.push(bore)
  return plate(shape, d, z, c, x, y)
}
function plate(shape, d, z, c, x = 0, y = 0) {
  return mesh(
    new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: false,
      curveSegments: 32,
    }),
    x,
    y,
    z - d / 2,
    c,
  )
}
function hole(shape, x, y, r) {
  const h = new T.Path()
  h.absarc(x, y, r, 0, 2 * pi, true)
  shape.holes.push(h)
}
function motor() {
  function axial(name, desc, z, start, end, spin = 0) {
    part(name, desc, [0, 0, z], spin)
    g.userData.interval = [start, end]
  }
  function bearing(name, z, travel) {
    axial(
      name,
      'Inner and outer races carry the shaft on a row of balls. The outer race seats in the end shield.',
      travel,
      0.45,
      0.77,
    )
    tube(0.249, 0.304, 0.19, z)
    tube(0.407, 0.46, 0.19, z)
    around(12, 0.355, (x, y) =>
      mesh(new T.SphereGeometry(0.051, 20, 14), x, y, z, steel),
    )
    ring(0.355, 0.012, 0, 0, z + 0.038, copper)
  }
  part(
    'Motor housing',
    'The finned frame conducts heat from the stator. The feet are integral to this casting.',
  )
  tube(1.055, 1.12, 2.32, 0, blue)
  around(40, 1.19, (x, y, a) => {
    if (y < 1.02 || Math.abs(x) > 0.49)
      b(0.2, 0.048, 2.25, x, y, 0, blue, 0.016).rotation.z = a
  })
  for (const sign of [-1, 1]) {
    tube(1.055, 1.255, 0.13, sign * 1.225, blue)
    tube(1.255, 1.267, 0.032, sign * 1.225, blue)
  }
  axial(
    'End shield',
    'The drive-end casting locates the outer bearing race. Its centre bore clears the shaft.',
    5.69,
    0.21,
    0.62,
  )
  const face = new T.Shape()
  face.absarc(0, 0, 1.24, 0, 2 * pi, false)
  hole(face, 0, 0, 0.461)
  around(8, 1.15, (x, y) => hole(face, x, y, 0.042), pi / 8)
  plate(face, 0.135, 1.3575, blue)
  tube(0.461, 1.055, 0.14, 1.495, blue)
  ring(1.03, 0.028, 0, 0, 1.565, blue)
  ring(0.83, 0.018, 0, 0, 1.57)
  around(
    8,
    0.65,
    (x, y, a) => (b(0.36, 0.072, 0.065, x, y, 1.59, blue, 0.02).rotation.z = a),
    pi / 8,
  )
  tube(0.461, 0.54, 0.14, 1.635, blue)
  tube(0.297, 0.49, 0.055, 1.7325)
  ring(0.395, 0.029, 0, 0, 1.76, dark)
  tube(0.252, 0.34, 0.07, 1.795, dark)
  axial(
    'Drive shaft',
    'One continuous shaft runs through the rotor, both bearings and the fan. It stays pressed into the rotor during extraction.',
    2.64,
    0.7,
    1,
    1,
  )
  cyl(0.245, 5.12, 0, 0, 0.54)
  cyl(0.23, 0.03, 0, 0, 3.115)
  cyl(0.082, 0.012, 0, 0, 3.13, dark)
  ring(0.084, 0.012, 0, 0, 3.14)
  b(0.044, 0.13, 0.016, 0, 0.149, 3.131, dark)
  part(
    'Terminal box',
    'The cable glands feed the insulated terminal block. The box stays on the frame while its lid lifts off.',
  )
  b(0.94, 0.23, 1.02, 0, 1.17, -0.17, blue, 0.04)
  b(1.14, 0.07, 1.1, 0, 1.32, -0.17, blue)
  for (const s of [-1, 1]) {
    b(0.065, 0.34, 1.1, s * 0.536, 1.525, -0.17, blue)
    b(1.01, 0.34, 0.065, 0, 1.525, -0.17 + s * 0.515, blue)
  }
  for (let z of [-0.42, 0.08])
    for (let [x, r, d, n] of [
      [0.61, 0.168, 0.11, 6],
      [0.725, 0.123, 0.15, 32],
      [0.83, 0.15, 0.12, 8],
      [0.91, 0.104, 0.05, 32],
      [0.94, 0.07, 0.014, 32],
    ])
      cyl(r, d, x, 1.49, z, x > 0.92 ? dark : steel, n).rotation.set(
        0,
        0,
        pi / 2,
      )
  part(
    'Mounting feet',
    'The two feet are cast into the frame. They stay attached throughout separation.',
  )
  for (const s of [-1, 1]) {
    const foot = new T.Shape()
    foot.moveTo(-0.32, -1.28)
    foot.lineTo(0.32, -1.28)
    foot.lineTo(0.32, 1.28)
    foot.lineTo(-0.32, 1.28)
    foot.closePath()
    for (const z of [-0.9, 0.9]) {
      hole(foot, 0.16 * s, z, 0.092)
      b(0.29, 0.84, 0.32, 0.78 * s, -0.94, z, blue, 0.035).rotation.z = s * 0.5
    }
    plate(foot, 0.16, 0.08, blue, s, -1.23).rotation.x = pi / 2
  }
  axial(
    'Fan cover',
    'The open grille admits air while the cylindrical guard encloses the fan.',
    -5.18,
    0,
    0.32,
  )
  for (let z of [-1.45, -2.18]) tube(1.17, 1.235, 0.11, z, blue)
  around(
    48,
    1.2,
    (x, y, a) => (b(0.061, 0.09, 0.62, x, y, -1.815, blue).rotation.z = a),
  )
  for (let i = 1; i <= 9; i++) ring(0.13 * i, 0.021, 0, 0, -2.21, blue)
  around(
    12,
    0.61,
    (x, y, a) => (b(1.17, 0.04, 0.034, x, y, -2.21, blue).rotation.z = a),
  )
  cyl(0.12, 0.035, 0, 0, -2.21, blue)
  axial(
    'Cooling fan',
    'The hub fits the rear shaft extension. The blades turn with the rotor.',
    -4.03,
    0.16,
    0.46,
    1,
  )
  tube(0.246, 0.32, 0.32, -1.862, steel)
  around(10, 0.69, (x, y, a) =>
    b(0.79, 0.069, 0.295, x, y, -1.86, dark, 0.025).rotation.set(
      0.3,
      0,
      a,
      'ZXY',
    ),
  )
  axial(
    'Rotor',
    'The conducting cage and laminated core turn as a unit with the shaft. They slide out through the stator bore.',
    2.64,
    0.7,
    1,
    1,
  )
  tube(0.245, 0.794, 1.84, 0, dark)
  around(
    24,
    0.794,
    (x, y, a) => (b(0.025, 0.053, 1.84, x, y, 0, copper).rotation.z = a),
  )
  for (const z of [-0.967, 0.967]) tube(0.245, 0.81, 0.094, z, copper)
  part(
    'Wound stator',
    'Stationary laminations and copper windings sit inside the frame. A small air gap separates the stator from the rotor.',
  )
  tube(0.826, 1.055, 1.94, 0, dark)
  around(24, 0.934, (x, y, a) => {
    for (const z of [-1.065, 1.065])
      b(0.185, 0.18, 0.19, x, y, z, copper, 0.048).rotation.z = a
    b(0.01, 0.039, 1.93, x * 0.886, y * 0.886, 0, copper).rotation.z = a
  })
  bearing('Front bearing', 1.55, 4.53)
  bearing('Rear bearing', -1.416, -2.08)
  axial(
    'Rear end shield',
    'This shield supports the rear bearing between the frame and the cooling fan.',
    -2.94,
    0.32,
    0.62,
  )
  tube(0.461, 1.22, 0.105, -1.3425, blue)
  tube(0.461, 0.62, 0.13, -1.46, blue)
  tube(0.27, 0.62, 0.055, -1.5525, blue)
  ring(0.94, 0.035, 0, 0, -1.405, blue)
  axial(
    'Shield bolts',
    'Eight hex-head screws pass through the flange into the frame.',
    6.68,
    0,
    0.49,
  )
  around(
    8,
    1.15,
    (x, y) => {
      cyl(0.033, 0.28, x, y, 1.285)
      cyl(0.078, 0.064, x, y, 1.457, steel, 6)
      cyl(0.029, 0.006, x, y, 1.49, dark, 6)
    },
    pi / 8,
  )
  part(
    'Shaft key',
    'The key transfers torque to a coupling. It lifts clear before the shield slides off.',
    [0, 1.38, 0],
    1,
  )
  g.userData.interval = [0, 0.2]
  g.userData.radial = true
  b(0.106, 0.056, 0.81, 0, 0.261, 2.55, dark, 0.014)
  part(
    'Terminal block',
    'Six insulated posts provide connections to the three windings.',
    [0, 0.58, 0],
  )
  g.userData.interval = [0.39, 0.77]
  b(0.83, 0.09, 0.68, 0, 1.405, -0.17, glass, 0.02)
  for (const x of [-0.28, 0, 0.28])
    for (const z of [-0.34, 0]) {
      cyl(0.043, 0.18, x, 1.53, z, copper).rotation.x = 0
      cyl(0.084, 0.066, x, 1.558, z, steel, 6).rotation.x = 0
    }
  part(
    'Terminal lid',
    'The removable lid closes the terminal compartment.',
    [0, 1.05, 0],
  )
  g.userData.interval = [0, 0.42]
  b(1.21, 0.032, 1.18, 0, 1.711, -0.17, dark, 0.012)
  b(1.23, 0.105, 1.2, 0, 1.78, -0.17, blue, 0.037)
  b(0.67, 0.018, 0.46, 0, 1.84, -0.17, steel, 0.008)
  for (let j = 0; j < 5; j++)
    b(0.5, 0.01, 0.014, 0, 1.855, -0.31 + j * 0.069, dark)
  for (let x of [-0.49, 0.49])
    for (let z of [-0.62, 0.28])
      cyl(0.06, 0.042, x, 1.846, z, steel, 6).rotation.x = 0
}
function phone() {
  function layer(name, desc, z, start, end) {
    part(name, desc, [0, 0, z])
    g.userData.interval = [start, end]
  }
  part(
    'Midframe',
    'The perimeter carries the side buttons. The support plate separates the display from the internal modules.',
  )
  b(1.96, 3.92, 0.038, 0, 0, -0.104, dark, 0.018)
  for (let s of [-1, 1]) {
    b(0.074, 3.95, 0.238, s * 0.963, 0, 0, steel, 0.035)
    b(1.86, 0.068, 0.238, 0, 1.94 * s, 0, steel, 0.033)
  }
  for (let y of [0.45, 1.12]) b(0.065, 0.46, 0.1, 1, y, 0)
  layer(
    'Rear glass',
    'The protective panel lifts away with the outer camera windows. The camera modules remain inside.',
    3.15,
    0,
    0.45,
  )
  const back = new T.Shape()
  back.moveTo(-0.981, -1.95)
  back.lineTo(0.981, -1.95)
  back.lineTo(0.981, 1.95)
  back.lineTo(-0.981, 1.95)
  back.closePath()
  const lenses = [
    [-0.56, 1.54],
    [-0.56, 0.96],
    [-0.06, 1.25],
  ]
  for (const [x, y] of lenses) hole(back, x, y, 0.244)
  plate(back, 0.04, 0.14, blue)
  for (const [x, y] of lenses) {
    tube(0.223, 0.26, 0.113, 0.213, steel, x, y)
    cyl(0.222, 0.016, x, y, 0.257, glass)
    ring(0.16, 0.01, x, y, 0.266)
  }
  cyl(0.084, 0.022, -0.06, 1.67, 0.172)
  cyl(0.056, 0.022, -0.06, 0.86, 0.172, dark)
  layer(
    'Camera array',
    'Three sensor modules and their lens barrels sit below the protective windows.',
    1.59,
    0.43,
    0.78,
  )
  b(1.115, 1.192, 0.052, -0.31, 1.25, -0.04, dark, 0.025)
  for (const [x, y] of lenses) {
    b(0.495, 0.5, 0.086, x, y, 0.027, steel, 0.035)
    cyl(0.203, 0.141, x, y, 0.141, dark)
    ring(0.155, 0.017, x, y, 0.211)
    cyl(0.117, 0.029, x, y, 0.215, glass)
  }
  layer(
    'Battery',
    'The pouch cell occupies the broad space below the camera cluster.',
    0.85,
    0.51,
    1,
  )
  b(1.74, 1.977, 0.143, 0, -0.399, -0.005, dark, 0.055)
  b(1.63, 1.84, 0.008, 0, -0.399, 0.071, steel)
  b(0.11, 0.069, 0.035, 0.68, 0.617, 0.012, copper)
  layer(
    'OLED display',
    'The display and front glass form one module on the opposite face of the support plate.',
    -1.56,
    0.12,
    0.72,
  )
  b(1.99, 3.94, 0.072, 0, 0, -0.161, glass, 0.035)
  b(1.87, 3.8, 0.012, 0, 0, -0.202, blue)
  b(0.61, 0.116, 0.015, 0, 1.67, -0.214, dark, 0.007)
  layer(
    'Logic board',
    'The processor, memory and radio shields occupy the strip beside the camera array.',
    1.12,
    0.46,
    0.87,
  )
  b(0.55, 1.19, 0.035, 0.603, 1.25, -0.049, blue)
  for (let i = 0; i < 4; i++) {
    b(
      0.421,
      0.219,
      0.09,
      0.59,
      0.817 + 0.283 * i,
      0.018,
      i % 2 ? dark : steel,
      0.018,
    )
    for (let j = 0; j < 5; j++)
      b(0.038, 0.024, 0.042, 0.41 + j * 0.093, 0.95 + 0.279 * i, 0.001, copper)
  }
  layer(
    'Charging coil',
    'A flat copper winding lies between the rear panel and battery.',
    2.18,
    0.22,
    0.6,
  )
  for (let i = 0; i < 12; i++)
    ring(0.37 + 0.023 * i, 0.011, 0, -0.28, 0.097, copper)
  b(0.085, 0.35, 0.014, 0.09, 0.451, 0.098, copper)
  layer(
    'Loudspeaker',
    'A sealed module routes sound through the lower edge.',
    1.05,
    0.53,
    0.93,
  )
  b(0.643, 0.377, 0.155, -0.55, -1.66, 0, dark, 0.046)
  for (let i = 0; i < 5; i++) cyl(0.028, 0.03, -0.76 + i * 0.104, -1.8, 0.084)
  layer(
    'Haptic motor',
    'A linear actuator provides tactile feedback.',
    1.05,
    0.53,
    0.93,
  )
  b(0.63, 0.374, 0.146, 0.553, -1.66, 0, steel, 0.032)
  b(0.515, 0.261, 0.012, 0.553, -1.66, 0.08, dark)
  layer(
    'USB-C assembly',
    'The bottom connector sits between the speaker and haptic module.',
    1.05,
    0.53,
    0.93,
  )
  b(0.399, 0.408, 0.036, 0, -1.669, -0.058, blue)
  b(0.384, 0.249, 0.119, 0, -1.772, 0.021, steel, 0.044)
  b(0.314, 0.018, 0.077, 0, -1.897, 0.021, dark)
}
function fan() {
  part('Frame', 'Mounts the fan inside an enclosure.', [0, 0, -0.8])
  for (let s of [-1, 1]) {
    b(3.4, 0.16, 0.6, 0, 1.62 * s, 0, dark)
    b(0.16, 3.1, 0.6, 1.62 * s, 0, 0, dark)
    for (let t of [-1, 1]) {
      b(0.41, 0.41, 0.62, 1.45 * s, 1.45 * t, 0, dark)
      bolt(1.45 * s, 1.45 * t, 0.32)
    }
  }
  ring(1.55, 0.077, 0, 0, 0.24)
  ring(1.55, 0.077, 0, 0, -0.24)
  part(
    'Impeller',
    'Angled blades push air along the rotation axis.',
    [0, 0, 0.33],
    1,
  )
  around(9, 0.94, (x, y, a) =>
    b(1.01, 0.46, 0.099, x, y, 0, blue, 0.049).rotation.set(
      0.55,
      0,
      a + 0.22,
      'ZXY',
    ),
  )
  part(
    'Hub',
    'The hub and blades turn together as a single impeller.',
    [0, 0, 0.33],
    1,
  )
  tube(0.12, 0.52, 0.46, 0)
  ring(0.4, 0.02, 0, 0, 0.24)
  g.userData.interval = [0, 1]
  part(
    'Fan motor',
    'The stationary hub is held by four support struts.',
    [0, 0, -0.8],
  )
  cyl(0.421, 0.22, 0, 0, -0.354, dark)
  cyl(0.114, 0.406, 0, 0, -0.041)
  around(
    4,
    0.988,
    (x, y, a) => (b(1.23, 0.105, 0.074, x, y, -0.337, dark).rotation.z = a),
  )
}
function watch() {
  part(
    'Lower strap',
    'The lower band slides away from the case.',
    [0, -0.65, 0],
  )
  b(1.25, 0.96, 0.23, 0, -1.63, 0, dark, 0.11)
  for (let i = 0; i < 4; i++) b(0.16, 0.07, 0.02, 0, -1.39 - 0.17 * i, 0.12)
  part(
    'Upper strap',
    'The upper band detaches at the top edge of the case.',
    [0, 0.65, 0],
  )
  b(1.25, 0.96, 0.23, 0, 1.63, 0, dark, 0.11)
  part('Case', 'Protects the miniature circuit board.', [0, 0, 0])
  b(2, 2.3, 0.14, 0, 0, -0.09, steel, 0.065)
  for (const sign of [-1, 1]) {
    b(0.103, 2.3, 0.348, 0.948 * sign, 0, 0.154, steel, 0.05)
    b(1.8, 0.108, 0.348, 0, 1.096 * sign, 0.154, steel, 0.049)
  }
  cyl(0.17, 0.16, 1, 0.4, 0.15, dark, 24).rotation.set(0, 0, pi / 2)
  part('Display', 'Shows the time and activity data.', [0, 0, 1.48])
  b(1.85, 2.1, 0.16, 0, 0, 0.39, glass, 0.08)
  ring(0.79, 0.025, 0, 0, 0.49)
  around(
    12,
    0.68,
    (x, y, a) => (b(0.105, 0.024, 0.02, x, y, 0.49).rotation.z = a),
  )
  const minute = b(0.07, 0.64, 0.03, 0, 0.31, 0.49)
  const hour = b(0.47, 0.08, 0.03, 0.18, 0.1, 0.52, copper)
  cyl(0.058, 0.06, 0, 0, 0.55, steel)
  g.userData.animate = (t) => {
    minute.rotation.z = -1.85 * t
    hour.rotation.z = 0.51 + minute.rotation.z / 12
    minute.position.set(
      -Math.sin(minute.rotation.z) * 0.31,
      Math.cos(minute.rotation.z) * 0.31,
      0.49,
    )
    hour.position.set(
      Math.cos(hour.rotation.z) * 0.2,
      Math.sin(hour.rotation.z) * 0.2,
      0.52,
    )
  }
  g.userData.animate(0)
  g.userData.interval = [0, 0.48]
  part('Logic board', 'A compact board sits beneath the display.', [0, 0, 0.9])
  g.userData.interval = [0.25, 0.73]
  b(1.71, 1.97, 0.04, 0, 0, 0.19, blue)
  for (let x of [-0.41, 0.41])
    for (let y of [-0.46, 0.46]) b(0.64, 0.57, 0.069, x, y, 0.25, dark, 0.025)
  part('Cell', 'A flat cell fills the bottom of the case.', [0, 0, 0.45])
  g.userData.interval = [0.52, 1]
  b(1.69, 1.88, 0.168, 0, 0, 0.072, dark, 0.08)
}
function speaker() {
  part('Cabinet', 'Forms the acoustic enclosure.', [0, 0, -1])
  b(2.4, 3.86, 0.14, 0, 0, -0.755, dark, 0.03)
  for (const s of [-1, 1]) {
    b(0.14, 3.86, 1.37, s * 1.13, 0, 0, dark)
    b(2.12, 0.14, 1.37, 0, s * 1.86, 0, dark)
  }
  const baffle = new T.Shape()
  baffle.moveTo(-1.2, -1.93)
  baffle.lineTo(1.2, -1.93)
  baffle.lineTo(1.2, 1.93)
  baffle.lineTo(-1.2, 1.93)
  baffle.closePath()
  hole(baffle, 0, -0.65, 0.836)
  hole(baffle, 0, 1.03, 0.478)
  plate(baffle, 0.14, 0.755, dark)
  part(
    'Driver screws',
    'The two rings of screws secure the driver frames to the front baffle.',
    [0, 0, 1.78],
  )
  g.userData.interval = [0, 0.42]
  for (let [y, r] of [
    [-0.65, 1],
    [1.03, 0.57],
  ])
    around(6, r * 0.9, (x, v) => bolt(x, v + y, 1.037, 0.44))
  for (let i of [0, 1]) {
    let y = i ? 1.03 : -0.65,
      r = i ? 0.57 : 1
    part(
      i ? 'Tweeter' : 'Woofer',
      i ? 'Reproduces high frequencies.' : 'Moves air to create bass tones.',
      [0, 0, i ? 0.82 : 1.1],
    )
    g.userData.interval = [0.32, 1]
    tube(r * 0.74, r, 0.13, 0.89, steel, 0, y)
    tube(r * 0.74, r * 0.95, 0.08, 0.995, dark, 0, y)
    cyl(0.43 * r, 0.23, 0, y, 0.38, dark)
    cyl(0.46 * r, 0.056, 0, y, 0.522, steel)
    around(
      6,
      0.585 * r,
      (x, v, a) =>
        (b(0.52 * r, 0.062, 0.41, x, y + v, 0.737, dark).rotation.z = a),
    )
    tube(0.28 * r, 0.32 * r, 0.34, 0.715, copper, 0, y)
    ring(r * 0.78, 0.078, 0, y, 1.04)
    const dome = cyl(r * 0.37, 0.12, 0, y, 1.06, blue)
    const cone = mesh(
      new T.CylinderGeometry(0.36 * r, 0.75 * r, 0.09, 48, 1, true),
      0,
      y,
      1.04,
      blue,
    )
    cone.rotation.x = pi / 2
    g.userData.animate = (t) => {
      const wave =
        (1 - Math.cos(t * (i ? 38 : 18))) *
        (0.65 + 0.35 * Math.cos(t * 4)) *
        (i ? 0.027 : 0.09)
      dome.position.z = 1.06 + wave
      cone.position.z = 1.04 + wave / 2
      cone.scale.y = 1 + wave / 0.09
    }
  }
}
function board() {
  part(
    'Circuit board',
    'Connects the modules through copper traces.',
    [0, 0, 0],
  )
  b(3.8, 2.54, 0.12, 0, 0, 0, blue)
  for (let x of [-1.72, 1.72])
    for (let y of [-1.1, 1.1]) ring(0.088, 0.033, x, y, 0.07)
  part('Controller', 'Runs the programmed instructions.', [0, 0, 0.81])
  b(1, 1, 0.18, 0, 0, 0.16, dark)
  for (let i = 0; i < 12; i++)
    for (let s of [-1, 1])
      b(0.042, 0.18, 0.12, i * 0.077 - 0.42, s * 0.56, 0.12)
  part('Pin headers', 'Connect to external devices.', [0, 0, 0.48])
  for (let s of [-1, 1]) {
    b(2.9, 0.17, 0.24, 0, s, 0.18, dark)
    for (let i = 0; i < 16; i++)
      b(0.064, 0.064, 0.46, i * 0.177 - 1.34, s, 0.29, copper)
  }
  part('USB port', 'Provides power and serial communication.', [0, 0, 0.69])
  b(0.81, 0.94, 0.56, -1.58, 0, 0.36)
  part('Capacitors', 'These components smooth the power supply.', [0, 0, 0.52])
  for (let i = 0; i < 3; i++) cyl(0.22, 0.47, 1.31, 0.58 - i * 0.58, 0.29)
}
// Merge every mesh added inside fn into one mesh per finish. Keeps draw calls
// and edge outlines cheap for parts with hundreds of fins, blades or pins.
function fuse(fn) {
  const start = g.children.length
  fn()
  const added = g.children.splice(start),
    byFinish = new Map()
  for (const m of added) {
    m.updateMatrix()
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(m.matrix)
    for (const key of Object.keys(geo.attributes))
      if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key)
    if (!byFinish.has(m.material)) byFinish.set(m.material, [])
    byFinish.get(m.material).push(geo)
  }
  for (const [material, geos] of byFinish)
    g.add(new T.Mesh(mergeGeometries(geos), material))
}
function camera() {
  const lx = 0.3,
    ly = -0.08
  part(
    'Body shell',
    'The magnesium-alloy chassis carries the lens mount, grip and controls. Every module bolts to it.',
  )
  const front = new T.Shape()
  front.moveTo(-1.7, -1.05)
  front.lineTo(1.7, -1.05)
  front.lineTo(1.7, 1.05)
  front.lineTo(-1.7, 1.05)
  front.closePath()
  hole(front, lx, ly, 0.75)
  plate(front, 0.1, 0.45, dark)
  for (const s of [-1, 1]) {
    b(3.4, 0.1, 0.9, 0, s * 1, 0, dark, 0.03)
    b(0.1, 2.1, 0.9, s * 1.65, 0, 0, dark, 0.03)
    ring(0.07, 0.02, s * 1.72, 0.72, 0, chrome)
  }
  b(0.8, 1.95, 0.6, -1.25, -0.02, 0.72, rubber, 0.25)
  b(0.34, 1.6, 0.02, 1.47, -0.1, 0.51, rubber)
  cyl(0.07, 0.06, 1.3, -0.62, 0.53, chrome, 24)
  b(0.07, 0.02, 0.02, 1.32, 0.15, 0.51, red)
  part(
    'Lens barrel',
    'The outer barrel carries the focus and zoom rings. Its bayonet flange locks into the body mount.',
    [0, 0, 2.9],
  )
  g.userData.interval = [0, 0.45]
  tube(0.6, 0.74, 0.9, 1.05, black, lx, ly)
  tube(0.55, 0.72, 0.05, 0.6, chrome, lx, ly)
  tube(0.74, 0.755, 0.12, 0.76, alu, lx, ly)
  fuse(() => {
    around(56, 0.76, (x, y, a) => {
      b(0.035, 0.035, 0.34, lx + x, ly + y, 1.25, rubber).rotation.z = a
    })
    around(40, 0.755, (x, y, a) => {
      b(0.03, 0.02, 0.12, lx + x, ly + y, 0.95, rubber).rotation.z = a
    })
  })
  sphere(0.02, lx, ly + 0.76, 0.76, plastic, 8)
  part(
    'Zoom barrel',
    'The inner barrel slides forward as the zoom ring turns, carrying the front element.',
    [0, 0, 3.8],
  )
  g.userData.interval = [0, 0.4]
  g.userData.animate = (t, self) => {
    const extension = 0.5 - 0.5 * Math.cos(2.35 * t)
    self.position.z += 0.38 * extension
  }
  tube(0.53, 0.6, 0.62, 1.6, black, lx, ly)
  tube(0.48, 0.62, 0.06, 1.92, alu, lx, ly)
  ring(0.55, 0.006, lx, ly, 1.951, gold)
  lathe(
    [
      [0.001, 1.86],
      [0.3, 1.875],
      [0.5, 1.9],
      [0.5, 1.92],
      [0.3, 1.93],
      [0.001, 1.935],
    ],
    lx,
    ly,
    0,
    glass,
  )
  part(
    'Optical elements',
    'Four glass groups bend light onto the sensor. Coatings on each surface cut reflections.',
    [0, 0, 1.95],
  )
  g.userData.interval = [0.1, 0.5]
  for (const [z, r, t] of [
    [0.75, 0.46, 0.06],
    [0.95, 0.42, 0.04],
    [1.15, 0.4, 0.07],
    [1.37, 0.5, 0.05],
  ]) {
    const lens = lathe(
      [
        [0.001, -t],
        [r * 0.7, -t * 0.7],
        [r, -0.008],
        [r, 0.008],
        [r * 0.7, t * 0.7],
        [0.001, t],
      ],
      lx,
      ly,
      z,
      glass,
    )
    lens.rotation.x = pi / 2
    tube(r, r + 0.05, 0.04, z, alu, lx, ly)
  }
  part(
    'Lens mount',
    'The stainless bayonet and its gold contacts pass power and data to the lens.',
    [0, 0, 1.3],
  )
  g.userData.interval = [0.25, 0.6]
  tube(0.62, 0.76, 0.07, 0.535, chrome, lx, ly)
  around(3, 0.66, (x, y, a) => {
    b(0.3, 0.05, 0.04, lx + x, ly + y, 0.49, chrome).rotation.z = a + pi / 2
  })
  around(4, 0.71, (x, y) => cyl(0.025, 0.02, lx + x, ly + y, 0.575, dark, 12), pi / 4)
  for (let k = 0; k < 10; k++) {
    const a = -pi / 2 + (k - 4.5) * 0.09
    b(0.03, 0.05, 0.012, lx + 0.6 * Math.cos(a), ly + 0.6 * Math.sin(a), 0.574, gold)
  }
  part(
    'Viewfinder',
    'An OLED microdisplay behind a magnifying eyepiece. The hot shoe on top carries flash contacts.',
    [0, 0.95, 0],
  )
  g.userData.interval = [0.05, 0.45]
  b(1.25, 0.55, 0.95, lx, 1.3, -0.05, dark, 0.1)
  b(0.55, 0.03, 0.5, lx, 1.59, -0.02, chrome)
  b(0.75, 0.5, 0.15, lx, 1.28, -0.58, rubber, 0.07)
  b(0.45, 0.3, 0.01, lx, 1.3, -0.66, glass)
  part(
    'Top controls',
    'Mode dial, shutter release and command dial. Each is a sealed rotary or two-stage switch.',
    [0, 0.7, 0],
  )
  g.userData.interval = [0, 0.35]
  const dial = cyl(0.3, 0.18, 1.15, 1.14, -0.1, alu, 48)
  dial.rotation.x = 0
  fuse(() =>
    around(36, 0.3, (x, z, a) => {
      b(0.025, 0.16, 0.025, 1.15 + x, 1.14, -0.1 + z, alu).rotation.y = -a
    }),
  )
  cyl(0.17, 0.05, -1.25, 1.07, 0.72, black, 32).rotation.x = 0
  cyl(0.11, 0.08, -1.25, 1.12, 0.72, chrome, 32).rotation.x = 0
  cyl(0.18, 0.08, 1.15, 1.08, -0.55, black, 32).rotation.x = 0
  part(
    'Battery',
    'A lithium-ion pack slides up into the grip from the battery door.',
    [0, -1.9, 0],
  )
  g.userData.interval = [0.25, 0.7]
  b(0.55, 1.3, 0.38, -1.2, -0.2, 0, black, 0.05)
  b(0.56, 0.42, 0.385, -1.2, -0.35, 0, blue)
  for (let k = 0; k < 3; k++) b(0.06, 0.02, 0.1, -1.32 + 0.12 * k, 0.455, 0, gold)
  part(
    'Shutter unit',
    'Two sets of thin blades open and close a slit in front of the sensor.',
    [0, 0, -0.85],
  )
  g.userData.interval = [0.6, 1]
  const frame = new T.Shape()
  frame.moveTo(-0.75, -0.65)
  frame.lineTo(0.75, -0.65)
  frame.lineTo(0.75, 0.65)
  frame.lineTo(-0.75, 0.65)
  frame.closePath()
  const gate = new T.Path()
  gate.moveTo(-0.5, -0.35)
  gate.lineTo(-0.5, 0.35)
  gate.lineTo(0.5, 0.35)
  gate.lineTo(0.5, -0.35)
  gate.closePath()
  frame.holes.push(gate)
  plate(frame, 0.08, 0.32, dark, lx, ly)
  for (let i = 0; i < 4; i++)
    b(1.04, 0.09, 0.006, lx, ly + 0.4 + 0.055 * i, 0.365 + 0.004 * i, black)
  cyl(0.08, 0.1, lx + 0.62, ly - 0.52, 0.33, copper, 24)
  part(
    'Image sensor',
    'A full-frame CMOS die on a ceramic package. Voice-coil magnets float it for stabilisation.',
    [0, 0, -1.6],
  )
  g.userData.interval = [0.45, 0.85]
  b(1.6, 1.25, 0.06, lx, ly, 0.05, alu, 0.02)
  b(1.15, 0.85, 0.06, lx, ly, 0.1, ceramic, 0.01)
  b(0.96, 0.64, 0.012, lx, ly, 0.135, silicon)
  b(1.0, 0.7, 0.01, lx, ly, 0.15, clear)
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      cyl(0.08, 0.04, lx + sx * 0.68, ly + sy * 0.5, 0.05, copper, 24)
  b(0.4, 0.6, 0.01, lx - 0.95, ly - 0.2, 0.02, brass)
  part(
    'Main board',
    'The image processor, memory and card slot share one multilayer board.',
    [0, 0, -2.3],
  )
  g.userData.interval = [0.3, 0.7]
  b(2.6, 1.7, 0.04, 0, 0, -0.2, pcb)
  b(0.45, 0.45, 0.05, 0.4, 0.2, -0.245, dark, 0.01)
  b(0.3, 0.3, 0.01, 0.4, 0.2, -0.275, silicon)
  for (const x of [-0.25, 0.1]) b(0.28, 0.4, 0.04, x, -0.35, -0.24, black)
  b(0.35, 0.5, 0.06, -1.05, -0.35, -0.25, alu)
  fuse(() => {
    for (let k = 0; k < 8; k++) b(0.03, 0.08, 0.01, 0.95 + 0.05 * k, 0.6, -0.225, gold)
    for (let k = 0; k < 6; k++) b(0.06, 0.03, 0.03, -0.5 + 0.12 * k, 0.55, -0.235, ceramic)
  })
  part(
    'Rear cover',
    'The back plate carries the four-way controller, thumb rest and rear buttons.',
    [0, 0, -3.1],
  )
  g.userData.interval = [0.1, 0.5]
  b(3.4, 2.1, 0.08, 0, 0, -0.54, dark, 0.04)
  b(0.5, 0.6, 0.06, -1.25, 0.55, -0.6, rubber, 0.05)
  cyl(0.22, 0.04, -1.2, -0.25, -0.6, dark)
  cyl(0.08, 0.05, -1.2, -0.25, -0.61, chrome, 24)
  for (const [x, y] of [
    [-1.25, 0.15],
    [-1.25, -0.7],
    [-0.8, 0.8],
  ])
    cyl(0.07, 0.04, x, y, -0.6, rubber, 24)
  part(
    'Tilting LCD',
    'A touch display on a two-axis hinge folds out from the rear cover.',
    [0, 0, -4.3],
  )
  g.userData.interval = [0, 0.35]
  b(2.1, 1.45, 0.1, 0.35, -0.15, -0.63, black, 0.04)
  b(1.95, 1.3, 0.012, 0.35, -0.15, -0.685, glass)
  cyl(0.04, 1.9, 0.35, 0.6, -0.62, alu, 24).rotation.set(0, 0, pi / 2)
}
function chip() {
  part(
    'Heat spreader',
    'The nickel-plated copper lid spreads heat from the die across the cooler base.',
    [0, 0, 2.45],
  )
  g.userData.interval = [0.1, 0.5]
  b(2.5, 2.5, 0.12, 0, 0, 0.33, steel, 0.05)
  b(2.9, 2.6, 0.05, 0, 0, 0.27, steel, 0.02)
  for (const s of [-1, 1]) b(0.2, 0.5, 0.05, s * 1.4, 0, 0.27, steel)
  part(
    'Silicon die',
    'Billions of transistors on one piece of silicon, flipped so its solder bumps face the substrate.',
    [0, 0, 1.1],
  )
  g.userData.interval = [0.4, 0.8]
  b(1.4, 1.0, 0.07, 0, 0, 0.19, silicon)
  fuse(() => {
    for (let i = 0; i < 13; i++)
      for (let j = 0; j < 9; j++)
        sphere(0.025, -0.6 + i * 0.1, -0.4 + j * 0.1, 0.15, gold, 6)
  })
  part(
    'Substrate',
    'A layered package board fans the die connections out to more than a thousand gold lands.',
  )
  b(3.0, 3.0, 0.1, 0, 0, 0.1, pcb, 0.02)
  mesh(new T.CircleGeometry(0.12, 3), -1.3, -1.3, 0.151, gold)
  fuse(() => {
    for (const [x, y, r] of [
      [0, 0.68, 0],
      [0, -0.68, 0],
      [0.92, 0, 1],
      [-0.92, 0, 1],
    ])
      for (let k = -3; k <= 3; k++) {
        const px = r ? x : k * 0.16,
          py = r ? k * 0.12 : y
        b(0.06, 0.035, 0.035, px, py, 0.168, ceramic)
        for (const e of [-1, 1]) b(0.012, 0.036, 0.036, px + e * 0.03, py, 0.168, steel)
      }
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 18; j++)
        if (Math.abs(i - 8.5) > 3 || Math.abs(j - 8.5) > 3)
          b(0.09, 0.09, 0.01, -1.36 + i * 0.16, -1.36 + j * 0.16, 0.046, gold)
  })
  part(
    'Thermal interface',
    'A soldered indium layer bonds the die to the lid with far lower resistance than paste.',
    [0, 0, 1.75],
  )
  g.userData.interval = [0.25, 0.65]
  b(1.4, 1.0, 0.015, 0, 0, 0.233, alu)
  part(
    'Socket contacts',
    'Spring contacts in the socket press against each land on the package.',
    [0, 0, -1.45],
  )
  g.userData.interval = [0.5, 0.95]
  fuse(() => {
    for (let i = 0; i < 18; i++)
      for (let j = 0; j < 18; j++)
        if (Math.abs(i - 8.5) > 3 || Math.abs(j - 8.5) > 3) {
          const m = b(0.025, 0.11, 0.02, -1.36 + i * 0.16, -1.36 + j * 0.16, -0.02, gold)
          m.rotation.x = 0.6
        }
  })
  part(
    'Socket',
    'The LGA socket is soldered to the motherboard and aligns the package with two keys.',
    [0, 0, -2.75],
  )
  g.userData.interval = [0.45, 1]
  const base = new T.Shape()
  base.moveTo(-2.1, -2.1)
  base.lineTo(2.1, -2.1)
  base.lineTo(2.1, 2.1)
  base.lineTo(-2.1, 2.1)
  base.closePath()
  plate(base, 0.12, -0.1, black)
  for (const s of [-1, 1]) {
    b(4.2, 0.55, 0.2, 0, s * 1.83, 0.05, black)
    b(0.55, 3.1, 0.2, s * 1.83, 0, 0.05, black)
  }
  for (const s of [-1, 1]) b(0.1, 0.1, 0.08, s * 0.6, 1.52, 0.18, black)
  part(
    'Load plate',
    'The steel frame clamps the package down evenly when the lever is closed.',
    [0, 0, 3.3],
  )
  g.userData.interval = [0, 0.35]
  const load = new T.Shape()
  load.moveTo(-2.05, -2.05)
  load.lineTo(2.05, -2.05)
  load.lineTo(2.05, 2.05)
  load.lineTo(-2.05, 2.05)
  load.closePath()
  const win = new T.Path()
  win.moveTo(-1.35, -1.35)
  win.lineTo(-1.35, 1.35)
  win.lineTo(1.35, 1.35)
  win.lineTo(1.35, -1.35)
  win.closePath()
  load.holes.push(win)
  plate(load, 0.05, 0.42, steel)
  cyl(0.045, 4.2, 2.3, 0, 0.2, chrome, 24).rotation.x = 0
  cyl(0.045, 0.7, 2.3, -2.4, 0.55, chrome, 24)
}
function drone() {
  part(
    'Airframe',
    'The lower shell and carbon arms hold four motors at equal distance from the centre of mass.',
  )
  b(1.05, 2.0, 0.32, 0, 0, -0.1, dark, 0.12)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const from = new T.Vector2(0.42 * s, 0.7 * t),
        to = new T.Vector2(1.6 * s, 1.46 * t),
        mid = from.clone().add(to).multiplyScalar(0.5),
        len = from.distanceTo(to)
      b(len, 0.16, 0.12, mid.x, mid.y, 0.02, black, 0.05).rotation.z = Math.atan2(
        to.y - from.y,
        to.x - from.x,
      )
      b(0.06, 0.06, 0.38, 1.6 * s, 1.46 * t, -0.24, black, 0.02)
      b(0.04, 0.04, 0.38, 0.4 * s, 0.6 * t, -0.42, black).rotation.x = 0.1 * t
    }
  part(
    'Top shell',
    'The upper cover carries the GPS antenna and keeps rain off the electronics.',
    [0, 0, 1.6],
  )
  g.userData.interval = [0, 0.4]
  b(1.0, 1.9, 0.22, 0, 0, 0.17, plastic, 0.1)
  cyl(0.25, 0.06, 0, -0.3, 0.3, dark, 48)
  b(0.6, 0.04, 0.03, 0, 0.9, 0.28, blue)
  part(
    'Battery',
    'A four-cell lithium-polymer pack slides out of the rear of the airframe.',
    [0, -2.3, 0],
  )
  g.userData.interval = [0.2, 0.6]
  b(0.8, 1.2, 0.22, 0, -0.35, -0.12, black, 0.06)
  b(0.81, 0.3, 0.225, 0, -0.55, -0.12, blue)
  for (let k = 0; k < 4; k++) b(0.08, 0.02, 0.05, -0.15 + 0.1 * k, 0.26, -0.12, gold)
  part(
    'Gimbal camera',
    'A three-axis gimbal holds the camera level while the airframe tilts.',
    [0, 1.1, -0.9],
  )
  g.userData.interval = [0.3, 0.75]
  cyl(0.14, 0.12, 0, 1.0, -0.32, alu, 32)
  b(0.08, 0.3, 0.28, 0.2, 1.08, -0.45, alu, 0.02)
  b(0.4, 0.08, 0.06, 0.02, 1.1, -0.33, alu)
  b(0.36, 0.3, 0.3, 0, 1.15, -0.52, dark, 0.06)
  const lens = cyl(0.1, 0.08, 0, 1.32, -0.52, glass, 32)
  lens.rotation.x = 0
  ring(0.11, 0.015, 0, 1.33, -0.52, alu).rotation.x = pi / 2
  part(
    'Flight controller',
    'The main board fuses gyro, accelerometer and GPS data hundreds of times a second.',
    [0, 0, 0.9],
  )
  g.userData.interval = [0.25, 0.65]
  b(0.75, 0.9, 0.03, 0, 0.2, 0.06, pcb)
  b(0.22, 0.22, 0.04, -0.12, 0.3, 0.09, black)
  b(0.1, 0.1, 0.03, 0.18, 0.05, 0.085, silicon)
  fuse(() => {
    for (let k = 0; k < 6; k++) b(0.04, 0.08, 0.01, -0.25 + 0.1 * k, -0.2, 0.08, gold)
    for (const s of [-1, 1]) b(0.03, 0.6, 0.01, s * 0.3, 0.5, 0.08, copper)
  })
  let n = 0
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      part(
        'Propeller ' + ++n,
        'Opposing pairs rotate in opposite directions to balance torque.',
        [0, 0, 1.04],
        s * t,
      )
      g.position.set(1.6 * s, 1.46 * t, 0)
      g.userData.interval = [0, 0.57]
      for (const e of [-1, 1]) {
        const blade = b(1.15, 0.2, 0.03, e * 0.62, 0, 0.42, dark, 0.04)
        blade.rotation.set(e * s * t * 0.28, 0, 0, 'ZXY')
        b(0.18, 0.2, 0.031, e * 1.1, 0, 0.42, red, 0.04).rotation.x = e * s * t * 0.28
      }
      cyl(0.11, 0.12, 0, 0, 0.44, alu, 32)
      cyl(0.06, 0.06, 0, 0, 0.52, chrome, 6)
    }
  n = 0
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      part(
        'Motor ' + ++n,
        'Each brushless outrunner spins its bell around fixed copper windings.',
        [0, 0, 0.5],
      )
      g.position.set(1.6 * s, 1.46 * t, 0)
      g.userData.interval = [0.45, 1]
      cyl(0.24, 0.05, 0, 0, 0.1, black)
      tube(0.17, 0.24, 0.16, 0.22, alu)
      cyl(0.24, 0.03, 0, 0, 0.315, alu)
      cyl(0.04, 0.12, 0, 0, 0.36, chrome, 24)
      fuse(() => around(9, 0.13, (x, y, a) => (b(0.07, 0.05, 0.14, x, y, 0.21, copper).rotation.z = a)))
    }
}
function drive() {
  const spindle = [0, 0.51],
    pivot = [0.84, -1.2],
    sweep = 0.05
  part(
    'Top cover',
    'The sealed lid keeps dust out. A breather filter equalises pressure.',
    [0, 0, 3.2],
  )
  g.userData.interval = [0, 0.35]
  b(2.85, 3.91, 0.05, 0, 0, 0.27, steel, 0.04)
  b(2.0, 1.6, 0.004, -0.1, -0.6, 0.297, plastic)
  for (const [x, y] of [
    [-1.3, -1.82],
    [1.3, -1.82],
    [-1.3, 1.82],
    [1.3, 1.82],
    [-1.3, 0],
    [1.3, 0],
    spindle,
    pivot,
  ])
    cyl(0.06, 0.02, x, y, 0.303, chrome, 6)
  part(
    'Head stack',
    'The arms carry read/write heads that float nanometres above each surface. A voice coil swings them across the tracks.',
    [0, 0, 2.3],
  )
  g.position.set(...pivot, 0)
  g.userData.interval = [0.12, 0.52]
  g.userData.animate = (t, self) =>
    (self.rotation.z = 0.23 * Math.sin(3 * t) + 0.085 * Math.sin(7 * t))
  cyl(0.22, 0.44, 0, 0, 0.02, alu, 32)
  cyl(0.08, 0.46, 0, 0, 0.02, chrome, 24)
  const tip = [-Math.sin(sweep) * 1.75, Math.cos(sweep) * 1.75]
  for (const z of [-0.14, 0.03, 0.2]) {
    const arm = b(0.18, 1.0, 0.02, tip[0] * 0.3, tip[1] * 0.3, z, alu)
    arm.rotation.z = sweep
    const flex = b(0.07, 0.85, 0.01, tip[0] * 0.75, tip[1] * 0.75, z, steel)
    flex.rotation.z = sweep
    for (const d of z === 0.03 ? [-1, 1] : [z < 0 ? 1 : -1])
      b(0.06, 0.08, 0.02, tip[0], tip[1], z + d * 0.02, ceramic)
  }
  const coil = ring(0.2, 0.045, Math.sin(sweep) * 0.5, -Math.cos(sweep) * 0.5, 0.02, copper)
  coil.scale.set(1.2, 1, 0.6)
  b(0.5, 0.03, 0.12, 0.35, 0.05, 0.02, brass)
  part(
    'VCM magnet',
    'Neodymium magnets above and below the coil turn current into precise arm movement.',
    [0, 0, 1.4],
  )
  g.userData.interval = [0.2, 0.55]
  b(0.95, 0.65, 0.05, pivot[0], pivot[1] - 0.48, 0.15, steel, 0.02)
  b(0.8, 0.5, 0.05, pivot[0], pivot[1] - 0.48, 0.1, dark)
  b(0.95, 0.65, 0.05, pivot[0], pivot[1] - 0.48, -0.22, steel, 0.02)
  part(
    'Platter clamp',
    'The clamp holds the disk stack against the spindle hub.',
    [0, 0, 1.75],
    1,
  )
  g.position.set(...spindle, 0)
  g.userData.interval = [0.3, 0.62]
  cyl(0.34, 0.04, 0, 0, 0.17, steel)
  around(6, 0.25, (x, y) => bolt(x, y, 0.18, 0.4))
  part(
    'Upper platter',
    'Glass-ceramic substrate with a cobalt-alloy recording layer on both faces.',
    [0, 0, 1.2],
    1,
  )
  g.position.set(...spindle, 0)
  g.userData.interval = [0.42, 0.8]
  tube(0.23, 1.26, 0.05, 0.12, chrome)
  tube(0.23, 0.32, 0.12, 0.035, alu)
  part(
    'Lower platter',
    'The second disk doubles capacity. Heads read both of its faces.',
    [0, 0, 0.65],
    1,
  )
  g.position.set(...spindle, 0)
  g.userData.interval = [0.55, 0.95]
  tube(0.23, 1.26, 0.05, -0.06, chrome)
  part(
    'Spindle motor',
    'A fluid-bearing motor spins the stack at 7,200 rpm.',
    [0, 0, 0],
    1,
  )
  g.position.set(...spindle, 0)
  cyl(0.225, 0.42, 0, 0, -0.05, alu)
  tube(0.225, 0.36, 0.04, -0.1, alu)
  part(
    'Drive chassis',
    'A die-cast aluminium base holds the motor, head stack and connector.',
  )
  b(2.85, 3.91, 0.1, 0, 0, -0.3, alu, 0.04)
  for (const s of [-1, 1]) {
    b(0.1, 3.91, 0.55, s * 1.375, 0, -0.05, alu, 0.02)
    b(2.85, 0.1, 0.55, 0, s * 1.905, -0.05, alu, 0.02)
  }
  b(1.3, 0.14, 0.2, 0.3, -1.99, -0.2, black)
  fuse(() => {
    for (let k = 0; k < 15; k++) b(0.04, 0.02, 0.1, -0.25 + 0.075 * k, -2.04, -0.2, gold)
  })
  cyl(0.3, 0.02, 0, 0.51, -0.245, dark)
  part(
    'Controller board',
    'The board under the drive runs the motor, servo and cache.',
    [0, 0, -1.5],
  )
  g.userData.interval = [0.3, 0.75]
  b(2.4, 2.1, 0.04, 0, -0.8, -0.4, pcb)
  b(0.5, 0.5, 0.05, -0.5, -0.6, -0.445, black)
  b(0.35, 0.6, 0.05, 0.4, -0.7, -0.445, black)
  b(0.25, 0.25, 0.04, 0.4, -1.4, -0.44, dark)
}
function gearbox() {
  // Sun 12, planets 18, ring 48 teeth: (12 + 48) / 3 planets meshes evenly.
  const Ps = (2 * pi) / 12,
    Pp = (2 * pi) / 18,
    Pr = (2 * pi) / 48,
    orbit = 1.5
  const drive = (t) => t * 2.2
  part(
    'Ring gear',
    'The internal-toothed ring is machined into the housing and never turns.',
  )
  const ringShape = new T.Shape()
  ringShape.absarc(0, 0, 2.85, 0, 2 * pi, false)
  ringShape.holes.push(new T.Path(teeth(48, 2.4, 0.18, true)))
  around(6, 2.65, (x, y) => hole(ringShape, x, y, 0.07), pi / 6)
  plate(ringShape, 0.6, 0, alu).rotation.z = -0.325 * Pr
  tube(2.45, 2.85, 0.4, -0.5, alu)
  fuse(() =>
    around(36, 2.9, (x, y, a) => (b(0.12, 0.08, 0.9, x, y, -0.25, alu).rotation.z = a)),
  )
  part(
    'Sun gear',
    'The input shaft drives the central sun gear, which turns all three planets.',
    [0, 0, 1.7],
  )
  g.userData.interval = [0.3, 0.65]
  g.userData.animate = (t, self) => (self.rotation.z = drive(t))
  gear(12, 0.6, 0.18, 0.5, 0, 0, steel).rotation.z = -0.325 * Ps
  cyl(0.14, 1.7, 0, 0, 0.95, steel)
  b(0.06, 0.05, 0.5, 0, 0.15, 1.5, dark)
  part(
    'Planet gears',
    'Three planets roll between the sun and the ring, sharing the load.',
    [0, 0, 0.95],
  )
  g.userData.interval = [0.4, 0.8]
  const planets = []
  for (let k = 0; k < 3; k++) {
    const a = (2 * pi * k) / 3,
      x = orbit * Math.cos(a),
      y = orbit * Math.sin(a)
    const p = gear(18, 0.9, 0.18, 0.48, 0.2, 0, brass, x, y)
    p.userData.phase = pi - 0.825 * Pp + (a * 30) / 18
    p.rotation.z = p.userData.phase
    planets.push(p)
    tube(0.12, 0.2, 0.48, 0, steel, x, y)
  }
  g.userData.animate = (t, self) => {
    const s = drive(t),
      c = s * 0.2
    self.rotation.z = c
    for (const p of planets) p.rotation.z = p.userData.phase - ((s - c) * 12) / 18
  }
  part(
    'Planet carrier',
    'Pins on the carrier hold the planets. It turns at one fifth of input speed for a 5:1 reduction.',
    [0, 0, -1.6],
  )
  g.userData.interval = [0.4, 0.85]
  g.userData.animate = (t, self) => (self.rotation.z = drive(t) * 0.2)
  cyl(1.95, 0.15, 0, 0, -0.45)
  around(3, orbit, (x, y) => cyl(0.12, 0.65, x, y, -0.05, chrome, 32))
  around(3, 1.2, (x, y) => cyl(0.25, 0.16, x, y, -0.45, dark, 32), pi / 3)
  cyl(0.2, 1.5, 0, 0, -1.2, steel)
  b(0.08, 0.06, 0.6, 0, 0.21, -1.6, dark)
  part(
    'Input cover',
    'The front cover carries the input bearing and seals the gear oil in.',
    [0, 0, 2.7],
  )
  g.userData.interval = [0.1, 0.45]
  const lid = new T.Shape()
  lid.absarc(0, 0, 2.85, 0, 2 * pi, false)
  hole(lid, 0, 0, 0.25)
  around(6, 2.65, (x, y) => hole(lid, x, y, 0.07), pi / 6)
  plate(lid, 0.12, 0.36, alu)
  tube(0.25, 0.55, 0.25, 0.55, alu)
  tube(0.15, 0.3, 0.16, 0.55, chrome)
  part(
    'Output cover',
    'The rear cover locates the output bearing and mounting flange.',
    [0, 0, -2.9],
  )
  g.userData.interval = [0.05, 0.45]
  const back = new T.Shape()
  back.absarc(0, 0, 2.85, 0, 2 * pi, false)
  hole(back, 0, 0, 0.22)
  around(6, 2.65, (x, y) => hole(back, x, y, 0.07), pi / 6)
  plate(back, 0.12, -0.76, alu)
  tube(0.22, 0.6, 0.3, -0.95, alu)
  tube(0.2, 0.34, 0.2, -0.95, chrome)
  part(
    'Cover bolts',
    'Six socket-head bolts clamp both covers to the ring housing.',
    [0, 0, 3.8],
  )
  g.userData.interval = [0, 0.3]
  around(
    6,
    2.65,
    (x, y) => {
      cyl(0.05, 1.25, x, y, -0.2, steel, 16)
      cyl(0.1, 0.1, x, y, 0.47, dark, 24)
      cyl(0.045, 0.02, x, y, 0.52, black, 6)
    },
    pi / 6,
  )
}
function keyswitch() {
  const press = (t) => 0.38 * (0.5 - 0.5 * Math.cos(t * 5))
  part(
    'Keycap',
    'A sculpted PBT cap. Its cross-shaped socket presses onto the stem.',
    [0, 4.1, 0],
  )
  g.userData.interval = [0, 0.45]
  g.userData.animate = (t, self) => (self.position.y -= press(t))
  b(3.6, 0.6, 3.6, 0, 1.95, 0, plastic, 0.2)
  b(2.9, 0.35, 2.9, 0, 2.4, 0, plastic, 0.25)
  b(0.6, 0.02, 0.1, 0, 2.58, 0.6, black)
  cyl(0.42, 0.55, 0, 1.4, 0, plastic, 32).rotation.x = 0
  part(
    'Stem',
    'The cross-shaped stem slides in the housing. Its rear leg spreads the contact leaves when pressed.',
    [0, 3.2, 0],
  )
  g.userData.interval = [0.15, 0.6]
  g.userData.animate = (t, self) => (self.position.y -= press(t))
  b(0.9, 0.6, 1.2, 0, 0.55, 0, red, 0.05)
  b(0.42, 0.75, 0.13, 0, 1.2, 0, red)
  b(0.13, 0.75, 0.42, 0, 1.2, 0, red)
  for (const s of [-1, 1]) b(0.12, 0.9, 0.3, s * 0.45, 0.35, 0, red)
  b(0.3, 0.55, 0.12, 0, 0.2, -0.65, red)
  part(
    'Top housing',
    'The clear upper shell guides the stem and lets an LED shine through.',
    [0, 2.05, 0],
  )
  g.userData.interval = [0.1, 0.5]
  for (const s of [-1, 1]) {
    b(3.1, 0.1, 1.0, 0, 0.85, s * 1.05, clear)
    b(1.0, 0.1, 1.1, s * 1.05, 0.85, 0, clear)
    b(3.1, 0.8, 0.1, 0, 0.45, s * 1.5, clear)
    b(0.1, 0.8, 3.1, s * 1.5, 0.45, 0, clear)
    b(0.3, 0.3, 0.12, s * 1.6, 0.35, 0, clear)
  }
  part(
    'Spring',
    'A steel coil returns the stem. Its stiffness sets how heavy the key feels.',
    [0, 0.9, 0],
  )
  g.userData.interval = [0.35, 0.8]
  const coil = spring(0.28, 0.03, 9, 1.55, 0, -0.55, 0)
  g.userData.animate = (t) => (coil.scale.y = (1.55 - press(t)) / 1.55)
  part(
    'Contact leaves',
    'Two gold-plated leaves touch to close the circuit when the stem leg moves aside.',
    [0, 0.7, -1.7],
  )
  g.userData.interval = [0.5, 0.95]
  b(0.7, 0.75, 0.03, -0.25, -0.2, -0.95, gold)
  b(0.5, 0.7, 0.03, 0.3, -0.2, -0.82, gold).rotation.y = 0.35
  for (const x of [-0.25, 0.4]) b(0.08, 0.6, 0.03, x, -0.85, -0.95, gold)
  part(
    'Bottom housing',
    'The base holds the centre post, PCB pins and contact slot.',
  )
  b(3.1, 0.9, 3.1, 0, -0.45, 0, black, 0.08)
  cyl(0.4, 0.55, 0, -1.15, 0, black, 32).rotation.x = 0
  for (const [x, z] of [
    [-1.1, 0],
    [1.1, 0],
  ])
    cyl(0.16, 0.45, x, -1.1, z, black, 24).rotation.x = 0
  for (const [x, z] of [
    [-0.75, -0.95],
    [0.5, -1.2],
  ])
    cyl(0.06, 0.65, x, -1.2, z, copper, 16).rotation.x = 0
  part(
    'PCB',
    'The switch pins solder into plated holes on the keyboard circuit board.',
  )
  b(5, 0.15, 5, 0, -1.6, 0, pcb)
  for (const [x, z] of [
    [-0.75, -0.95],
    [0.5, -1.2],
  ])
    cyl(0.16, 0.02, x, -1.52, z, gold, 24).rotation.x = 0
}
function turbofan() {
  part(
    'Fan',
    'Twenty-two wide-chord titanium blades move most of the air, which bypasses the core and makes most of the thrust.',
    [0, 0, 2.9],
    1,
  )
  g.userData.interval = [0.2, 0.6]
  lathe(
    [
      [0.001, 0.78],
      [0.2, 0.68],
      [0.36, 0.42],
      [0.46, 0.12],
      [0.48, 0],
    ],
    0,
    0,
    1.55,
    steel,
  )
  tube(0.3, 0.48, 0.3, 1.45, steel)
  fuse(() =>
    around(22, 1.02, (x, y, a) =>
      blade(1.14, 0.03, 0.5, 1.05, 0.45, x, y, 1.6, a, titanium, 1.2),
    ),
  )
  part(
    'Inlet cowl',
    'The smooth lip slows incoming air evenly before it reaches the fan.',
    [0, 0, 4.4],
  )
  g.userData.interval = [0, 0.4]
  lathe(
    [
      [1.68, 0],
      [1.66, 0.4],
      [1.7, 0.85],
      [1.82, 1.02],
      [1.95, 0.95],
      [2.0, 0.6],
      [1.98, 0],
    ],
    0,
    0,
    2.05,
    plastic,
    96,
  )
  ring(1.83, 0.02, 0, 0, 3.05, chrome)
  part(
    'Fan case',
    'A containment ring around the fan, with outlet guide vanes that straighten the bypass flow.',
  )
  tube(1.63, 1.98, 1.1, 1.5, plastic)
  tube(0.78, 0.9, 0.5, 0.95, steel)
  fuse(() =>
    around(30, 1.26, (x, y, a) => {
      b(0.74, 0.04, 0.2, x, y, 0.95, alu).rotation.set(0.35, 0, a, 'ZXY')
    }),
  )
  part(
    'Upper cowl',
    'The hinged upper half of the bypass duct swings open for core access.',
    [0, 2.6, 0],
  )
  g.userData.interval = [0, 0.45]
  for (const [inner, outer, len, z, c] of [
    [1.7, 1.98, 2.4, -0.25, plastic],
    [0.92, 1.0, 2.6, -1.1, alu],
  ]) {
    const half = new T.Shape()
    half.absarc(0, 0, outer, 0, pi, false)
    half.absarc(0, 0, inner, pi, 0, true)
    plate(half, len, z, c)
  }
  part(
    'Lower cowl',
    'The lower half of the bypass duct, mirrored on the opposite hinge line.',
    [0, -2.6, 0],
  )
  g.userData.interval = [0, 0.45]
  for (const [inner, outer, len, z, c] of [
    [1.7, 1.98, 2.4, -0.25, plastic],
    [0.92, 1.0, 2.6, -1.1, alu],
  ]) {
    const half = new T.Shape()
    half.absarc(0, 0, outer, pi, 2 * pi, false)
    half.absarc(0, 0, inner, 2 * pi, pi, true)
    plate(half, len, z, c)
  }
  part(
    'Booster',
    'Three low-pressure compressor stages ride on the fan shaft and start squeezing the core air.',
    [0, 0, 1.6],
    1,
  )
  g.userData.interval = [0.4, 0.8]
  tube(0.3, 0.45, 0.8, 0.5, steel)
  fuse(() => {
    for (const z of [0.75, 0.5, 0.25])
      around(30, 0.62, (x, y, a) => blade(0.32, 0.02, 0.12, 0.8, 0.5, x, y, z, a, titanium))
  })
  part(
    'HP compressor',
    'Six high-pressure stages raise the pressure around 15 times before combustion.',
    [0, 0, 0],
    1.6,
  )
  lathe(
    [
      [0.42, 0.05],
      [0.36, -1.0],
    ],
    0,
    0,
    0,
    steel,
  )
  fuse(() => {
    for (let k = 0; k < 6; k++) {
      const z = -0.05 - k * 0.17,
        r = 0.6 - k * 0.025
      around(36, r * 0.92, (x, y, a) =>
        blade(0.36 - k * 0.025, 0.015, 0.09, 0.75, 0.5, x, y, z, a, titanium),
      )
    }
  })
  part(
    'Combustor',
    'An annular liner where fuel from sixteen nozzles burns with the compressed air.',
  )
  lathe(
    [
      [0.45, -1.1],
      [0.42, -1.4],
      [0.46, -1.7],
      [0.7, -1.7],
      [0.74, -1.4],
      [0.7, -1.1],
    ],
    0,
    0,
    0,
    brass,
  )
  fuse(() =>
    around(16, 0.58, (x, y) => {
      cyl(0.03, 0.2, x, y, -1.05, copper, 12)
      sphere(0.045, x, y, -1.15, steel, 10)
    }),
  )
  part(
    'HP turbine',
    'Two single-crystal turbine stages take energy from the hot gas to drive the compressor.',
    [0, 0, -1.4],
    1.6,
  )
  g.userData.interval = [0.4, 0.8]
  fuse(() => {
    for (const z of [-1.8, -1.95]) {
      cyl(0.4, 0.08, 0, 0, z, steel)
      around(40, 0.52, (x, y, a) => blade(0.24, 0.02, 0.08, -0.9, -0.6, x, y, z, a, gold, 0.9))
    }
  })
  part(
    'LP turbine',
    'Four low-pressure stages turn the fan through the inner shaft.',
    [0, 0, -2.5],
    1,
  )
  g.userData.interval = [0.25, 0.65]
  fuse(() => {
    for (let k = 0; k < 4; k++) {
      const z = -2.15 - k * 0.15,
        r = 0.6 + k * 0.05
      cyl(0.42, 0.06, 0, 0, z, steel)
      around(44, r, (x, y, a) =>
        blade(0.3 + k * 0.06, 0.015, 0.09, -0.85, -0.5, x, y, z, a, titanium, 0.9),
      )
    }
  })
  part(
    'Exhaust',
    'The nozzle and centre plug shape the core exhaust as it leaves the engine.',
    [0, 0, -3.9],
  )
  g.userData.interval = [0, 0.4]
  lathe(
    [
      [1.0, -2.65],
      [0.98, -3.1],
      [0.86, -3.6],
    ],
    0,
    0,
    0,
    titanium,
  )
  lathe(
    [
      [0.45, -2.65],
      [0.4, -3.1],
      [0.22, -3.6],
      [0.001, -3.9],
    ],
    0,
    0,
    0,
    titanium,
  )
  part(
    'Main shaft',
    'Concentric shafts link the fan to the LP turbine and the compressor to the HP turbine.',
    [0, 0, 0],
    1,
  )
  cyl(0.12, 5.4, 0, 0, -1.1, steel)
}
export const models = [
  ['Electric Motor', motor, 'Run motor'],
  ['Smartphone', phone],
  [
    'Digital Camera',
    camera,
    'Zoom lens',
    { view: [1.2, 0.55, 0.85], turn: 0.2, spread: 0.9 },
  ],
  ['Cooling Fan', fan, 'Run fan'],
  ['Smartwatch', watch, 'Run watch'],
  ['Processor', chip, undefined, { flat: true, view: [0.8, 0.8, 1], spread: 1.05 }],
  ['Speaker', speaker, 'Pulse cones'],
  ['Circuit Board', board],
  ['Drone', drone, 'Run rotors', { flat: true, view: [0.7, 0.95, 1], spread: 0.55 }],
  ['Hard Drive', drive, 'Spin disk', { flat: true, view: [0.65, 0.85, 1], spread: 0.8 }],
  [
    'Turbofan Engine',
    turbofan,
    'Spool up',
    { view: [1.25, 0.5, 0.75], turn: 0.25, spread: 0.75 },
  ],
  [
    'Planetary Gearbox',
    gearbox,
    'Run gearbox',
    { view: [1, 0.75, 0.85], turn: 0.3, spread: 0.7 },
  ],
  ['Mechanical Switch', keyswitch, 'Press key', { view: [0.75, 0.55, 1], spread: 0.95 }],
]
export function build(fn) {
  root = new T.Group()
  fn()
  return root
}
