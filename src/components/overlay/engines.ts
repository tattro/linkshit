/**
 * Renderers for the animated background overlays. Plain canvas code, no React.
 * Each engine draws into a transparent canvas; sizes are in canvas pixels.
 */

export type Engine = {
  resize(w: number, h: number, unit: number): void;
  /** t: seconds since start, dt: seconds since last frame */
  frame(t: number, dt: number): void;
  destroy?(): void;
};

/** How much of the device pixel ratio each overlay renders at (shaders are soft anyway, so they run cheap). */
export const RENDER_SCALE: Record<string, number> = { flames: 0.5, aurora: 0.5, ripple: 0.5, stars: 1, code: 1 };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* ---------------------------------------------------------------- WebGL shaders */

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const NOISE = `
precision mediump float;
uniform vec2 r; uniform float t; uniform float u;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<5;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
`;

/*
 * Fire: domain-warped noise scrolled upward, shaped by height, with a black-body colour ramp.
 * Sparks are hashed cells drifting up through the flames.
 * Output is premultiplied, alpha = brightest channel, so it glows over any background colour.
 */
const FLAMES = NOISE + `
void main(){
  vec2 p=gl_FragCoord.xy/u;             // 1 unit ~ 110 css px
  float H=min(r.y/u*.36,3.);            // flame height in units
  float y=p.y/H;
  vec2 q=vec2(p.x*1.6,p.y*.85-t*1.7);
  vec2 w=vec2(fbm(q*.8+vec2(0.,t*.2)),fbm(q*.8+vec2(5.2,1.3)));
  float f=fbm(q*1.5+w*1.6-vec2(0.,t*.5));
  // slow sway: some tongues reach higher than others
  float reach=.55+.5*n(vec2(p.x*.85,t*.3))+.25*n(vec2(p.x*2.1+3.,t*.7));
  float fire=(f-.25)*2.3-y/reach+.55;
  fire=clamp(fire,0.,1.);
  fire*=fire*(3.-2.*fire);
  // black-body ramp: deep red, orange, yellow, pale core
  vec3 c=vec3(1.25*fire,.85*pow(fire,2.6),.35*pow(fire,7.));
  c=mix(c,vec3(1.,.9,.6),smoothstep(.92,1.,fire)*.6);
  // soft orange glow along the bottom
  c+=vec3(.9,.28,.04)*exp(-y*4.)*.32;
  // sparks drifting up
  vec2 sp=vec2(p.x*3.,p.y*3.-t*3.);
  vec2 id=floor(sp);vec2 gv=fract(sp)-.5;
  float rnd=h(id);
  vec2 off=vec2(sin(t*2.+rnd*40.)*.25,(h(id+3.)-.5)*.6);
  float spark=step(.88,rnd)*smoothstep(.06,.0,length(gv-off))*smoothstep(1.8,.4,y)*(.6+.4*sin(t*9.+rnd*90.));
  c+=vec3(1.,.55,.15)*spark*1.3;
  c=clamp(c,0.,1.);
  float a=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(c,a);
}`;

/*
 * Northern lights: a few layered curtains with a sharp lower edge, vertical rays and a green-to-violet ramp.
 */
const AURORA = NOISE + `
void main(){
  vec2 s=gl_FragCoord.xy/r;
  vec2 p=gl_FragCoord.xy/u;
  vec3 col=vec3(0.);
  for(int i=0;i<3;i++){
    float fi=float(i);
    float x=p.x*.55+fi*7.3;
    // the curtain's lower edge folds and drifts
    float base=.6+fi*.08+.2*(fbm(vec2(x*.45,t*.04+fi*2.))-.5)*2.+.04*sin(x*1.7+t*.25+fi);
    float d=s.y-base;
    float band=d>0.?exp(-d*(5.-fi))*(1.+1.1*exp(-d*d*250.)):exp(d*14.);
    // fine vertical rays, leaning with the fold
    float rays=pow(fbm(vec2(x*7.+d*1.5,t*.12+fi*3.)),2.)*2.6+.15;
    float fade=.5+.5*n(vec2(x*.8-t*.07,fi*5.));
    float k=band*rays*fade;
    vec3 green=vec3(.15,1.,.55);vec3 teal=vec3(.1,.85,.8);vec3 violet=vec3(.55,.25,.9);
    vec3 tint=mix(mix(green,teal,fi*.4),violet,clamp(d*4.,0.,1.));
    col+=tint*k*(.75-fi*.15);
  }
  col=clamp(col*.9,0.,1.);
  float a=max(col.r,max(col.g,col.b));
  gl_FragColor=vec4(col,a);
}`;

