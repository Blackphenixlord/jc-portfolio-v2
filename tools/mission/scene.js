/* Home page flight: a rocket leaves a pad in South Texas, climbs into orbit,
   coasts past each project, and lands on the Moon at the contact section.
   Scroll is the throttle. Bundled by tools/build-mission.mjs into
   src/assets/mission.js. Everything here is decoration: the page's text and
   links are plain HTML and work without it. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Vector3, Quaternion, Group,
  SphereGeometry, CylinderGeometry, ConeGeometry, BoxGeometry, LatheGeometry, Vector2,
  BufferGeometry, Float32BufferAttribute, Points, PointsMaterial, Mesh,
  ShaderMaterial, MeshStandardMaterial, MeshBasicMaterial, DirectionalLight, AmbientLight,
  AdditiveBlending, BackSide, CatmullRomCurve3, MathUtils, SRGBColorSpace,
} from 'three';

const canvas = document.querySelector('.sky');
const flight = document.querySelector('.flight');
if (canvas && flight) start();

function start() {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    document.documentElement.classList.add('no-sky');
    return;
  }
  document.documentElement.classList.add('has-sky');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x02040a, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 5000);
  const SUN = new Vector3(0.1, 0.8, 0.55).normalize();

  scene.add(new AmbientLight(0x404a66, 0.5));
  const sun = new DirectionalLight(0xfff4e0, 2.4);
  sun.position.copy(SUN).multiplyScalar(500);
  scene.add(sun);

  /* Stars */
  {
    const n = 5000, pos = [], col = [];
    for (let i = 0; i < n; i++) {
      const v = new Vector3().randomDirection().multiplyScalar(1800 + Math.random() * 800);
      pos.push(v.x, v.y, v.z);
      const t = Math.random();
      const c = new Color().setHSL(t < 0.15 ? 0.08 : t < 0.3 ? 0.6 : 0, t < 0.3 ? 0.6 : 0, 0.75 + Math.random() * 0.25);
      col.push(c.r, c.g, c.b);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    scene.add(new Points(g, new PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9 })));
  }

  const NOISE = `
    float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
  `;

  /* Earth: procedural land, ocean, clouds and night side, with a thin blue rim. */
  const R = 100;
  const earthMat = new ShaderMaterial({
    uniforms: { sun: { value: SUN }, t: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vP; varying vec3 vW;
      void main(){ vN=normalize(mat3(modelMatrix)*normal); vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 sun; uniform float t; varying vec3 vN; varying vec3 vP; varying vec3 vW; ${NOISE}
      void main(){
        vec3 p=normalize(vP);
        float land=fbm(p*2.2+vec3(3.,1.,7.));
        float lat=abs(p.y);
        vec3 ocean=mix(vec3(.01,.07,.22),vec3(.03,.18,.40),fbm(p*9.));
        vec3 green=mix(vec3(.10,.22,.07),vec3(.35,.30,.17),smoothstep(.5,.75,fbm(p*6.+2.)));
        vec3 ice=vec3(.85,.9,.95);
        float isLand=smoothstep(.52,.54,land);
        vec3 c=mix(ocean,green,isLand);
        c=mix(c,ice,smoothstep(.82,.9,lat));
        float cl=smoothstep(.6,.85,fbm(p*7.+vec3(t*.01,0.,0.)));
        c=mix(c,vec3(.92),cl*.45);
        float d=dot(vN,sun);
        float day=smoothstep(-.15,.25,d);
        vec3 night=vec3(1.,.72,.35)*isLand*(1.-cl)*smoothstep(.6,.75,fbm(p*40.))*.9;
        vec3 col=c*(.06+1.1*max(d,0.))*day+night*(1.-day);
        vec3 V=normalize(cameraPosition-vW);
        float rim=pow(1.-max(dot(vN,V),0.),3.);
        col+=vec3(.3,.55,1.)*rim*(.25+.9*day);
        float spec=pow(max(dot(reflect(-sun,vN),V),0.),60.)*(1.-isLand)*(1.-cl);
        col+=vec3(1.,.9,.7)*spec*.35;
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const earth = new Mesh(new SphereGeometry(R, 128, 96), earthMat);
  scene.add(earth);
  const atmo = new Mesh(
    new SphereGeometry(R * 1.035, 96, 64),
    new ShaderMaterial({
      uniforms: { sun: { value: SUN } },
      vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 sun; varying vec3 vN; varying vec3 vW; void main(){
        vec3 V=normalize(cameraPosition-vW); float f=pow(1.-abs(dot(vN,V)),2.5);
        float lit=smoothstep(-.3,.4,dot(vN,sun));
        gl_FragColor=vec4(vec3(.35,.6,1.)*f*1.1*lit,f*lit*.8); }`,
      side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false,
    })
  );
  scene.add(atmo);

  /* Moon */
  const MOON = new Vector3(420, 360, -760), MR = 30;
  const moon = new Mesh(
    new SphereGeometry(MR, 128, 96),
    new ShaderMaterial({
      uniforms: { sun: { value: SUN } },
      vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vP=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 sun; varying vec3 vN; varying vec3 vP; ${NOISE}
        void main(){ vec3 p=normalize(vP);
          float m=fbm(p*3.);
          float cr=0.; vec3 q=p*9.; for(int i=0;i<3;i++){ cr+=smoothstep(.12,.0,abs(vn(q)-.5))*.25; q*=2.1; }
          vec3 c=mix(vec3(.32,.31,.30),vec3(.62,.61,.58),smoothstep(.35,.7,m));
          c-=cr*.07; c=mix(c,c*.72,smoothstep(.45,.6,fbm(p*1.6+4.)));
          float d=max(dot(vN,sun),0.);
          gl_FragColor=vec4(c*(.1+1.35*d),1.); }`,
    })
  );
  moon.position.copy(MOON);
  scene.add(moon);

  /* Pad: a small concrete deck and a service tower, on top of the Earth. */
  const pad = new Group();
  const steel = new MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.3, roughness: 0.6 });
  const deck = new Mesh(new CylinderGeometry(3.2, 3.6, 0.5, 40), new MeshStandardMaterial({ color: 0x5a5c60, roughness: 0.95 }));
  deck.position.y = 0.25;
  pad.add(deck);
  const tower = new Mesh(new BoxGeometry(0.9, 7.2, 0.9), steel);
  tower.position.set(-2.1, 3.6, 0);
  pad.add(tower);
  for (let y = 1.2; y < 7; y += 1.4) {
    const arm = new Mesh(new BoxGeometry(1.4, 0.12, 0.3), steel);
    arm.position.set(-1.4, y, 0);
    pad.add(arm);
  }
  pad.position.set(0, R, 0);
  scene.add(pad);

  /* Rocket, in the shape of NASA's SLS: an orange foam core stage, two white
     solid boosters that drop away after the climb, an upper stage, and a
     crew capsule with its escape tower. */
  const rocket = new Group();
  const body = new Group();
  const mat = (color, o = {}) => new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...o });
  const foam = mat(0xd9772b, { roughness: 0.8 });
  const white = mat(0xeef1f4, { roughness: 0.4, emissive: 0x15181e });
  const black = mat(0x1a1c20, { roughness: 0.6 });
  const metal = mat(0x6d7178, { metalness: 0.7, roughness: 0.35 });
  const cyl = (rt, rb, hgt, m, y, seg = 40) => { const c = new Mesh(new CylinderGeometry(rt, rb, hgt, seg), m); c.position.y = y; return c; };
  body.add(cyl(0.5, 0.5, 4.1, foam, 2.15));          // core stage
  body.add(cyl(0.5, 0.5, 0.18, black, 0.12));        // engine section
  body.add(cyl(0.5, 0.5, 0.05, black, 3.0));         // stringer band
  body.add(cyl(0.42, 0.5, 0.35, white, 4.37));       // stage adapter
  body.add(cyl(0.3, 0.42, 0.55, white, 4.82));       // upper stage
  body.add(cyl(0.33, 0.33, 0.12, white, 5.15));      // service module
  body.add(cyl(0.1, 0.33, 0.42, mat(0xc9ced6, { metalness: 0.5, roughness: 0.3 }), 5.42)); // capsule fairing
  body.add(cyl(0.025, 0.025, 0.7, metal, 5.95, 8)); // escape tower
  body.add(cyl(0.0, 0.07, 0.18, white, 6.38, 16));
  for (let i = 0; i < 4; i++) {
    const n = cyl(0.07, 0.11, 0.22, metal, -0.06, 16);
    n.position.x = (i % 2 ? 1 : -1) * 0.16; n.position.z = (i < 2 ? 1 : -1) * 0.16;
    body.add(n);
  }
  const flameMat = new ShaderMaterial({
    uniforms: { t: { value: 0 }, power: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float t; uniform float power; varying vec2 vUv;
      float h(float x){return fract(sin(x*91.7)*4375.5);}
      void main(){ float y=vUv.y; float flick=.85+.15*h(floor(t*30.)+vUv.x*3.);
        float core=smoothstep(0.,.9,y);
        vec3 c=mix(vec3(1.,.35,.05),vec3(1.,.95,.75),core);
        float a=pow(core,1.4)*flick*power;
        gl_FragColor=vec4(c*a*1.8,a); }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false,
  });
  const makeFlame = (r, len) => { const f = new Mesh(new ConeGeometry(r, len, 24, 1, true), flameMat); f.rotation.x = Math.PI; return f; };
  const flame = makeFlame(0.42, 4);
  flame.position.y = -2.2;
  body.add(flame);
  const boosters = [-1, 1].map((sgn) => {
    const g = new Group();
    g.add(cyl(0.2, 0.2, 3.7, white, 1.95, 32));
    g.add(cyl(0.0, 0.2, 0.45, white, 4.02, 32));
    g.add(cyl(0.205, 0.205, 0.06, black, 1.2, 32));
    g.add(cyl(0.205, 0.205, 0.06, black, 2.7, 32));
    g.add(cyl(0.14, 0.2, 0.25, black, 0.0, 24));
    const bf = makeFlame(0.24, 3.4);
    bf.position.y = -1.9;
    g.add(bf);
    g.userData = { sgn, flame: bf };
    g.position.x = sgn * 0.72;
    body.add(g);
    return g;
  });
  rocket.add(body);
  scene.add(rocket);

  /* Path: pad, ascent arc, low orbit coast, trans-lunar coast, touchdown. */
  const toMoon = new Vector3(330, 310, -590).sub(MOON).normalize();
  const touch = MOON.clone().add(toMoon.clone().multiplyScalar(MR + 0.2));
  const arcAxis = new Vector3(1, 0, -1.4).normalize();
  const orbitPt = (deg, r = R + 24) => {
    const t = MathUtils.degToRad(deg);
    return arcAxis.clone().multiplyScalar(Math.sin(t) * r).add(new Vector3(0, Math.cos(t) * r, 0));
  };
  const pts = [
    new Vector3(0, R + 0.5, 0), new Vector3(0, R + 6, 0), new Vector3(0.6, R + 14, -0.8), // ascent
    orbitPt(9, R + 21), orbitPt(18), orbitPt(30), orbitPt(42), orbitPt(54), orbitPt(66), // orbit
    orbitPt(80, R + 40), new Vector3(200, 250, -330), new Vector3(330, 310, -590), // coast
    MOON.clone().add(toMoon.clone().multiplyScalar(MR + 16)), MOON.clone().add(toMoon.clone().multiplyScalar(MR + 5)), touch, // descent
  ];
  const path = new CatmullRomCurve3(pts, false, 'centripetal', 0.5);
  /* Scroll progress to curve parameter: each flight phase gets its share of
     the scroll no matter how long that part of the path is in space. */
  const segs = pts.length - 1;
  const knots = [[0, 0], [0.18, 3 / segs], [0.5, 8 / segs], [0.84, 11 / segs], [1, 1]];
  const toU = (p) => {
    for (let i = 1; i < knots.length; i++) {
      const [p0, u0] = knots[i - 1], [p1, u1] = knots[i];
      if (p <= p1) {
        let t = (p - p0) / (p1 - p0);
        /* The descent slows down all the way to touchdown. */
        if (i === knots.length - 1) t = 1 - Math.pow(1 - t, 2.4);
        return u0 + t * (u1 - u0);
      }
    }
    return 1;
  };

  /* Telemetry: altitude, speed, mission clock and phase, keyed to progress. */
  const hud = {
    alt: document.querySelector('[data-alt]'), vel: document.querySelector('[data-vel]'),
    met: document.querySelector('[data-met]'), phase: document.querySelector('[data-phase]'),
    bar: document.querySelector('[data-progress]'), log: document.querySelector('[data-log]'),
  };
  /* Flight computer log: what the computer would print at each point, and
     the project each stretch of the flight is about. */
  const LOG = [
    [0, '> boot flight_computer --pilot "J. Collado"'],
    [0.004, 'launch poll: java python c sql js ts ... GO'],
    [0.02, 'T-0  liftoff from Brownsville, TX'],
    [0.11, 'SRB separation ............... nominal'],
    [0.16, 'MECO. orbit insertion ......... ok'],
    [0.17, '> load inventory_chain_system --for nasa_hunch'],
    [0.2, '  rfid.scan() -> parts tracked in real time'],
    [0.25, '  result: Houston finals'],
    [0.27, '> load vr_training --engine unreal --lab lanl'],
    [0.32, '  result: delivered, 1 student selected to visit'],
    [0.36, '> load progresso_city --secure'],
    [0.41, '> load hallpass --stack electron,react,sqlite'],
    [0.45, '  result: approved by principal'],
    [0.52, 'TLI burn complete. heading for the Moon'],
    [0.6, '> load vitals --model llama3.2:3b --offline'],
    [0.66, '  vitals.ask("cramping pain?") -> URGENT, contact ground'],
    [0.72, '  role: team lead, TETHER'],
    [0.86, 'lunar descent. throttle 60%'],
    [0.985, 'touchdown. open_to_internships = true'],
  ];
  let logShown = -1;
  const renderLog = (p) => {
    if (!hud.log) return;
    hud.log.classList.toggle('off', p < 0.1 || p > 0.9);
    let n = 0;
    while (n < LOG.length && LOG[n][0] <= p) n++;
    if (n === logShown) return;
    logShown = n;
    const lines = LOG.slice(Math.max(0, n - 9), n).map(([, l]) => l);
    hud.log.textContent = lines.join('\n');
  };
  const phases = [
    [0.02, 'On the pad'], [0.18, 'Ascent'], [0.5, 'Low Earth orbit'], [0.84, 'Coast to the Moon'], [0.985, 'Lunar descent'], [1.01, 'Landed'],
  ];
  const fmtClock = (h) => {
    const s = Math.floor(h * 3600);
    return `T+ ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const telemetry = (p) => {
    let alt, vel, hours;
    if (p < 0.02) { alt = 0; vel = 0; hours = 0; }
    else if (p < 0.18) { const k = (p - 0.02) / 0.16; alt = 400 * k * k; vel = 7.66 * k; hours = 0.15 * k; }
    else if (p < 0.5) { alt = 400; vel = 7.66; hours = 0.15 + ((p - 0.18) / 0.32) * 2.5; }
    else if (p < 0.84) { const k = (p - 0.5) / 0.34; alt = 400 + (384400 - 1737 - 100 - 400) * Math.pow(k, 2.2); vel = 10.9 - 9.2 * Math.sqrt(k); hours = 2.65 + k * 72; }
    else { const k = Math.min(1, (p - 0.84) / 0.145), e = 1 - Math.pow(1 - k, 2.4); alt = 384400 - 1737 - 100 * (1 - e); vel = 1.7 * (1 - e); hours = 74.65 + k * 1.2; }
    if (hud.alt) hud.alt.textContent = alt < 1000 ? `${alt.toFixed(0)} km` : `${Math.round(alt).toLocaleString('en-US')} km`;
    if (hud.vel) hud.vel.textContent = `${vel.toFixed(2)} km/s`;
    if (hud.met) hud.met.textContent = fmtClock(hours);
    if (hud.phase) hud.phase.textContent = phases.find(([q]) => p < q)[1];
    if (hud.bar) hud.bar.style.transform = `scaleX(${p})`;
    renderLog(p);
  };

  /* Camera: close on the pad, pulled out over the limb in orbit, then behind
     the rocket on the way out, then above the Moon for the landing. */
  const up = new Vector3(0, 1, 0);
  const tmp = new Vector3(), tan = new Vector3(), camPos = new Vector3(), look = new Vector3();
  const q = new Quaternion(), qLand = new Quaternion();
  const camOffset = (p, pos, dir) => {
    const radial = pos.clone().normalize();
    const side = new Vector3().crossVectors(dir, radial);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0); else side.normalize();
    if (p < 0.06) return new Vector3(9, 4, 15);
    if (p < 0.5) {
      const k = MathUtils.smoothstep(p, 0.06, 0.32);
      return new Vector3(9, 4, 15).lerp(side.clone().multiplyScalar(16).add(radial.clone().multiplyScalar(11)).add(dir.clone().multiplyScalar(-16)), k);
    }
    if (p < 0.8) {
      const k = MathUtils.smoothstep(p, 0.5, 0.62);
      const orbit = side.clone().multiplyScalar(16).add(radial.clone().multiplyScalar(11)).add(dir.clone().multiplyScalar(-16));
      const chase = dir.clone().multiplyScalar(-22).add(radial.clone().multiplyScalar(7)).add(side.clone().multiplyScalar(6));
      return orbit.lerp(chase, k);
    }
    const n = pos.clone().sub(MOON).normalize();
    const k = MathUtils.smoothstep(p, 0.8, 0.97);
    const chase = dir.clone().multiplyScalar(-22).add(radial.clone().multiplyScalar(7)).add(side.clone().multiplyScalar(6));
    const above = n.clone().multiplyScalar(6).add(side.clone().multiplyScalar(22)).add(new Vector3().crossVectors(n, side).multiplyScalar(5));
    return chase.lerp(above, k);
  };

  let target = 0, prog = 0, w = 0, h = 0, raf = 0, last = performance.now();
  const readScroll = () => {
    const r = flight.getBoundingClientRect();
    const span = flight.offsetHeight - innerHeight;
    target = calm.matches ? 0.3 : MathUtils.clamp(-r.top / Math.max(1, span), 0, 1);
  };
  const size = () => {
    w = innerWidth; h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 62 : 50;
    camera.updateProjectionMatrix();
  };

  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const ease = calm.matches ? 1 : 1 - Math.pow(0.0015, dt);
    prog += (target - prog) * ease;
    if (Math.abs(target - prog) < 1e-5) prog = target;
    const p = prog;

    const u = toU(p);
    path.getPoint(u, tmp);
    path.getTangent(Math.min(u + 0.0005, 1), tan).normalize();
    rocket.position.copy(tmp);
    q.setFromUnitVectors(up, tan);
    if (p < 0.03) q.identity();
    const landK = MathUtils.smoothstep(p, 0.8, 0.93);
    if (landK > 0) {
      qLand.setFromUnitVectors(up, rocket.position.clone().sub(MOON).normalize());
      q.slerp(qLand, landK);
    }
    rocket.quaternion.copy(q);

    const coast = p > 0.2 && p < 0.52 ? 0.15 : 1;
    const power = p < 0.015 ? 0.35 + 0.65 * (p / 0.015) : p > 0.985 ? 0 : p > 0.84 ? 0.6 * (1 - MathUtils.smoothstep(p, 0.96, 0.985)) + 0.05 : coast;
    flameMat.uniforms.power.value = power;
    flame.scale.set(1, 0.6 + power * (p < 0.2 ? 1.2 : 0.6), 1);
    /* Booster separation: they push out, tumble and fall behind. */
    const sep = MathUtils.smoothstep(p, 0.11, 0.2);
    boosters.forEach((g) => {
      const k = g.userData.sgn;
      g.position.set(k * (0.72 + sep * 6), -sep * 14, sep * 2);
      g.rotation.z = -k * sep * 1.2;
      g.visible = sep < 0.98;
      g.userData.flame.visible = sep < 0.05;
    });
    flameMat.uniforms.t.value = now / 1000;
    earthMat.uniforms.t.value = now / 1000;
    earth.rotation.y = -p * 0.6;

    camPos.copy(rocket.position).add(camOffset(p, rocket.position, tan));
    camera.position.copy(camPos);
    look.copy(rocket.position).add(tan.clone().multiplyScalar(p < 0.06 ? 0 : 3)).add(new Vector3(0, p < 0.06 ? 3 : 0, 0));
    if (w < 900) look.add(new Vector3(0, 5.5, 0).multiplyScalar(1 - MathUtils.smoothstep(p, 0.02, 0.12)));
    if (w >= 900) look.add(new Vector3(-4.2, 0, 2.5).multiplyScalar(1 - MathUtils.smoothstep(p, 0.02, 0.12)));
    /* Roll the camera's sense of up from the Earth to the Moon slowly, mid-coast. */
    camera.up.copy(rocket.position.clone().normalize().lerp(rocket.position.clone().sub(MOON).normalize(), MathUtils.smoothstep(p, 0.55, 0.85)).normalize());
    /* At the Moon, frame the landing low: the horizon across the middle and,
       on wide screens, the rocket to the right of the contact text. */
    const settle = MathUtils.smoothstep(p, 0.84, 0.97);
    if (settle > 0) {
      const n = rocket.position.clone().sub(MOON).normalize();
      look.add(n.multiplyScalar(2.2 * settle));
      if (w >= 900) {
        const right = new Vector3().subVectors(look, camPos).cross(camera.up).normalize();
        look.add(right.multiplyScalar(-11 * settle));
      }
    }
    /* In orbit, aim a little toward the Earth so its limb fills the bottom of the frame. */
    const dip = MathUtils.smoothstep(p, 0.08, 0.25) * (1 - MathUtils.smoothstep(p, 0.5, 0.66));
    look.add(rocket.position.clone().normalize().multiplyScalar(-8 * dip));
    camera.lookAt(look);

    telemetry(p);
    renderer.render(scene, camera);
    if (!calm.matches && (Math.abs(target - prog) > 1e-5 || p < 0.995)) queue();
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(frame); };

  addEventListener('scroll', () => { readScroll(); queue(); }, { passive: true });
  addEventListener('resize', () => { size(); readScroll(); queue(); });
  size();
  readScroll();
  prog = target;
  queue();
}
