async function fetchPiece([name, length]) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 60000)
    try {
      const response = await fetch('./' + name, {signal:controller.signal})
      if (!response.ok) throw new Error(name + ' returned ' + response.status)
      const buffer = await response.arrayBuffer()
      if (buffer.byteLength !== length) throw new Error('Incomplete ' + name)
      return buffer
    } catch (error) {
      if (attempt === 2) throw error
    } finally {
      clearTimeout(timeout)
    }
  }
}

export async function scan(loader, name, progress) {
  const parts = __SCAN_PARTS__[name]
  if (!parts) return loader.loadAsync('./scans/' + name + '.jpg')
  const buffers = new Array(parts.length)
  let cursor = 0
  async function download() {
    while (cursor < parts.length) {
      const index = cursor++
      buffers[index] = await fetchPiece(parts[index])
      progress(0.9 / parts.length)
    }
  }
  await Promise.all([download(), download()])
  const url = URL.createObjectURL(new Blob(buffers, {type:'image/jpeg'}))
  try {
    return await loader.loadAsync(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}
