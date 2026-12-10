"use client";

import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

// Domain-warped fbm noise shaped into slow silky light bands, pooled under a light source near the top and
// fading to black below. The cursor (m, strength mi) swirls a wide patch of smoke around it and lights it.
// A click (cl = x, y, seconds since) sends a bright ring outwards; the new colours (ca, cb) fill in behind
// the ring while the old ones (oa, ob) stay ahead of it, so the change visibly spreads from the click.
const FRAG = `precision highp float;
uniform vec2 r;uniform float t;uniform float k;
uniform vec2 m;uniform vec2 m2;uniform float mi;uniform vec3 oa;uniform vec3 ob;uniform vec3 ca;uniform vec3 cb;uniform vec3 cl;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
vec2 uv=gl_FragCoord.xy/r;vec2 p0=(gl_FragCoord.xy-.5*r)/r.y;vec2 p=p0;
vec2 mp=(m-.5*r)/r.y;vec2 tp=(m2-.5*r)/r.y;
float md=length(p-mp);
float T=t*.05;
// Wake: a capsule from where the cursor was a moment ago (tp) to where it is now (mp). Smoke inside it is
// dragged along the motion and churned with a little turbulence; when the cursor rests the capsule shrinks
// to a point and the smoke settles.
vec2 ba=mp-tp;vec2 pa=p-tp;
float hh=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.);
float sd=length(pa-ba*hh);
float wake=exp(-sd*sd*26.)*mi;
vec2 turb=vec2(n(p*7.+T*20.),n(p*7.-T*20.+4.))-.5;
p-=ba*wake*.85;
p+=turb*wake*.09;
float pull=exp(-md*md*16.)*mi;
p=mp+rot(pull*.7)*(p-mp);
vec2 q=vec2(fbm(p*1.3+T),fbm(p*1.3-T+3.1));
vec2 w=vec2(fbm(p*1.7+2.*q+vec2(1.7,9.2)+T*1.3),fbm(p*1.7+2.*q+vec2(8.3,2.8)-T));
float f=fbm(p*1.5+2.4*w)+.1*wake*smoothstep(0.,.25,length(ba));
float band=smoothstep(.28,.85,f);
float sel=smoothstep(.25,.75,w.x+.15*sin(T*2.));
vec2 cp=(cl.xy-.5*r)/r.y;float cd=length(p0-cp);
float R=cl.z*1.9;
float inside=smoothstep(R+.06,R-.06,cd);
vec3 colA=mix(oa,ob,sel);vec3 colB=mix(ca,cb,sel);
vec3 col=mix(colA,colB,inside);
float light=smoothstep(1.25,0.,length((p0-vec2(0.,.62))*vec2(.75,1.)));
float glow=exp(-md*md*20.)*mi;
light+=.35*glow;
float fadeR=clamp(1.-cl.z/1.3,0.,1.);
float ring=exp(-pow((cd-R)*6.5,2.))*fadeR;
col*=band*(.22+1.5*light)+.12*glow;
col+=mix(ca,cb,.5)*ring*(.8+1.2*band);
col*=smoothstep(0.,.55,uv.y);
gl_FragColor=vec4(col*k,1.);
}`;

/** Colour pairs the smoke cycles through on click (the first is the site's peach and periwinkle). */
const PALETTES: [number[], number[]][] = [
  [[0.62, 0.7, 1.0], [1.0, 0.74, 0.64]],
  [[0.45, 0.82, 0.92], [0.72, 0.56, 1.0]],
  [[1.0, 0.66, 0.36], [1.0, 0.5, 0.62]],
  [[0.5, 0.92, 0.76], [0.5, 0.68, 1.0]],
  [[0.82, 0.62, 1.0], [1.0, 0.62, 0.52]],
  [[0.95, 0.82, 0.6], [0.58, 0.62, 0.95]],
];

/**
 * Full-bleed animated light (WebGL, no library). Renders at reduced resolution for speed, only while on
 * screen, and as a single still frame for visitors who prefer reduced motion. Falls back to nothing.
 * Interactive: follows the cursor while it's over the canvas, and a click anywhere shifts the colours.
 */