/*
 * Water: caustic light dancing over the page (an iterated warp, like sunlight through a pool surface)
 * plus drops landing now and then, each sending out a few rings that spread and fade.
 * Highlights add light, ring troughs darken a touch, so it reads as water on any colour.
 */
const RIPPLE = NOISE + `
float caustic(vec2 p,float tt){
  vec2 i=p;float c=1.;
  for(int k=0;k<4;k++){
    float s=tt*(1.-3.2/float(k+2));
    i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+s)/.006),p.y/(cos(i.y+s)/.006)));
  }
  c/=4.;c=1.17-pow(c,1.4);
  return pow(abs(c),7.);
}
void main(){
  vec2 p=gl_FragCoord.xy/u;
  float light=caustic(p*2.2+vec2(.0,t*.05)-250.,t*.45)*.5;
  light*=.55+.45*n(p*.6+t*.05);
  float dark=0.;
  for(int k=0;k<5;k++){
    float fk=float(k);
    float per=4.5+fk*.7;
    float tt=t+fk*1.37*per;
    float slot=floor(tt/per);
    float age=fract(tt/per)*per;
    vec2 c=vec2(h(vec2(slot,fk*3.1)),h(vec2(fk*7.7,slot)))*r/u;
    float d=length(p-c);
    float rad=age*.55;
    float x=d-rad;
    float env=exp(-x*x*9.)*exp(-age*.55)*smoothstep(0.,.25,age);
    float wave=sin(x*26.)*env*smoothstep(rad+.05,rad-.6,d);
    light+=max(wave,0.)*.55;
    dark+=max(-wave,0.)*.35;
  }
  vec3 col=vec3(.85,.97,1.)*clamp(light,0.,1.);
  float a=clamp(max(col.b,0.)+dark*(1.-col.b),0.,.85);
  gl_FragColor=vec4(col,a);
}`;

