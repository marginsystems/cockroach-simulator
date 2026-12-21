import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'

test('the directional field covers the street, with both canopy shade and direct sun', () => {
  const bytes = readFileSync('public/crossing.bin')
  const count = 33 * 9 * 33
  assert.equal(bytes.length, count * 8)
  let darkest = 255, brightest = 0
  for (let z = 3; z <= 31; z++) {
    for (let y = 0; y < 9; y++) {
      for (let x = 6; x <= 26; x++) {
        const i = 4 * (x + 33 * (y + 9 * z))
        const strength = bytes[i + 3]
        assert.ok(strength > 0)
        const direction = Array.from(bytes.subarray(i,i+3), n => n/127.5 - 1)
        assert.ok(Math.abs(Math.hypot(...direction) - 1) < .008)
        const [r,g,b] = bytes.subarray(count*4 + i,count*4 + i + 3)
        assert.ok(Math.abs(.2126*r + .7152*g + .0722*b - strength) < 2)
        darkest = Math.min(darkest, strength)
        brightest = Math.max(brightest, strength)
      }
    }
  }
  assert.ok(brightest > darkest * 3)
})

for (const name of ['Diffuse','nor_gl','arm','london']) {
  test(name + ' scan reconstructs byte for byte after build', () => {
    const files = readdirSync('dist/scans').filter(f => f.startsWith(name+'-'))
    const parts = files.map((_,i) => readFileSync('dist/scans/'+name+'-'+i+'.bin'))
    assert.ok(parts.every(data => data.length <= 896*1024))
    assert.ok(Buffer.concat(parts).equals(readFileSync('scans/'+name+'.jpg')))
  })
}
