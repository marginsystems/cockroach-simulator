import {readFileSync} from 'node:fs'
import {defineConfig} from 'vite'

export default defineConfig(({command}) => {
  const pieces = []
  const manifest = {}
  for (const name of ['Diffuse', 'nor_gl', 'arm', 'london']) {
    const source = readFileSync(new URL('./scans/' + name + '.jpg', import.meta.url))
    const size = 896 * 1024
    manifest[name] = []
    for (let start = 0; start < source.length; start += size) {
      const data = source.subarray(start, start + size)
      const fileName = 'scans/' + name + '-' + start / size + '.bin'
      pieces.push({type:'asset',fileName,source:data})
      manifest[name].push([fileName,data.length])
    }
  }
  return {
    define: {__SCAN_PARTS__: JSON.stringify(command === 'build' ? manifest : {})},
    plugins: [{
      name:'crossing-scans',
      apply:'build',
      buildStart() {
        for (const piece of pieces) this.emitFile(piece)
      }
    }]
  }
})