export function ShaderBg({ intensity = 0.6, className = "", flipped = false }: { intensity?: number; className?: string; /** drawn rotated 180°: mirror the pointer */ flipped?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { antialias: false, premultipliedAlpha: false });
    if (!canvas || !gl) return;

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const uR = u("r"), uT = u("t"), uM = u("m"), uM2 = u("m2"), uMi = u("mi"), uOa = u("oa"), uOb = u("ob"), uCa = u("ca"), uCb = u("cb"), uCl = u("cl");
    gl.uniform1f(u("k"), intensity);

    const SCALE = 0.5; // half resolution: the light is soft anyway
    const resize = () => {
      const w = Math.max(1, Math.floor(canvas.clientWidth * SCALE));
      const h = Math.max(1, Math.floor(canvas.clientHeight * SCALE));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      gl.uniform2f(uR, w, h);
    };

    // Pointer state, eased every frame so the smoke drifts after the cursor rather than snapping to it.
    const target = { x: 0, y: 0, on: 0 };
    const cur = { x: 0, y: 0, on: 0 };
    const tail = { x: 0, y: 0 }; // lags behind the cursor: the gap between the two is the smoke's wake
    const click = { x: -9999, y: -9999, at: -100 };
    // Colours ahead of the ripple (old) and behind it (new). Before any click both are the first palette.
    let pal = 0;
    let old = 0;

    const toCanvas = (cx: number, cy: number) => {
      const b = canvas.getBoundingClientRect();
      const x = flipped ? b.right - cx : cx - b.left;
      const y = flipped ? cy - b.top : b.bottom - cy;
      return { x: x * SCALE, y: y * SCALE, inside: cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom };
    };
    const onMove = (e: PointerEvent) => {
      const c = toCanvas(e.clientX, e.clientY);
      // Entering the canvas: start the cursor and its wake right here, not wherever they were left.
      if (c.inside && target.on === 0) {
        Object.assign(cur, { x: c.x, y: c.y });
        Object.assign(tail, { x: c.x, y: c.y });
      }
      target.x = c.x;
      target.y = c.y;
      target.on = c.inside ? 1 : 0;
    };
    const onLeave = () => (target.on = 0);
    // Only clicks on empty space recolour the smoke, not clicks on buttons, links or form fields.
    const INTERACTIVE = 'a, button, input, select, textarea, label, summary, video, [role="button"], [role="link"], [role="switch"], [role="tab"], [contenteditable="true"]';
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
      const c = toCanvas(e.clientX, e.clientY);
      // The ripple starts exactly where the click was (even if that's outside this canvas: the wave still
      // sweeps in from that side).
      Object.assign(click, { x: c.x, y: c.y, at: performance.now() / 1000 });
      old = pal;
      pal = (pal + 1) % PALETTES.length;
      start();
    };

    const draw = (time: number) => {
      resize();
      const sec = time / 1000;
      gl.uniform1f(uT, sec + 20);
      cur.x += (target.x - cur.x) * 0.22;
      cur.y += (target.y - cur.y) * 0.22;
      tail.x += (cur.x - tail.x) * 0.05;
      tail.y += (cur.y - tail.y) * 0.05;
      cur.on += (target.on - cur.on) * 0.06;
      gl.uniform2f(uM, cur.x, cur.y);
      gl.uniform2f(uM2, tail.x, tail.y);
      gl.uniform1f(uMi, cur.on);
      const [oa, ob] = PALETTES[old]!;
      const [ca, cb] = PALETTES[pal]!;
      gl.uniform3f(uOa, oa![0]!, oa![1]!, oa![2]!);
      gl.uniform3f(uOb, ob![0]!, ob![1]!, ob![2]!);
      gl.uniform3f(uCa, ca![0]!, ca![1]!, ca![2]!);
      gl.uniform3f(uCb, cb![0]!, cb![1]!, cb![2]!);
      gl.uniform3f(uCl, click.x, click.y, Math.max(0, sec - click.at));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    let running = false;
    const loop = (t: number) => {
      draw(t);
      if (visible && !still) raf = requestAnimationFrame(loop);
      else running = false;
    };
    const start = () => {
      if (running || !visible) return;
      if (still) {
        // Reduced motion: no animation loop, but still answer a click with the new colours (one frame).
        // jump the ripple to its end so the whole canvas shows the new colours
        click.at = -100;
        draw(performance.now());
        return;
      }
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([en]) => {
      visible = !!en?.isIntersecting;
      cancelAnimationFrame(raf);
      running = false;
      if (visible) start();
    });
    io.observe(canvas);
    draw(performance.now());
    const ro = new ResizeObserver(() => draw(performance.now()));
    ro.observe(canvas);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [intensity, flipped]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${flipped ? "rotate-180" : ""} ${className}`} />;
}
