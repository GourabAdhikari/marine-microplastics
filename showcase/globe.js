import * as T from "three";
import { densityMap, streamlines } from "./ocean.js";
import { planet, atmosphere } from "./planet.js";
import { count, gyres, nearest, cellPosition } from "./science.js";
const rad = Math.PI / 180,
  clamp = (n, l, h) => Math.min(h, Math.max(l, n));
const xyz = ([lon, lat]) =>
  new T.Vector3().setFromSphericalCoords(1, rad * (90 - lat), rad * (90 + lon));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export async function globe(canvas, select, probe) {
  const renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
    }),
    scene = new T.Scene(),
    world = new T.Group(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  scene.add(world);
  camera.position.z = 4;
  const loader = new T.TextureLoader(),
    fetchData = async (path, type = "json") => {
      const r = await fetch("./" + path);
      if (!r.ok) throw Error(path);
      return r[type]();
    };
  const [earth, flow, raw, samples, model, marble, weather] = await Promise.all(
    [
      loader.loadAsync("./earth.webp"),
      loader.loadAsync("./currents.webp"),
      fetchData("ocean.bin", "arrayBuffer"),
      fetchData("samples.json"),
      fetchData("physics.json"),
      loader.loadAsync("./marble.webp"),
      loader.loadAsync("./weather.webp"),
    ],
  );
  const grid = new Float32Array(raw),
    texels = new Uint8Array(64800 * 4);
  for (let i = 0; i < grid.length; i += 4) {
    texels[i] = Math.min(255, grid[i + 2] * 52.8);
    texels[i + 1] = Math.min(255, Math.hypot(grid[i], grid[i + 1]) * 950);
    texels[i + 2] = grid[i + 3] * 255;
    texels[i + 3] = 255;
  }
  const field = new T.DataTexture(texels, 360, 180);
  field.magFilter = field.minFilter = T.LinearFilter;
  field.wrapS = T.RepeatWrapping;
  field.needsUpdate = true;
  const density = [densityMap(), densityMap()],
    currents = streamlines(grid);
  world.add(currents);
  let experiment = { n: count, sources: [], compare: "" },
    split = false,
    drop = null;
  const uniforms = {
    live: { value: false },
    liveMap: { value: density[0].texture },
    earth: { value: earth },
    marble: { value: marble },
    weather: { value: weather },
    satellite: { value: true },
    flow: { value: flow },
    field: { value: field },
    currents: { value: true },
    heat: { value: false },
  };
  const sphere = planet(uniforms);
  scene.add(atmosphere());
  world.add(sphere);
  const ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  function dots(sites) {
    const geometry = new T.BufferGeometry(),
      n = sites ? samples.length : count;
    const start = sites
      ? new T.Float32BufferAttribute(
          samples.flatMap(([x, y]) => [x / 360 + 0.5, y / 180 + 0.5]),
          2,
        )
      : new T.Uint16BufferAttribute(new Uint16Array(count * 2), 2, true);
    geometry.setAttribute("startUV", start);
    geometry.setAttribute("endUV", sites ? start : start.clone());
    geometry.setAttribute(
      "detail",
      new T.Float32BufferAttribute(
        sites
          ? samples.map((s) => (s[14] ? 2 : s[7] > 0 ? 1 : 0))
          : new Float32Array(n),
        1,
      ),
    );
    geometry.setDrawRange(0, n);
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), 1.01);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        mixTime: { value: 0 },
        size: { value: 1 },
        field: { value: field },
        audit: { value: false },
        rate: { value: 1 },
      },
      vertexShader: `uniform float size,mixTime,rate;uniform sampler2D field;uniform bool audit;attribute vec2 startUV,endUV;attribute float detail;varying vec3 tint;void main(){
 vec2 delta=endUV-startUV;delta.x-=floor(delta.x+.5);vec2 uvp=startUV+mixTime*delta;
 vec2 xy=(uvp-.5)*vec2(6.2831853,3.14159265);vec3 p=vec3(cos(xy.x)*cos(xy.y),sin(xy.y),-sin(xy.x)*cos(xy.y));
 vec4 mv=modelViewMatrix*vec4(p*1.001,1.);gl_Position=projectionMatrix*mv;if(mv.z < -4.)gl_Position.x=3.;gl_PointSize=detail>.5&&size<4.?size*1.55:size;
 ${sites ? "tint=audit?(detail>1.5?vec3(1.,.55,.22):vec3(.22,.52,.68)):(detail>.5?vec3(.36,1.,.84):vec3(1.,.56,.28));" : "tint=detail>.5?(detail<1.5?vec3(1.,.62,.18):detail<2.5?vec3(.25,1.,.84):vec3(1.,.38,.81)):mix(vec3(1.,.84,.49),vec3(1.,.37,.14),texture2D(field,uvp).g*rate);"}
 }`,
      fragmentShader: `varying vec3 tint;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,1.-smoothstep(.15,1.,r));}`,
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    world.add(points);
    return points;
  }
  const particles = dots(false),
    comparison = dots(false),
    sites = dots(true),
    locations = samples.map(xyz);
  const marker = new T.Mesh(
    new T.RingGeometry(0.038, 0.051, 48),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      side: T.DoubleSide,
      transparent: true,
    }),
  );
  marker.renderOrder = 2;
  world.add(marker);
  const trackGeometry = new T.BufferGeometry(),
    path = new T.BufferAttribute(new Float32Array(366 * 3), 3);
  trackGeometry.setAttribute("position", path);
  trackGeometry.setDrawRange(0, 0);
  const trail = new T.Line(
    trackGeometry,
    new T.LineBasicMaterial({ color: 0xffffff, transparent: true }),
  );
  trail.frustumCulled = false;
  trail.renderOrder = 3;
  world.add(trail);
  const tracer = marker.clone();
  tracer.renderOrder = 4;
  world.add(tracer);
  let tracked = -1,
    trackedStep = -1,
    distance = 0;
  function framePosition(k, i) {
    const uv = frames[k].frame;
    return xyz([
      (uv[2 * i] / 65535) * 360 - 180,
      (uv[2 * i + 1] / 65535) * 180 - 90,
    ]);
  }
  function trace(k) {
    if (k === trackedStep) return;
    if (trackedStep < 0 || k < trackedStep) {
      distance = 0;
      trackedStep = -1;
    }
    for (let j = trackedStep + 1; j <= k; j++) {
      const p = framePosition(j, tracked);
      if (j) distance += 6371 * p.angleTo(framePosition(j - 1, tracked));
      path.setXYZ(j, 1.004 * p.x, 1.004 * p.y, 1.004 * p.z);
      tracer.position.copy(p).multiplyScalar(1.005);
      tracer.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p);
    }
    trackGeometry.setDrawRange(0, k + 1);
    path.needsUpdate = true;
    trackedStep = k;
    dirty = true;
  }
  const pins = gyres.map((g, i) => [
    canvas.parentNode.querySelector(`[data-pin="${i}"]`),
    xyz(g.slice(1)),
  ]);
  let lon = -34,
    lat = 17,
    zoom = 1,
    drag,
    mode = -1,
    chosen = -1,
    dirty = true,
    flight,
    previous = performance.now(),
    last = -1;
  function fly(x, y, z = 1) {
    flight = {
      x: lon + T.MathUtils.euclideanModulo(x - lon + 180, 360) - 180,
      y,
      z,
    };
    dirty = true;
  }
  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function view() {
    const w = canvas.clientWidth / (split ? 2 : 1),
      h = canvas.clientHeight,
      scale = Math.min(w, h) * (split ? 0.425 : 0.463) * zoom;
    camera.right = w / 2 / scale;
    camera.left = -camera.right;
    camera.top = h / 2 / scale;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    world.rotation.set(lat * rad, (-90 - lon) * rad, 0, "XYZ");
    particles.material.uniforms.size.value =
      ratio * clamp(scale / 133, 1.85, 5);
    sites.material.uniforms.size.value = ratio * 5;
    marker.scale.setScalar(1 / zoom);
    tracer.scale.setScalar(0.55 / zoom);
    const show = particles.visible;
    comparison.material.uniforms.size.value =
      particles.material.uniforms.size.value;
    comparison.material.uniforms.rate.value =
      experiment.compare === "current" ? 0.5 : 1;
    renderer.setScissorTest(split);
    for (let side = 0; side < (split ? 2 : 1); side++) {
      renderer.setViewport(side * w, 0, w, h);
      renderer.setScissor(side * w, 0, w, h);
      particles.visible = !side && show;
      comparison.visible = !!side && show;
      uniforms.liveMap.value = density[side].texture;
      currents.material.uniforms.rate.value =
        side && experiment.compare === "current" ? 0.5 : 1;
      renderer.render(scene, camera);
    }
    particles.visible = show;
    comparison.visible = false;
    renderer.setScissorTest(false);
    dirty = false;
    for (const [pin, pos] of pins) {
      const p = pos.clone().applyMatrix4(world.matrixWorld);
      pin.hidden =
        p.z < 0.1 || w / 2 + p.x * scale > w - 110 || w / 2 + p.x * scale < 10;
      pin.style.left = w / 2 + p.x * scale + "px";
      pin.style.top = h / 2 - p.y * scale + "px";
    }
  }
  function changeZoom(f) {
    flight = null;
    zoom = clamp(zoom * f, 0.7, 4);
    dirty = true;
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    changeZoom(Math.exp(-e.deltaY * 0.0015));
  };
  canvas.onpointerdown = (e) => {
    flight = null;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, lon, lat];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const k = 130 / (Math.min(canvas.clientWidth, canvas.clientHeight) * zoom);
    lon = drag[2] - (e.clientX - drag[0]) * k;
    lat = clamp(drag[3] + (e.clientY - drag[1]) * k, -89, 89);
    dirty = true;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const click = Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5;
    drag = null;
    if (!click) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((((e.clientX - rect.left) / rect.width) * (split ? 2 : 1)) % 1) * 2 -
          1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObject(sphere)[0];
    if (!hit) return;
    if (mode === 1) {
      probe(nearest(grid, hit.uv.x * 360 - 180, hit.uv.y * 180 - 90));
      return;
    }
    const pos = world.worldToLocal(hit.point);
    let best = Infinity,
      id = 0;
    if (mode === 0) {
      if (drop) {
        drop(nearest(grid, hit.uv.x * 360 - 180, hit.uv.y * 180 - 90));
        return;
      }
      if (!frames[displayed] || split) return;
      for (let i = 0; i < experiment.n; i++) {
        const d = framePosition(displayed, i).distanceToSquared(pos);
        if (d < best) {
          best = d;
          id = i;
        }
      }
      tracked = id;
      trackedStep = -1;
      return;
    }
    locations.forEach((p, i) => {
      const d = p.distanceToSquared(pos);
      if (d < best) {
        best = d;
        id = i;
      }
    });
    select(id);
  };
  const worker = new Worker(new URL("./drift.worker.js", import.meta.url), {
    type: "module",
  });
  let run = 0,
    frames = [],
    requested = 0,
    displayed = -1;
  worker.onmessage = ({ data }) => {
    if (data.run === run) frames[data.index] = data;
  };
  function restart(seed, options = experiment) {
    if (options.compare !== experiment.compare) fly(lon, lat, 1);
    experiment = options;
    run++;
    dirty = true;
    for (const points of [particles, comparison]) {
      const a = points.geometry.attributes.detail;
      const groups =
        points === comparison && experiment.compare === "uniform"
          ? 0
          : experiment.sources.length;
      for (let i = 0; i < experiment.n; i++)
        a.array[i] = groups ? 1 + (i % groups) : 0;
      a.needsUpdate = true;
      points.geometry.setDrawRange(0, experiment.n);
    }
    frames = [];
    last = -1;
    tracked = -1;
    trackedStep = -1;
    requested = 1;
    worker.postMessage({ grid, run, seed, ...experiment, target: 1 });
  }
  // Count tracers inside a 10-degree great-circle radius, not a gyre boundary.
  function regionalCount(snapshot, region) {
    snapshot.counts ??= {};
    if (region in snapshot.counts) return snapshot.counts[region];
    const [, x, y] = gyres[region],
      a = Math.sin(y * rad),
      b = Math.cos(y * rad),
      threshold = Math.cos(10 * rad);
    let total = 0;
    const uv = snapshot.frame;
    for (let i = 0; i < uv.length; i += 2) {
      const lat = (uv[i + 1] * 180) / 65535 - 90;
      if (Math.abs(lat - y) > 10) continue;
      const lon = (uv[i] * 360) / 65535 - 180;
      if (
        a * Math.sin(lat * rad) +
          b * Math.cos(lat * rad) * Math.cos((lon - x) * rad) >=
        threshold
      )
        total++;
    }
    return (snapshot.counts[region] = total);
  }
  restart(1);
  return {
    samples,
    grid,
    model,
    changeZoom,
    fly,
    restart,
    clearTrace() {
      tracked = -1;
      trackedStep = -1;
    },
    rotate(x, y) {
      flight = null;
      lon += x;
      lat = clamp(lat + y, -89, 89);
      dirty = true;
    },
    reset() {
      fly(
        ...(mode === 1
          ? cellPosition(chosen)
          : mode === 2
            ? samples[chosen].slice(0, 2)
            : [-34, 17]),
      );
    },
    update(
      page,
      index,
      time,
      layers,
      spin,
      audit,
      satellite,
      onDrop,
      playing,
      region,
    ) {
      drop = onDrop;
      split = !page && !!experiment.compare;
      const now = performance.now(),
        dt = Math.min(80, now - previous);
      previous = now;
      if (mode !== page || chosen !== index) {
        mode = page;
        chosen = index;
        if (mode) {
          const p = mode === 1 ? xyz(cellPosition(index)) : locations[index];
          marker.position.copy(p).multiplyScalar(1.003);
          marker.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p);
        }
        this.reset();
      }
      if (flight) {
        const f = reduced.matches ? 1 : 1 - Math.exp(-dt / 140);
        lon += (flight.x - lon) * f;
        lat += (flight.y - lat) * f;
        zoom += (flight.z - zoom) * f;
        if (
          Math.abs(flight.x - lon) +
            Math.abs(flight.y - lat) +
            Math.abs(flight.z - zoom) <
          0.001
        )
          flight = null;
        dirty = true;
      } else if (spin && !drag) this.rotate(dt * 0.004, 0);
      const target = Math.min(365, Math.floor(time) + 1);
      if (target !== requested) {
        requested = target;
        worker.postMessage({ target });
      }
      const available = Math.min(time, frames.length - 1),
        k = Math.floor(available);
      displayed = k;
      const showTrace = tracked >= 0 && k >= 0 && page === 0 && !split;
      const other = (i) =>
        experiment.compare === "year" ? frames[Math.min(73, i)] : frames[i]?.b;
      if (!page && k >= 0 && layers[4]) {
        density[0].update(frames[k].frame);
        if (split) density[1].update(other(k)?.frame);
      }
      if (!page && layers[1] && playing && !reduced.matches) {
        currents.material.uniforms.clock.value += dt * 0.00044;
        dirty = true;
      }
      if (showTrace) trace(k);
      if (k >= 0 && page === 0) {
        if (last !== k) {
          for (const points of split ? [particles, comparison] : [particles]) {
            const attrs = points.geometry.attributes;
            const get = points === particles ? (i) => frames[i] : other;
            for (const [attr, i] of [
              [attrs.startUV, k],
              [attrs.endUV, Math.min(365, k + 1)],
            ]) {
              attr.array.set((get(i) || get(k)).frame);
              attr.needsUpdate = true;
            }
          }
          last = frames[k + 1] || k === 365 ? k : -1;
          dirty = true;
        }
        const mix = particles.material.uniforms.mixTime;
        if (mix.value !== available - k) {
          mix.value = available - k;
          comparison.material.uniforms.mixTime.value = mix.value;
          dirty = true;
        }
      }
      for (const [obj, key, value] of [
        [trail, "visible", showTrace],
        [tracer, "visible", showTrace],
        [particles, "visible", !page && layers[0] && k >= 0],
        [sites, "visible", page === 2],
        [sites.material.uniforms.audit, "value", audit],
        [marker, "visible", !!page],
        [uniforms.satellite, "value", satellite],
        [uniforms.currents, "value", !page && layers[1]],
        [currents, "visible", !page && layers[1]],
        [uniforms.live, "value", !page && layers[4] && k >= 0],
        [
          uniforms.heat,
          "value",
          page === 1 || (!page && (layers[2] || (layers[4] && k >= 0))),
        ],
      ]) {
        if (obj[key] !== value) {
          obj[key] = value;
          dirty = true;
        }
      }
      if (dirty) view();
      const local =
        region !== "" && k >= 0 ? regionalCount(frames[k], region) : 0;
      return {
        local,
        step: k,
        tracked,
        distance,
        share: frames[k]?.share || 0,
        other: split ? other(k)?.share || 0 : 0,
        pending: k < Math.floor(time),
      };
    },
  };
}
