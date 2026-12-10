"use client";

import { useEffect, useRef } from "react";

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

// Domain-warped fbm noise shaped into slow silky light bands: peach on one side, periwinkle on the other,
// pooled under a light source near the top and fading to black below.
const FRAG = `precision highp float;
uniform vec2 r;uniform float t;uniform float k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
float T=t*.05;
vec2 q=vec2(fbm(p*1.3+T),fbm(p*1.3-T+3.1));
vec2 w=vec2(fbm(p*1.7+2.*q+vec2(1.7,9.2)+T*1.3),fbm(p*1.7+2.*q+vec2(8.3,2.8)-T));
float f=fbm(p*1.5+2.4*w);
float band=smoothstep(.28,.85,f);
vec3 peach=vec3(1.,.74,.64);vec3 peri=vec3(.62,.70,1.);
vec3 col=mix(peri,peach,smoothstep(.25,.75,w.x+.15*sin(T*2.)));
float light=smoothstep(1.25,0.,length((p-vec2(0.,.62))*vec2(.75,1.)));
col*=band*(.22+1.5*light);
col*=smoothstep(0.,.55,uv.y);
gl_FragColor=vec4(col*k,1.);
}`;

/**
 * Full-bleed animated light (WebGL, no library). Renders at reduced resolution for speed, only while on
 * screen, and as a single still frame for visitors who prefer reduced motion. Falls back to nothing.
 */
export function ShaderBg({ intensity = 0.6, className = "" }: { intensity?: number; className?: string }) {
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
    const uR = gl.getUniformLocation(prog, "r");
    const uT = gl.getUniformLocation(prog, "t");
    gl.uniform1f(gl.getUniformLocation(prog, "k"), intensity);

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
    const draw = (time: number) => {
      resize();
      gl.uniform1f(uT, time / 1000 + 20);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    const loop = (now: number) => {
      draw(now);
      if (visible && !still) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    draw(performance.now());
    const ro = new ResizeObserver(() => draw(performance.now()));
    ro.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [intensity]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