function shaderEngine(canvas: HTMLCanvasElement, frag: string): Engine | null {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[overlay]", gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("[overlay] shader failed", gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(prog, "r");
  const uT = gl.getUniformLocation(prog, "t");
  const uU = gl.getUniformLocation(prog, "u");
  return {
    resize(w, h, unit) {
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uR, w, h);
      gl.uniform1f(uU, unit * 110);
    },
    frame(t) {
      gl.uniform1f(uT, t % 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/* ---------------------------------------------------------------- 2D helpers */

/** A soft round dot, rendered once and stamped many times (much cheaper than arcs with blur). */
function glowSprite(size: number, rgb: string, core = 0.25) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${rgb},1)`);
  grd.addColorStop(core, `rgba(${rgb},.85)`);
  grd.addColorStop(0.55, `rgba(${rgb},.18)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

/* ---------------------------------------------------------------- Starfield */

type Star = { x: number; y: number; z: number; r: number; tw: number; sp: number; tint: number };

function starsEngine(canvas: HTMLCanvasElement): Engine {
  const g = canvas.getContext("2d")!;
  const sprites = [glowSprite(32, "255,255,255", 0.12), glowSprite(32, "200,220,255", 0.12), glowSprite(32, "255,228,196", 0.12)];
  let W = 0, H = 0, U = 1;
  let stars: Star[] = [];
  let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  let nextShoot = rand(4, 9);
  const make = (): Star => {
    const z = Math.pow(Math.random(), 2.2); // most stars are far and faint
    return { x: Math.random() * W, y: Math.random() * H, z, r: (0.5 + z * 1.6) * U, tw: rand(0, 6.28), sp: rand(0.6, 2.4), tint: Math.random() < 0.7 ? 0 : Math.random() < 0.6 ? 1 : 2 };
  };
  return {
    resize(w, h, unit) {
      const first = !W;
      W = w; H = h; U = unit;
      const want = Math.min(600, Math.round((w * h) / (unit * unit * 1100)));
      if (first) stars = Array.from({ length: want }, make);
      else {
        stars = stars.slice(0, want);
        while (stars.length < want) stars.push(make());
      }
    },
    frame(t, dt) {
      g.clearRect(0, 0, W, H);
      for (const s of stars) {
        // slow drift, nearer stars move faster (parallax)
        s.x += (4 + s.z * 16) * U * dt;
        s.y -= (1 + s.z * 5) * U * dt;
        if (s.x > W + 4) s.x -= W + 8;
        if (s.y < -4) s.y += H + 8;
        const tw = 0.65 + 0.35 * Math.sin(t * s.sp + s.tw);
        const a = (0.25 + s.z * 0.75) * tw;
        const size = s.r * 6;
        g.globalAlpha = a;
        g.drawImage(sprites[s.tint], s.x - size / 2, s.y - size / 2, size, size);
      }
      // the odd shooting star
      nextShoot -= dt;
      if (!shoot && nextShoot <= 0) {
        const ang = rand(0.35, 0.6);
        const sp = rand(700, 1000) * U;
        shoot = { x: rand(0.1, 0.8) * W, y: rand(0, 0.35) * H, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0 };
        nextShoot = rand(7, 16);
      }
      if (shoot) {
        shoot.life += dt;
        shoot.x += shoot.vx * dt;
        shoot.y += shoot.vy * dt;
        const fade = Math.max(0, 1 - shoot.life / 0.9);
        const tail = 0.12;
        const grd = g.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * tail, shoot.y - shoot.vy * tail);
        grd.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
        grd.addColorStop(1, "rgba(255,255,255,0)");
        g.globalAlpha = 1;
        g.strokeStyle = grd;
        g.lineWidth = 1.6 * U;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(shoot.x, shoot.y);
        g.lineTo(shoot.x - shoot.vx * tail, shoot.y - shoot.vy * tail);
        g.stroke();
        if (fade <= 0) shoot = null;
      }
      g.globalAlpha = 1;
    },
  };
}

/* ---------------------------------------------------------------- Code rain */

// Hex, binary and code punctuation: reads as "data", not as any particular film's look.
const GLYPHS = "0123456789ABCDEF01010110{}[]()<>/=+-*;:$#&|!?_~".split("");
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

type Drop = { x: number; y: number; speed: number; len: number; size: number; cells: string[]; dim: number };

function codeEngine(canvas: HTMLCanvasElement): Engine {
  const g = canvas.getContext("2d")!;
  let W = 0, H = 0, U = 1;
  let drops: Drop[] = [];
  let acc = 0;
  const make = (x: number, size: number, dim: number, scatter: boolean): Drop => {
    const len = (rand(8, 26) | 0);
    return { x, y: scatter ? rand(-H, H) : rand(-H * 0.6, 0), speed: rand(7, 16) * (dim < 1 ? 0.7 : 1), len, size, cells: Array.from({ length: len }, glyph), dim };
  };
  const build = () => {
    drops = [];
    // a back layer of small dim columns and a front layer of bigger, brighter ones
    for (const [px, dim] of [[11, 0.45], [16, 1]] as const) {
      const size = px * U;
      const cols = Math.ceil(W / size);
      for (let i = 0; i < cols; i++) if (Math.random() < (dim < 1 ? 0.6 : 0.65)) drops.push(make(i * size + size / 2, size, dim, true));
    }
  };
  return {
    resize(w, h, unit) {
      const changed = Math.abs(w - W) > 2;
      W = w; H = h; U = unit;
      if (changed || !drops.length) build();
    },
    frame(t, dt) {
      g.clearRect(0, 0, W, H);
      g.textAlign = "center";
      g.textBaseline = "middle";
      acc += dt;
      const mutate = acc > 0.08;
      if (mutate) acc = 0;
      let lastSize = 0;
      for (const d of drops) {
        if (d.size !== lastSize) {
          g.font = `600 ${d.size}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
          lastSize = d.size;
        }
        d.y += d.speed * d.size * dt;
        const head = Math.floor(d.y / d.size);
        if ((head - d.len) * d.size > H) {
          Object.assign(d, make(d.x, d.size, d.dim, false));
          continue;
        }
        if (mutate) {
          // cells flicker as the stream passes; the head always shows a fresh glyph
          for (let k = 0; k < 2; k++) d.cells[(Math.random() * d.len) | 0] = glyph();
        }
        for (let i = 0; i < d.len; i++) {
          const row = head - i;
          const y = row * d.size + d.size / 2;
          if (y < -d.size || y > H + d.size) continue;
          const fade = 1 - i / d.len;
          const ch = d.cells[(row % d.len + d.len) % d.len];
          if (i === 0) {
            g.globalAlpha = 0.95 * d.dim;
            g.fillStyle = "#e6fff2";
            g.fillText(ch, d.x, y);
            g.globalAlpha = 0.35 * d.dim;
            g.fillStyle = "#5dffb0";
            g.fillText(ch, d.x, y + 0.5);
          } else {
            g.globalAlpha = Math.pow(fade, 1.4) * 0.85 * d.dim;
            g.fillStyle = i < 3 ? "#7dffc0" : "#18e07a";
            g.fillText(ch, d.x, y);
          }
        }
      }
      g.globalAlpha = 1;
    },
  };
}

export function createEngine(kind: string, canvas: HTMLCanvasElement): Engine | null {
  switch (kind) {
    case "flames": return shaderEngine(canvas, FLAMES);
    case "aurora": return shaderEngine(canvas, AURORA);
    case "stars": return starsEngine(canvas);
    case "ripple": return shaderEngine(canvas, RIPPLE);
    case "code": return codeEngine(canvas);
    default: return null;
  }
}
