import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const pi = Math.PI,
  steel = 0xa2b7cb,
  dark = 0x293949,
  blue = 0x277996,
  copper = 0xd39051,
  glass = 0x152539
let root, g
function part(name, desc, offset = [0, 0, 0], spin = 0) {
  g = new T.Group()
  root.add(g)
  g.name = name
  g.userData = { desc, offset, spin }
  return g
}
function mesh(geo, x, y, z, c) {
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color: c, metalness: 0.36, roughness: 0.48 }),
  )
  m.position.set(x, y, z)
  g.add(m)
  return m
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
function camera() {
  part(
    'Camera body',
    'Holds the sensor and control electronics.',
    [0, 0, -0.65],
  )
  b(3.5, 2.08, 1, 0, 0, 0, dark, 0.13)
  b(0.68, 2.09, 0.6, 1.39, 0, 0.5, dark, 0.16)
  part('Viewfinder', 'Lets the photographer frame a shot.', [0, 0.68, 0])
  b(1.32, 0.53, 0.92, 0, 1.16, 0, dark, 0.11)
  b(0.72, 0.23, 0.08, 0, 1.17, 0.46)
  part('Mode dial', 'Selects the exposure mode.', [0, 0.85, 0])
  cyl(0.34, 0.22, 1.18, 1.14, 0, steel, 24).rotation.x = 0
  part('Lens', 'Focuses incoming light on the sensor.', [0, 0, 1.26])
  tube(0.68, 0.81, 0.72, 0.86, dark)
  cyl(0.679, 0.056, 0, 0, 0.67, glass)
  g.userData.interval = [0.39, 0.97]
  part(
    'Zoom barrel',
    'Extends along the optical axis as the zoom ring turns.',
    [0, 0, 2.35],
  )
  g.userData.interval = [0, 0.56]
  g.userData.animate = (t) => {
    const extension = 0.5 - 0.5 * Math.cos(2.35 * t)
    g.position.z += 0.62 * extension
    g.rotation.z = extension * 0.85
  }
  for (let i = 0; i < 8; i++)
    tube(
      0.818,
      i % 2 ? 0.89 : 0.94,
      0.18,
      0.59 + i * 0.18,
      i === 1 ? steel : dark,
    )
  around(
    56,
    0.91,
    (x, y, a) => (b(0.058, 0.045, 0.51, x, y, 1.28, dark).rotation.z = a),
  )
  cyl(0.78, 0.04, 0, 0, 1.97, glass)
  for (let i = 0; i < 4; i++) ring(0.47 + 0.09 * i, 0.02, 0, 0, 2)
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
function chip() {
  part(
    'Substrate',
    'Routes signals between the silicon and the board.',
    [0, 0, 0],
  )
  b(3, 3, 0.16, 0, 0, 0, blue, 0.05)
  part('Contacts', 'Provide power and data connections.', [0, 0, -0.7])
  for (let i = 0; i < 16; i++)
    for (let s of [-1, 1]) {
      b(0.095, 0.31, 0.19, i * 0.18 - 1.35, s * 1.56, 0, copper)
      b(0.31, 0.095, 0.19, s * 1.56, i * 0.18 - 1.35, 0, copper)
    }
  part('Silicon die', 'Contains the processor circuitry.', [0, 0, 0.46])
  b(1.5, 1.5, 0.12, 0, 0, 0.15, glass)
  g.userData.interval = [0.45, 1]
  part('Heat spreader', 'Conducts heat from the die to a cooler.', [0, 0, 1.12])
  g.userData.interval = [0, 0.64]
  b(2.4, 2.4, 0.19, 0, 0, 0.305, steel, 0.08)
  b(2.21, 2.21, 0.05, 0, 0, 0.4)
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
function drone() {
  part('Airframe', 'Supports four independent motors.', [0, 0, 0])

  b(1, 1.91, 0.57, 0, 0, 0, blue, 0.22)
  for (let s of [-1, 1]) b(0.22, 4.5, 0.23, 0, 0, 0, dark).rotation.z = s * 0.84
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      let x = 1.6 * s,
        y = 1.46 * t
      part(
        'Propeller ' + root.children.length,
        'Opposing pairs rotate in opposite directions to balance torque.',
        [0, 0, 1.04],
        s * t,
      )
      g.position.set(x, y, 0)
      g.userData.interval = [0, 0.57]
      b(2.42, 0.22, 0.12, 0, 0, 0.38, dark, 0.055).rotation.z = s * t * 0.46
      cyl(0.14, 0.18, 0, 0, 0.45)
    }
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      part(
        'Motor ' + (root.children.length - 4),
        'Each brushless motor is mounted directly beneath a propeller.',
        [0, 0, 0.5],
      )
      g.position.set(1.6 * s, 1.46 * t, 0)
      g.userData.interval = [0.45, 1]
      cyl(0.24, 0.198, 0, 0, 0.214, dark)
      cyl(0.084, 0.111, 0, 0, 0.368)
      around(10, 0.177, (x, y) => cyl(0.041, 0.036, x, y, 0.312, copper))
    }
}
function drive() {
  part('Drive chassis', 'Protects the magnetic storage assembly.', [0, 0, -1])
  b(2.85, 3.91, 0.53, 0, 0, 0, dark, 0.11)
  part(
    'Platter',
    'Stores information in magnetic regions on its surface.',
    [0, 0, 0.6],
    1,
  )
  g.position.y = 0.51
  g.userData.interval = [0.55, 1]
  tube(0.23, 1.26, 0.086, 0.34)
  part(
    'Spindle',
    'The spindle centres the platter on the motor.',
    [0, 0, -1],
    1,
  )
  g.position.y = 0.51
  cyl(0.227, 0.119, 0, 0, 0.324)
  part(
    'Platter clamp',
    'The clamp holds the disk against the spindle.',
    [0, 0, 1.39],
    1,
  )
  g.position.y = 0.51
  g.userData.interval = [0, 0.48]
  cyl(0.36, 0.1, 0, 0, 0.433, dark)
  around(6, 0.26, (x, y) => bolt(x, y, 0.52, 0.55))
  part(
    'Actuator arm',
    'Positions the read head over different tracks.',
    [0, 0, 1.81],
  )
  g.userData.interval = [0, 0.48]
  g.position.set(0.84, -1.2, 0)
  g.userData.animate = (t) =>
    (g.rotation.z = 0.23 * Math.sin(3 * t) + 0.085 * Math.sin(7 * t))
  cyl(0.34, 0.34, 0, 0, 0.43)
  b(0.19, 1.64, 0.12, -0.35, 0.68, 0.61).rotation.z = 0.47
}
export const models = [
  ['Electric Motor', motor, 'Run motor'],
  ['Smartphone', phone],
  ['Digital Camera', camera, 'Zoom lens'],
  ['Cooling Fan', fan, 'Run fan'],
  ['Smartwatch', watch, 'Run watch'],
  ['Processor', chip],
  ['Speaker', speaker, 'Pulse cones'],
  ['Circuit Board', board],
  ['Drone', drone, 'Run rotors'],
  ['Hard Drive', drive, 'Spin disk'],
]
export function build(fn) {
  root = new T.Group()
  fn()
  return root
}
