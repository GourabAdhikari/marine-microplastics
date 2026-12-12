import * as T from "three";
import { cellPosition } from "./science.js";

// Bin snapshots on the model grid. A 5×5 binomial filter smooths sampling noise;
// the map wraps at the date line. This display layer never enters inference.
export function densityMap() {
  const bins = new Float32Array(64800),
    temp = bins.slice(),
    pixels = new Uint8Array(64800);
  const texture = new T.DataTexture(pixels, 360, 180, T.RedFormat);
  texture.wrapS = T.RepeatWrapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  let previous;
  function update(frame) {
    if (!frame || previous === frame) return;
    previous = frame;
    bins.fill(0);
    for (let i = 0; i < frame.length; i += 2) {
      const x = Math.floor((frame[i] * 360) / 65535) % 360,
        y = Math.min(179, Math.floor((frame[i + 1] * 180) / 65535));
      bins[y * 360 + x]++;
    }
    for (let i = 0; i < bins.length; i++) {
      const x = i % 360,
        row = i - x;
      temp[i] =
        (bins[row + ((x + 358) % 360)] +
          4 * bins[row + ((x + 359) % 360)] +
          6 * bins[i] +
          4 * bins[row + ((x + 1) % 360)] +
          bins[row + ((x + 2) % 360)]) /
        16;
    }
    for (let i = 0; i < bins.length; i++) {
      const v =
        ((temp[i - 720] || 0) +
          4 * (temp[i - 360] || 0) +
          6 * temp[i] +
          4 * (temp[i + 360] || 0) +
          (temp[i + 720] || 0)) /
        16;
      pixels[i] = Math.min(
        255,
        Math.round((255 * Math.log1p(v)) / Math.log(41)),
      );
    }
    texture.needsUpdate = true;
  }
  return { texture, update };
}
// Integrate short paths along local u/v vectors. Phase is illustrative, not calendar time.
export function streamlines(grid) {
  const positions = [],
    speed = [],
    phase = [];
  let seed = 51;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const unit = (x, y) =>
    new T.Vector3().setFromSphericalCoords(
      1.002,
      ((90 - y) * Math.PI) / 180,
      ((90 + x) * Math.PI) / 180,
    );
  for (let j = 0; j < 11000; j++) {
    let [x, y] = cellPosition(Math.floor(rand() * 64800));
    x += rand() - 0.5;
    y += rand() - 0.5;
    let p = unit(x, y);
    const offset = rand();
    for (let i = 0; i < 18; i++) {
      const k = 4 * (Math.floor(y + 90) * 360 + Math.floor(x + 180)),
        u = grid[k],
        v = grid[k + 1],
        s = Math.hypot(u, v);
      if (!grid[k + 3] || s < 0.01 || Math.abs(x) >= 180) break;
      const scale = 0.36 / (0.04 + s);
      x += (scale * u) / Math.max(0.28, Math.cos((y * Math.PI) / 180));
      y += scale * v;
      if (
        Math.abs(x) >= 180 ||
        !grid[4 * (Math.floor(y + 90) * 360 + Math.floor(x + 180)) + 3]
      )
        break;
      const q = unit(x, y);
      positions.push(...p.toArray(), ...q.toArray());
      speed.push(s, s);
      phase.push(offset + i / 18, offset + (i + 1) / 18);
      p = q;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("speed", new T.Float32BufferAttribute(speed, 1));
  geometry.setAttribute("phase", new T.Float32BufferAttribute(phase, 1));
  return new T.LineSegments(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, rate: { value: 1 } },
      vertexShader: `attribute float speed,phase; varying float s,p;uniform float rate;
 void main(){s=min(1.,speed*rate/.27);p=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float s,p;uniform float clock,rate;void main(){float wave=fract(p-clock*rate);float alpha=pow(wave,3.)*smoothstep(0.,.08,1.-wave);gl_FragColor=vec4(mix(vec3(.12,.66,1.),vec3(.74,1.,.99),s),.08+alpha*.9);}`,
    }),
  );
}
