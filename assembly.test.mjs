import assert from 'node:assert/strict'
import { build, models } from './models.js'
import { arrange, mechanisms } from './motion.js'
for (const [name, create] of models) {
  const obj = build(create)
  const parts = {}
  for (const g of obj.children) {
    g.userData.base = g.position.clone()
    parts[g.name] = g
  }
  const z = (n) => parts[n].position.z
  for (let step = 0; step <= 200; step++) {
    const phase = 1 - Math.abs(step - 100) / 100
    arrange(obj, phase)
    mechanisms(obj, phase * 2)
    for (const g of obj.children) {
      assert.ok(
        g.position.toArray().every(Number.isFinite),
        name + ' ' + g.name,
      )
    }
    if (name === 'Electric Motor') {
      assert.equal(z('Drive shaft'), z('Rotor'))
      assert.equal(parts.Rotor.rotation.z, parts['Drive shaft'].rotation.z)
      assert.equal(z('Mounting feet'), 0)
      assert.ok(z('Fan cover') <= z('Cooling fan'))
      assert.ok(z('Cooling fan') <= z('Rear end shield'))
      assert.ok(z('Rear end shield') <= z('Rear bearing'))
      assert.ok(z('Shield bolts') >= z('End shield'))
      assert.ok(z('End shield') >= z('Front bearing'))
      assert.ok(z('Front bearing') >= z('Rotor'))
      if (z('Rotor') > 0.01)
        assert.ok(z('Front bearing') + 1.455 > z('Drive shaft') + 3.15)
      if (phase === 1) {
        assert.ok(z('Rotor') - 1.014 > 1.29)
        assert.ok(z('End shield') + 1.29 > z('Front bearing') + 1.645)
      }
    }
    if (name === 'Smartphone') {
      assert.ok(z('OLED display') <= z('Midframe'))
      assert.ok(z('Rear glass') >= z('Charging coil'))
      assert.ok(z('Charging coil') >= z('Battery'))
      assert.ok(z('Rear glass') >= z('Camera array'))
    }
    if (name === 'Cooling Fan') assert.equal(z('Hub'), z('Impeller'))
  }
  for (const g of obj.children)
    assert.ok(
      g.position.distanceTo(g.userData.base) < 1e-6,
      name + ' ' + g.name,
    )
}
console.log(
  models.length + ' assembly paths return to their original positions. Motor, fan and phone travel checks passed.',
)
