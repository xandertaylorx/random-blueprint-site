import { Spherical, MathUtils } from 'three'

export const reduced = globalThis.matchMedia?.(
  '(prefers-reduced-motion: reduce)',
) ?? { matches: false }
export const ease = (t) => MathUtils.smootherstep(t, 0, 1)

// Preserve the viewing direction across the azimuth seam when returning home.
export function cameraMotion(camera, controls) {
  let flight, zoom
  function pose() {
    const target = controls.target.clone()
    const angle = new Spherical().setFromVector3(
      camera.position.clone().sub(target),
    )
    return { target, angle, span: (camera.top - camera.bottom) / camera.zoom }
  }
  function move(from, duration = 0.68) {
    zoom = null
    flight = null
    if (reduced.matches) return
    const to = pose()
    const delta = to.angle.theta - from.angle.theta
    from.angle.theta =
      to.angle.theta - Math.atan2(Math.sin(delta), Math.cos(delta))
    flight = { from, to, duration, time: 0 }
    update(0)
  }
  function intro() {
    const start = pose()
    start.angle.theta -= 0.48
    start.angle.phi += 0.11
    start.span *= 1.19
    move(start, 0.85)
  }
  function magnify(factor) {
    flight = null
    const end = MathUtils.clamp(
      (zoom?.end ?? camera.zoom) * factor,
      controls.minZoom,
      controls.maxZoom,
    )
    if (reduced.matches) {
      camera.zoom = end
      return
    }
    zoom = { start: camera.zoom, end, time: 0 }
  }
  function update(dt) {
    if (zoom) {
      const t = Math.min(1, (zoom.time += dt) / 0.28)
      camera.zoom = MathUtils.lerp(zoom.start, zoom.end, 1 - (1 - t) ** 3)
      if (t === 1) zoom = null
    }
    if (!flight) return
    const { from, to, duration } = flight
    const t = reduced.matches ? 1 : Math.min(1, (flight.time += dt) / duration)
    const k = 1 - (1 - t) ** 4 * (1 + 4 * t)
    controls.target.lerpVectors(from.target, to.target, k)
    camera.position
      .setFromSphericalCoords(
        30,
        MathUtils.lerp(from.angle.phi, to.angle.phi, k),
        MathUtils.lerp(from.angle.theta, to.angle.theta, k),
      )
      .add(controls.target)
    const span = from.span * (to.span / from.span) ** k
    const ratio = camera.right / (camera.top - camera.bottom),
      top = camera.top / (camera.top - camera.bottom)
    camera.left = -(camera.right = ratio * span)
    camera.top = top * span
    camera.bottom = camera.top - span
    if (t === 1) flight = null
  }
  function cancel() {
    flight = null
    zoom = null
  }
  controls.addEventListener('start', cancel)
  return { pose, move, intro, magnify, update, cancel }
}

// Stagger the outer covers before the internals. Running the same timeline
// backwards keeps each component on its original path when interrupted.
export function arrange(model, phase) {
  model.children.forEach((group) => {
    const { base, offset } = group.userData
    const [start, end] = group.userData.interval ?? [0, 1]
    const k = ease((phase - start) / (end - start))
    group.position.set(
      base.x + k * offset[0],
      base.y + k * offset[1],
      base.z + k * offset[2],
    )
  })
}

export function mechanisms(model, time) {
  for (const group of model.children) {
    const { spin, animate } = group.userData
    if (spin) group.rotation.z = -time * 3.7 * spin
    if (group.userData.radial) {
      const travel = group.position.y
      // Once clear of the keyway the loose key no longer rotates with the shaft.
      const seated = 1 - ease(travel / 0.4)
      group.rotation.z =
        Math.atan2(Math.sin(group.rotation.z), Math.cos(group.rotation.z)) *
        seated
      group.position.x = -travel * Math.sin(group.rotation.z)
      group.position.y = travel * Math.cos(group.rotation.z)
    }
    if (animate) animate(time, group)
  }
}
