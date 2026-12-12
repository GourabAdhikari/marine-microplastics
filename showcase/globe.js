import * as T from "three";
const rad = Math.PI / 180,
  count = 80000;
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
export async function globe(canvas, select) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 4;
  const loader = new T.TextureLoader();
  const [earth, flow, tracks, samples] = await Promise.all([
    loader.loadAsync("./earth.webp"),
    loader.loadAsync("./currents.webp"),
    fetch("./tracks.bin")
      .then((r) => r.arrayBuffer())
      .then((b) => new Uint16Array(b)),
    fetch("./samples.json").then((r) => r.json()),
  ]);
  if (tracks.length !== 74 * count * 2) throw Error("Incomplete trajectories");
  const uniforms = {
    earth: { value: earth },
    flow: { value: flow },
    currents: { value: true },
  };
  const world = new T.Group();
  scene.add(world);
  const sphere = new T.Mesh(
    new T.SphereGeometry(1, 192, 128),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 v;varying vec3 n;void main(){v=uv;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v; varying vec3 n;uniform sampler2D earth,flow;uniform bool currents;
 void main(){vec3 col=texture2D(earth,v).rgb;
 if(currents) col+=texture2D(flow,v).r*vec3(.09,.48,.6);
 float edge=1.-max(0.,normalize(n).z);
 col*=.85+.22*n.y-.12*n.x;col+=vec3(.05,.42,.8)*pow(edge,3.)+vec3(.6,.8,1.)*pow(edge,15.);
 gl_FragColor=vec4(col,1.);}`,
    }),
  );
  world.add(sphere);
  const ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  function dots(geometry, sites) {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { mixTime: { value: 0 }, size: { value: 1 } },
      vertexShader: `uniform float size,mixTime;attribute vec2 startUV,endUV;void main(){
 vec2 delta=endUV-startUV; delta.x-=floor(delta.x+.5);
 vec2 xy=(startUV+mixTime*delta-.5)*vec2(6.2831853,3.14159265);
 vec3 p=vec3(cos(xy.x)*cos(xy.y),sin(xy.y),-sin(xy.x)*cos(xy.y));
 vec4 mv=modelViewMatrix*vec4(p*1.001,1.); gl_Position=projectionMatrix*mv; if(mv.z < -4.)gl_Position.x=3.;gl_PointSize=size;}`,
      fragmentShader: `void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(${sites ? "0.4,1.,.91" : "1.,.73,.32"},(1.-smoothstep(.18,1.,r))*${sites ? "1." : ".93"});}`,
    });
    geometry.boundingSphere = new T.Sphere(new T.Vector3(), 1.01);
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    world.add(points);
    return points;
  }
  const frames = Array.from(
    { length: 74 },
    (_, i) =>
      new T.Uint16BufferAttribute(
        tracks.subarray(i * count * 2, (i + 1) * count * 2),
        2,
        true,
      ),
  );
  const geometry = new T.BufferGeometry();
  geometry.setDrawRange(0, count);
  // The position attribute supplies the point count; coordinates are interpolated on the GPU.
  geometry.setAttribute("position", frames[0]);
  const particles = dots(geometry, false);
  const coords = new T.Float32BufferAttribute(
    samples.flatMap(([lon, lat]) => [lon / 360 + 0.5, lat / 180 + 0.5]),
    2,
  );
  const sites = dots(
    new T.BufferGeometry()
      .setAttribute("position", coords)
      .setAttribute("startUV", coords)
      .setAttribute("endUV", coords),
    true,
  );
  const marker = new T.Mesh(
    new T.RingGeometry(0.041, 0.055, 48),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      side: T.DoubleSide,
      transparent: true,
    }),
  );
  marker.renderOrder = 2;
  world.add(marker);
  const xyz = ([lon, lat]) =>
    new T.Vector3().setFromSphericalCoords(
      1,
      rad * (90 - lat),
      rad * (90 + lon),
    );
  const locations = samples.map(xyz);
  let lon = -34,
    lat = 17,
    zoom = 1,
    drag,
    mode = 0,
    chosen = -1,
    dirty = true;
  function draw() {
    dirty = true;
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  function view() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      scale = Math.min(w, h) * 0.451 * zoom;
    canvas.parentElement.style.setProperty("--halo", zoom === 1 ? 1 : 0);
    camera.right = w / 2 / scale;
    camera.left = -camera.right;
    camera.top = h / 2 / scale;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    world.rotation.set(lat * rad, (-90 - lon) * rad, 0, "XYZ");
    particles.material.uniforms.size.value =
      ratio * clamp(scale / 115, 2.35, 5);
    sites.material.uniforms.size.value = ratio * 5;
    marker.scale.setScalar(1 / zoom);
    renderer.render(scene, camera);
    dirty = false;
  }
  function changeZoom(f) {
    zoom = clamp(zoom * f, 0.72, 3.8);
    draw();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    changeZoom(Math.exp(-e.deltaY * 0.0015));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, lon, lat];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const k = 130 / (Math.min(canvas.clientWidth, canvas.clientHeight) * zoom);
    lon = drag[2] - (e.clientX - drag[0]) * k;
    lat = clamp(drag[3] + (e.clientY - drag[1]) * k, -89, 89);
    draw();
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const click = Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5;
    drag = null;
    if (!click || !mode) return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObject(sphere)[0];
    if (!hit) return;
    const pos = world.worldToLocal(hit.point);
    let best = Infinity,
      id = 0;
    locations.forEach((p, i) => {
      const d = p.distanceToSquared(pos);
      if (d < best) {
        best = d;
        id = i;
      }
    });
    select(id);
  };
  let last = -1;
  return {
    samples,
    changeZoom,
    rotate: (x, y) => {
      lon += x;
      lat = clamp(lat + y, -89, 89);
      draw();
    },
    reset() {
      lon = mode ? samples[chosen][0] : -34;
      lat = mode ? samples[chosen][1] : 17;
      zoom = 1;
      draw();
    },
    update(page, index, time, layers) {
      if (mode !== page || chosen !== index) {
        mode = page;
        chosen = index;
        marker.position.copy(locations[index]).multiplyScalar(1.003);
        marker.quaternion.setFromUnitVectors(
          new T.Vector3(0, 0, 1),
          locations[index],
        );
        this.reset();
      }
      const frame = Math.min(72, Math.floor(time));
      if (last !== time) {
        geometry.setAttribute("startUV", frames[frame]);
        geometry.setAttribute("endUV", frames[frame + 1]);
        particles.material.uniforms.mixTime.value = time - frame;
        last = time;
        draw();
      }
      for (const [obj, key, value] of [
        [particles, "visible", !page && layers[0]],
        [sites, "visible", !!page || layers[2]],
        [marker, "visible", !!page],
        [uniforms.currents, "value", !page && layers[1]],
      ]) {
        if (obj[key] !== value) {
          obj[key] = value;
          draw();
        }
      }
      if (dirty) view();
    },
  };
}
