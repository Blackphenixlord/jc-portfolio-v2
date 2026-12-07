/* Home hero: Kapton gold foil, the crinkled insulation on spacecraft.
   A WebGL shader folds a height field into sharp creases and lights it from
   the pointer. Without WebGL the CSS gradient behind it stays; with reduced
   motion it draws one still frame and follows nothing. */
(() => {
  const canvas = document.querySelector('.foil');
  const hero = document.querySelector('.foil-hero');
  if (!canvas || !hero) return;
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
precision highp float;
uniform vec2 res; uniform vec2 light; uniform float t;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n));}
/* Voronoi edges make the creases; fbm makes the slow wrinkles between them. */
float cells(vec2 p){
  vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);vec2 o=h22(i+g);float d=length(g+o-f);
    if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;}
  }
  return d2-d1;
}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float field(vec2 p){
  float c=cells(p*2.2)*0.9+cells(p*5.1+3.7)*0.35+cells(p*11.+9.1)*0.12;
  float w=vn(p*1.3)*0.8+vn(p*3.1)*0.3;
  return c+w;
}
void main(){
  vec2 uv=gl_FragCoord.xy/res.y;
  float e=1.5/res.y;
  float h=field(uv);
  vec3 n=normalize(vec3(field(uv+vec2(e,0.))-h,field(uv+vec2(0.,e))-h,e*1.6));
  vec2 lp=light/res.y;
  vec3 L=normalize(vec3(lp-uv,0.55));
  vec3 V=vec3(0.,0.,1.);
  float diff=clamp(dot(n,L),0.,1.);
  float spec=pow(clamp(dot(reflect(-L,n),V),0.,1.),38.);
  float sheen=pow(clamp(dot(n,normalize(vec3(sin(t*.15)*.6,.4,1.))),0.,1.),6.);
  vec3 dark=vec3(.36,.21,.05), mid=vec3(.80,.55,.18), hi=vec3(1.,.90,.60);
  vec3 col=mix(dark,mid,diff);
  col+=hi*spec*1.15+mid*sheen*.25;
  float fall=smoothstep(1.4,0.,length(lp-uv));
  col*=.72+.38*fall;
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, 'res');
  const uLight = gl.getUniformLocation(prog, 'light');
  const uT = gl.getUniformLocation(prog, 't');

  /* Render below full resolution: the foil is texture, not text. */
  let w = 0, h = 0, scale = 1;
  const size = () => {
    scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
    w = Math.max(1, Math.round(hero.clientWidth * scale));
    h = Math.max(1, Math.round(hero.clientHeight * scale));
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    kick();
  };

  /* Light starts off the left edge and sweeps in once, then follows the pointer. */
  const start = performance.now();
  let target = null, lx = -0.2, ly = 0.75, raf = 0, visible = true;
  const frame = (now) => {
    raf = 0;
    const s = (now - start) / 1000;
    let tx, ty;
    if (target) { tx = target.x; ty = target.y; }
    else if (calm.matches) { tx = 0.62; ty = 0.7; }
    else {
      const k = Math.min(1, s / 1.6), ease = 1 - Math.pow(1 - k, 3);
      tx = -0.2 + ease * 0.82 + Math.sin(s * 0.35) * 0.08 * k;
      ty = 0.72 + Math.cos(s * 0.28) * 0.06 * k;
    }
    const f = calm.matches ? 1 : 0.12;
    lx += (tx - lx) * f; ly += (ty - ly) * f;
    gl.uniform2f(uRes, w, h);
    gl.uniform2f(uLight, lx * w, ly * h);
    gl.uniform1f(uT, calm.matches ? 0 : s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!calm.matches && visible) kick();
  };
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  hero.addEventListener('pointermove', (e) => {
    if (calm.matches || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    target = { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
  });
  hero.addEventListener('pointerleave', () => { target = null; });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) kick(); }).observe(hero);
  new ResizeObserver(size).observe(hero);
  calm.addEventListener?.('change', kick);
})();
