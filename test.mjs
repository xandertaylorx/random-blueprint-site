import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({ server: { port: 0 } })
await server.listen()
let browser
try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(server.resolvedUrls.local[0])
  const click = async (s) => p.locator(s).first().click({ timeout: 12000 })
  await click('#explode')
  await p.waitForTimeout(1200)
  await click('#solid')
  await p.waitForFunction(
    () => Number(document.querySelector('.sweep').style.opacity) > 0.1,
  )
  await click('#play')
  assert.equal(await p.getAttribute('#play', 'aria-pressed'), 'true')
  await click('.tag:nth-child(6)')
  assert.equal(await p.innerText('aside h2'), 'Rotor')
  await click('aside button')
  await click('#all')
  await click('.catalog .card:nth-child(2)')
  assert.equal(await p.innerText('h1'), 'Smartphone')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await click('#solid')
  await p.waitForTimeout(150)
  assert.equal(
    await p.locator('.sweep').evaluate((el) => el.style.opacity),
    '0',
  )
  await click('#blue')
  await click('#explode')
  await p.locator('#scrub input').fill('52')
  await p.waitForFunction(
    () => document.querySelector('#scrub output').value === '52%',
  )
  await click('#parts')
  assert.equal(await p.locator('.parts-list button').count(), 10)
  await p.getByRole('button', { name: 'Charging coil', exact: true }).click()
  assert.equal(await p.innerText('aside h2'), 'Charging coil')
  await click('aside button')
  await click('#explode')
  await p.waitForFunction(
    () => document.querySelector('#scrub output').value === '0%',
  )
  const glb = await p.evaluate(async () => {
    const { GLTFExporter } =
      await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
    const { Mesh, Group, BoxGeometry, MeshStandardMaterial } =
      await import('/node_modules/.vite/deps/three.js')
    let group = new Group()
    for (let x of [-1, 1]) {
      let m = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
      m.position.x = x
      group.add(m)
    }
    return Array.from(
      new Uint8Array(
        await new GLTFExporter().parseAsync(group, { binary: true }),
      ),
    )
  })
  for (let [ext, data] of [
    ['obj', 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3'],
    [
      'stl',
      'solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid test',
    ],
    ['glb', glb],
  ]) {
    await click('#upload')
    await p.locator('input[type=file]').setInputFiles({
      name: 'sample-' + ext + '.' + ext,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(data),
    })
    await p.locator('dialog').waitFor({ state: 'hidden', timeout: 7000 })
    assert.equal(await p.innerText('h1'), 'sample-' + ext)
    assert.equal(await p.isEnabled('#explode'), ext === 'glb')
  }
  assert.deepEqual(errors, [])
  console.log(
    'Assembly, inspection, model selection and three upload formats passed.',
  )
} finally {
  await browser?.close()
  await server.close()
}
