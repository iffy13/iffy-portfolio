/* Iffy Studio lab: one shared 3D stage.
   ONE fixed WebGL canvas. Every section that wants 3D marks an element, and the stage draws that
   element's scene into the element's own rectangle on every frame. The 3D therefore scrolls WITH the
   section: on a phone it is simply part of the stacked layout, so there are no empty screens and no
   pinned timeline to fight.
   Needs three r128 (global THREE). The lab never ships: it lives outside site/. */
(function () {
  'use strict';
  var S = window.STAGE = { items: [], ptr: { x: 0, y: 0 }, time: 0, ready: false };
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var cv, r, W = 1, H = 1, last = 0, ptrT = { x: 0, y: 0 };

  S.init = function (opts) {
    opts = opts || {};
    cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + (opts.front ? 5 : 0);
    document.body.appendChild(cv);
    r = S.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = opts.tone === 'none' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = opts.exposure || 1;
    r.setClearColor(0x000000, 0);
    S.pmrem = new THREE.PMREMGenerator(r);
    S.env = makeEnv(opts.light);
    size();
    addEventListener('resize', size);
    addEventListener('pointermove', function (e) { ptrT.x = e.clientX / innerWidth - .5; ptrT.y = e.clientY / innerHeight - .5; }, { passive: true });
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); S.ready = false; });
    cv.addEventListener('webglcontextrestored', function () { S.env = makeEnv(opts.light); S.items.forEach(function (it) { it.o.restore && it.o.restore(); }); S.ready = true; });
    S.ready = true;
    requestAnimationFrame(frame);
    return S;
  };

  function size() {
    W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.75 : 2));
    r.setSize(W, H, false);
  }

  /* a small studio built from glowing panels, turned into an environment map for glossy materials */
  function makeEnv(light) {
    var es = new THREE.Scene(), C = function (c, k) { return new THREE.Color(c).multiplyScalar(k); };
    var room = new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: light ? C(0xffeedd, .9) : C(0x1a0a04, 1), side: THREE.BackSide }));
    es.add(room);
    function panel(w, h, x, y, z, col, k) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(col, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m);
    }
    panel(14, 5, 0, 12, 4, 0xfff4e6, light ? 3 : 7);      // soft box above
    panel(3, 14, -12, 1, 3, 0xff8a2a, light ? 2.2 : 6);    // orange strip on the left
    panel(3, 12, 12, 0, -2, 0xffd9a8, light ? 2 : 4);      // warm rim on the right
    panel(16, 4, 0, -10, 6, 0xff6a10, light ? .8 : 1.4);   // low bounce
    var t = S.pmrem.fromScene(es, .04).texture;
    return t;
  }

  /* add(el, build): build(ctx) returns { scene, camera, update(dt, t, info), restore() } */
  S.add = function (el, build) {
    var o = build({ THREE: THREE, S: S, env: S.env, pmrem: S.pmrem });
    var it = { el: el, o: o, vis: false };
    S.items.push(it);
    return it;
  };

  function frame(now) {
    requestAnimationFrame(frame);
    if (!S.ready) return;
    var t = now / 1000, dt = Math.min(.05, t - last); last = t; S.time = t;
    S.ptr.x += (ptrT.x - S.ptr.x) * .06; S.ptr.y += (ptrT.y - S.ptr.y) * .06;
    r.setScissorTest(false); r.clear();
    r.setScissorTest(true);
    for (var i = 0; i < S.items.length; i++) {
      var it = S.items[i], b = it.el.getBoundingClientRect();
      if (b.bottom < -40 || b.top > H + 40 || b.width < 2 || b.height < 2) { it.vis = false; continue; }
      it.vis = true;
      var x = b.left, y = H - b.bottom, w = b.width, h = b.height;
      r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
      var cam = it.o.camera; cam.aspect = w / h; cam.updateProjectionMatrix();
      /* p: 0 when the section enters at the bottom, 1 when it has left at the top */
      var p = Math.max(0, Math.min(1, (H - b.top) / (H + b.height)));
      if (it.o.update) it.o.update(dt, t, { p: p, ptr: S.ptr, w: w, h: h, still: still });
      r.render(it.o.scene, cam);
    }
  }

  /* ---------- shared pieces for scenes ---------- */
  var NOISE = [
    'vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}',
    'vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}',
    'vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}',
    'float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);',
    'vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;',
    'vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;',
    'i=mod289(i);vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));',
    'float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);',
    'vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);',
    'vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));',
    'vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    'vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);',
    'vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;',
    'vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;',
    'return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}'
  ].join('\n');

  /* a liquid blob: a sphere pushed in and out by 3D noise, shaded by a gradient and a bright rim */
  S.blob = function (opts) {
    opts = opts || {};
    var u = {
      uT: { value: 0 }, uAmp: { value: opts.amp || .32 }, uFreq: { value: opts.freq || 1.1 },
      uA: { value: new THREE.Color(opts.a || 0xff5a0a) }, uB: { value: new THREE.Color(opts.b || 0xffc24a) },
      uRim: { value: new THREE.Color(opts.rim || 0xfff1dc) }, uSoft: { value: opts.soft || 0 }
    };
    var mat = new THREE.ShaderMaterial({
      uniforms: u, transparent: !!opts.alpha, extensions: { derivatives: true },
      vertexShader: NOISE + '\nuniform float uT,uAmp,uFreq;varying vec3 vP;varying vec3 vN;varying float vD;\n' +
        'void main(){vec3 p=position;float d=snoise(p*uFreq+vec3(0.,uT*.35,uT*.2));d+=.5*snoise(p*uFreq*2.1-vec3(uT*.3,0.,uT*.25));' +
        'vec3 q=p+normal*d*uAmp;vD=d;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(q,1.);vP=mv.xyz;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform vec3 uA,uB,uRim;uniform float uSoft;varying vec3 vP;varying vec3 vN;varying float vD;\n' +
        'void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));n=normalize(mix(n,normalize(vN),uSoft));vec3 v=normalize(-vP);\n' +
        'float f=pow(1.-max(dot(n,v),0.),2.4);float l=max(dot(n,normalize(vec3(.4,.8,.6))),0.);\n' +
        'vec3 c=mix(uA,uB,smoothstep(-.6,.9,vD)*.8+l*.35);c+=uRim*f*.75;c+=pow(max(dot(reflect(-normalize(vec3(.4,.8,.6)),n),v),0.),24.)*.5;\n' +
        'gl_FragColor=vec4(c,1.);}'
    });
    var m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, opts.detail || 40), mat);
    m.userData.u = u;
    return m;
  };

  /* a rounded rectangle slab, used for chat bubbles, phones and browser windows */
  function rrShape(w, h, rad) {
    var s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + rad, y); s.lineTo(x + w - rad, y); s.quadraticCurveTo(x + w, y, x + w, y + rad);
    s.lineTo(x + w, y + h - rad); s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    s.lineTo(x + rad, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rad);
    s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y);
    return s;
  }
  S.slab = function (w, h, rad, depth, bevel) {
    var g = new THREE.ExtrudeGeometry(rrShape(w, h, rad), { depth: depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 });
    g.center(); return g;
  };
  /* a flat rounded plane with proper 0..1 UVs, for video and image faces */
  S.face = function (w, h, rad) {
    var g = new THREE.ShapeGeometry(rrShape(w, h, rad), 10), p = g.attributes.position, uv = g.attributes.uv;
    for (var i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
    return g;
  };

  /* a looping muted video as a texture, played only while its scene is being drawn */
  S.video = function (src, poster) {
    var v = document.createElement('video');
    v.src = src; v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.crossOrigin = 'anonymous';
    if (poster) v.poster = poster;
    var tex = new THREE.VideoTexture(v); tex.encoding = THREE.sRGBEncoding; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    var seen = 0;
    var api = {
      tex: tex, el: v,
      touch: function (t) { seen = t; if (v.paused && !still) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { }); } }
    };
    setInterval(function () { if (!v.paused && S.time - seen > .7) v.pause(); }, 400);
    return api;
  };

  S.still = still;
})();
