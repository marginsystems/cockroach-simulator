import * as T from 'three'

const width = 33, height = 9, depth = 33
const bytesPerGrid = width * height * depth * 4

export async function loadProbes(url) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Crossing probes unavailable')
  const data = await response.arrayBuffer()
  if (data.byteLength !== bytesPerGrid * 2) throw new Error('Unexpected crossing probe size')
  function grid(offset) {
    const texture = new T.Data3DTexture(
      new Uint8Array(data, offset, bytesPerGrid), width, height, depth
    )
    texture.minFilter = texture.magFilter = T.LinearFilter
    texture.needsUpdate = true
    return {value: texture}
  }
  return {streetDirection: grid(0), streetColor: grid(bytesPerGrid)}
}

export function lightActors(scene, probes) {
  const configured = new Set()
  scene.traverse(object => {
    if (!object.isSkinnedMesh && !object.isInstancedMesh && !object.userData.streetLight) return
    const material = object.material
    if (!material.isMeshStandardMaterial || configured.has(material)) return
    configured.add(material)
    const previous = material.onBeforeCompile
    const key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '|crossing-light'
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer)
      Object.assign(shader.uniforms, probes)
      shader.fragmentShader = `
        uniform highp sampler3D streetDirection;
        uniform highp sampler3D streetColor;
      ` + shader.fragmentShader.replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        vec3 worldPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 cell = (worldPoint - vec3(-2.0, 0.015, -7.5)) * vec3(8.0, 4.0, 4.0);
        vec3 uvw = (cell + 0.5) / vec3(33.0, 9.0, 33.0);
        vec4 field = texture(streetDirection, uvw);
        vec4 energy = texture(streetColor, uvw);
        vec3 incoming = field.xyz * 2.0 - 1.0;
        vec3 worldNormal = geometryNormal * mat3(viewMatrix);
        float cosine = max(dot(worldNormal, incoming), 0.0);
        float brightness = field.w * 2.0;
        vec3 tint = energy.rgb / max(dot(energy.rgb, vec3(0.2126,0.7152,0.0722)), 0.015);
        float visibility = smoothstep(0.09,1.1,brightness);
        reflectedLight.directDiffuse *= mix(0.32, 1.0, visibility);
        reflectedLight.directSpecular *= mix(0.48, 1.0, visibility);
        reflectedLight.indirectDiffuse = 0.72 * reflectedLight.indirectDiffuse +
          material.diffuseColor * (energy.a + 0.23 * cosine * brightness * tint);
      `)
    }
  })
}
