/* Iffy Studio lab: the 3D scenes the three prototypes share.
   Every scene is built in code from three.js primitives (plus your real portrait, videos and cast).
   A scene is SCENES.name(ctx, style) -> { scene, camera, update }.  style is one of STYLES. */
(function () {
  'use strict';
  var SC = window.SCENES = {}, V3 = THREE.Vector3;
  var STYLES = window.STYLES = {
    noir: { a: 0xff4d00, b: 0xffb02e, rim: 0xfff0d8, metal: .2, rough: .2, soft: 0, glow: '255,120,30', dark: true, ink: 0x140803 },
    clay: { a: 0xff5a0a, b: 0xff9d2e, rim: 0xffffff, metal: 0, rough: .55, soft: .75, glow: '110,55,20', dark: false, ink: 0x3a2214 }
  };
  var loader = new THREE.TextureLoader();
  function tex(url, cb) { var t = loader.load(url, cb); t.encoding = THREE.sRGBEncoding; return t; }
  function base(fov, z) { var s = new THREE.Scene(), c = new THREE.PerspectiveCamera(fov || 32, 1, .1, 100); c.position.set(0, 0, z || 9); return { scene: s, camera: c }; }
  function std(ctx, st, color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: color, metalness: st.metal, roughness: st.rough, envMap: ctx.env, envMapIntensity: st.dark ? 1.15 : .5 }, o || {})); }
  function lights(scene, st) {
    if (st.noLights) return;   // the host scene brings its own lights
    scene.add(new THREE.HemisphereLight(0xfff0e0, st.dark ? 0x301408 : 0xd9b090, st.dark ? .35 : .55));
    var k = new THREE.DirectionalLight(0xffffff, st.dark ? .9 : .75); k.position.set(3, 5, 6); scene.add(k);
  }
  /* keeps an object inside a narrow (phone) rectangle: scale down when the aspect is below 1 */
  function fit(aspect, need) { return Math.min(1, aspect / need); }
  /* narrow windows (phones): 1 = wide, .5 = very narrow. Scenes use it to tilt and stack instead of spreading sideways */
  function nar(aspect) { return Math.max(.5, Math.min(1, aspect / 1.5)); }
  /* scale so a scene whose half width is `half` world units fits, and may grow a little when there is room */
  function fitW(aspect, half) { return Math.min(1.3, aspect * 2.58 * .92 / half); }
  function glowDisc(st, size) {
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(' + st.glow + ',' + (st.dark ? .55 : .28) + ')'); g.addColorStop(1, 'rgba(' + st.glow + ',0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m;
  }

  /* ---- hero: the portrait inside a liquid blob, with glossy satellites ---- */
  SC.hero = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var blob = ctx.S.blob({ a: st.a, b: st.b, rim: st.rim, soft: st.soft, amp: .3, alpha: false });
    blob.scale.set(2.1, 2.1, .34); blob.position.z = -.35; g.add(blob);   // a flat liquid disc behind the portrait
    var mk = document.createElement('canvas'); mk.width = mk.height = 256; var c = mk.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256);
    var gd = c.createRadialGradient(128, 128, 60, 128, 128, 126); gd.addColorStop(0, '#fff'); gd.addColorStop(.62, '#fff'); gd.addColorStop(1, '#000');
    c.fillStyle = gd; c.fillRect(0, 0, 256, 256);
    var pm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: tex('../site/assets/img/portrait.jpg'), alphaMap: new THREE.CanvasTexture(mk), transparent: true }));
    pm.position.z = .35; g.add(pm);
    var sats = [], geos = [new THREE.TorusGeometry(.34, .13, 24, 48), new THREE.TorusKnotGeometry(.26, .09, 120, 16), new THREE.IcosahedronGeometry(.22, 3), new THREE.TorusGeometry(.2, .08, 20, 40)];
    for (var i = 0; i < 4; i++) {
      var m = new THREE.Mesh(geos[i], std(ctx, st, i % 2 ? st.b : st.a)); g.add(m);
      sats.push({ m: m, r: 2.1 + i * .17, sp: .22 + i * .07, ph: i * 1.7, y: (i - 1.5) * .9 });
    }
    var ring = new THREE.Mesh(new THREE.TorusGeometry(2.75, .012, 8, 200), new THREE.MeshBasicMaterial({ color: st.b, transparent: true, opacity: .8 }));
    ring.position.z = -1.2; ring.rotation.x = .85; g.add(ring);   // stays behind the portrait: never a line across the eyes
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        var f = fit(b.camera.aspect, 1.1); g.scale.setScalar(f);
        blob.userData.u.uT.value = t;
        var q = (i.p - .5) * 2;   // -1 .. 1 through the view
        g.rotation.y = i.ptr.x * .5 + q * .35; g.rotation.x = i.ptr.y * .3; g.position.y = q * .5;
        pm.rotation.y = -i.ptr.x * .12;
        ring.rotation.z = t * .3; ring.rotation.x = .85 + Math.sin(t * .5) * .12;
        sats.forEach(function (s) { var a = t * s.sp + s.ph + q * 1.2; s.m.position.set(Math.cos(a) * s.r, s.y + Math.sin(a * 1.3) * .35, Math.sin(a) * 1.2 + .6); s.m.rotation.x = t * .5 + s.ph; s.m.rotation.y = t * .4; });
      }
    };
  };

  /* ---- 01 AI agents: chat bubbles orbiting a glowing core ---- */
  SC.agents = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var core = ctx.S.blob({ a: st.a, b: st.b, rim: st.rim, soft: st.soft, amp: .18, freq: 1.6, detail: 28 }); core.scale.setScalar(.62); g.add(core);
    var bub = [], bg = ctx.S.slab(1.55, .92, .3, .3, .07), bar = new THREE.BoxGeometry(1, .09, .05);
    for (var i = 0; i < 5; i++) {
      var m = new THREE.Mesh(bg, std(ctx, st, i % 2 ? st.a : st.b, { roughness: st.rough + .1 }));
      var inkM = new THREE.MeshStandardMaterial({ color: st.dark ? 0x2a1206 : 0x5a3320, roughness: .5 });
      [[.95, .26], [.7, 0], [.45, -.26]].forEach(function (L) { var r = new THREE.Mesh(bar, inkM); r.scale.x = L[0]; r.position.set(-.55 * (1 - L[0]) * .6, L[1], .32); m.add(r); });
      var tail = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), m.material); tail.position.set(i % 2 ? .55 : -.55, -.5, 0); tail.rotation.z = Math.PI / 4; m.add(tail);
      g.add(m); bub.push(m);
    }
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        var asp = b.camera.aspect, cx = nar(asp), Rx = 2.15 * cx + .2, rz = (1 - cx) * 1.15;
        g.scale.setScalar(fitW(asp, (Rx + 1.0) * Math.cos(rz) + 1.2 * Math.sin(rz)));
        core.userData.u.uT.value = t; core.scale.setScalar(.62 + Math.sin(t * 2) * .03);
        g.rotation.y = i.ptr.x * .5; g.rotation.x = i.ptr.y * .3 + .1; g.rotation.z = rz;
        var spin = t * .35 + i.p * 3;
        bub.forEach(function (m, k) {
          var a = spin + k * (Math.PI * 2 / 5);
          m.position.set(Math.cos(a) * Rx, Math.sin(a * 2 + k) * .5, Math.sin(a) * Rx * .6);
          m.rotation.y = Math.sin(a) * .22 + i.ptr.x * .2; m.rotation.x = -.05; m.rotation.z = Math.sin(a + k) * .08; m.scale.setScalar(.95 + .14 * Math.sin(a));
        });
      }
    };
  };

  /* ---- 02 automation: nodes joined by tubes, with packets running through ---- */
  SC.automation = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var P = [new V3(-2.6, -.6, 0), new V3(-.9, 1.0, .4), new V3(1.0, -.3, -.3), new V3(2.6, .9, .2)];
    var nodes = P.map(function (p, i) {
      var m = new THREE.Mesh(i % 2 ? new THREE.IcosahedronGeometry(.42, 2) : new THREE.TorusGeometry(.34, .15, 24, 48), std(ctx, st, i % 2 ? st.b : st.a)); m.position.copy(p); g.add(m); return m;
    });
    var curve = new THREE.CatmullRomCurve3(P, false, 'catmullrom', .5);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 120, .035, 8, false), new THREE.MeshBasicMaterial({ color: st.b, transparent: true, opacity: .55 })));
    var pk = [], pg = new THREE.OctahedronGeometry(.13, 0);
    for (var i = 0; i < 9; i++) { var m = new THREE.Mesh(pg, std(ctx, st, i % 2 ? st.a : st.b, { emissive: st.a, emissiveIntensity: .35 })); g.add(m); pk.push(m); }
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        var asp = b.camera.aspect, rz = (1 - nar(asp)) * 1.3;
        g.scale.setScalar(fitW(asp, 3.3 * Math.cos(rz) + 1.4 * Math.sin(rz)));
        g.rotation.z = rz; g.rotation.y = Math.sin(t * .4) * .35 + i.ptr.x * .5; g.rotation.x = i.ptr.y * .3 + (i.p - .5) * .5;
        nodes.forEach(function (n, k) { n.rotation.x = t * .6 + k; n.rotation.y = t * .5; n.scale.setScalar(1 + Math.sin(t * 2.4 + k * 1.3) * .07); });
        pk.forEach(function (m, k) { var u = ((t * .13 + k / pk.length + i.p * .4) % 1 + 1) % 1; m.position.copy(curve.getPoint(u)); m.rotation.x = t * 2 + k; m.rotation.y = t * 1.5; });
      }
    };
  };

  /* ---- 03 AI video: a fan of real video cards ---- */
  SC.video = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var files = ['ugc-watch', 'ugc-icecream', 'ugc-bottle'], cards = [];
    files.forEach(function (f, i) {
      var v = ctx.S.video('../site/assets/video/' + f + '.mp4'), c = new THREE.Group();
      var frame = new THREE.Mesh(ctx.S.slab(1.62, 2.82, .16, .06, .03), std(ctx, st, st.dark ? 0x120703 : 0xffffff, { roughness: .4 })); frame.position.z = -.04; c.add(frame);
      var face = new THREE.Mesh(ctx.S.face(1.5, 2.7, .12), new THREE.MeshBasicMaterial({ map: v.tex, toneMapped: false })); face.position.z = .05; c.add(face);
      g.add(c); cards.push({ c: c, v: v });
    });
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        var asp = b.camera.aspect, cx = nar(asp), sp = 1.75 * cx + .15, rz = (1 - cx) * .9;
        g.scale.setScalar(fitW(asp, (sp + .95) * Math.cos(rz) + 1.5 * Math.sin(rz)));
        g.rotation.z = rz;
        var s = (i.p - .5) * 2;
        cards.forEach(function (k, n) {
          k.v.touch(t);
          var o = n - 1;
          k.c.position.set(o * (sp + s * .2), Math.sin(t * .8 + n * 2) * .12 - Math.abs(o) * .12, -Math.abs(o) * .5);
          k.c.rotation.y = -o * (.28 - s * .1) + i.ptr.x * .35; k.c.rotation.z = -o * .05; k.c.rotation.x = i.ptr.y * .2;
        });
      }
    };
  };

  /* ---- 04 3D characters: the live Naija cast ---- */
  SC.cast = function (ctx, st) {
    var D = 10, b = base(30, D); b.camera.position.set(0, .25, D); b.camera.lookAt(0, 0, 0);
    var cast = IFFY_CAST.create(THREE, { pmrem: ctx.pmrem, scale: 1 });
    var g = new THREE.Group(); g.add(cast.group); b.scene.add(g);
    var disc = glowDisc(st, 5.2); disc.position.y = .01; g.add(disc);
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        var vh = 2 * D * Math.tan(15 * Math.PI / 180), s = Math.min(.94 * vh * b.camera.aspect / 4.1, .9 * vh / 2.3);
        s *= (st.sizeMul || 1); cast.setFit(s); g.position.y = -1.12 * s; disc.scale.setScalar(s);
        g.rotation.y = (i.p - .5) * .25;
        cast.update(t, { x: i.ptr.x, y: i.ptr.y });
      }
    };
  };

  /* ---- 05 websites: a browser window with your real store screenshot ---- */
  SC.web = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var win = new THREE.Group(); g.add(win);
    var body = new THREE.Mesh(ctx.S.slab(4.1, 2.75, .2, .12, .05), std(ctx, st, st.dark ? 0x1c0d06 : 0xffffff, { roughness: .35 })); win.add(body);
    var shot = new THREE.Mesh(ctx.S.face(3.8, 2.1, .1), new THREE.MeshBasicMaterial({ map: tex('../site/assets/img/bagups.webp'), toneMapped: false })); shot.position.set(0, -.2, .12); win.add(shot);
    [0xff5f57, 0xffbd2e, 0x28c940].forEach(function (c, i) { var d = new THREE.Mesh(new THREE.CircleGeometry(.07, 20), new THREE.MeshBasicMaterial({ color: c })); d.position.set(-1.8 + i * .22, 1.14, .13); win.add(d); });
    var chips = [], cg = ctx.S.slab(1.05, .42, .14, .1, .03);
    for (var i = 0; i < 4; i++) { var c = new THREE.Mesh(cg, std(ctx, st, i % 2 ? st.a : st.b)); g.add(c); chips.push(c); }
    var sp = [[-2.3, 1.3, 1.0], [2.3, .7, 1.2], [-2.1, -1.4, 1.1], [2.2, -1.2, .8]];
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        g.scale.setScalar(fitW(b.camera.aspect, 2.95));
        win.rotation.y = i.ptr.x * .45 + (i.p - .5) * .6; win.rotation.x = i.ptr.y * .3 - .05; win.position.y = Math.sin(t * .9) * .08;
        chips.forEach(function (c, k) { c.position.set(sp[k][0], sp[k][1] + Math.sin(t * 1.1 + k * 1.7) * .12, sp[k][2]); c.rotation.y = -.3 + Math.sin(t * .6 + k) * .2; c.rotation.z = Math.sin(t * .7 + k) * .08; });
      }
    };
  };

  /* ---- proof: a pulsing orb inside slow gold rings, with small stars ---- */
  SC.proof = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var orb = ctx.S.blob({ a: st.a, b: st.b, rim: st.rim, soft: st.soft, amp: .42, freq: .85 }); orb.scale.setScalar(1.55); g.add(orb);
    var rings = [], stars = [];
    for (var i = 0; i < 3; i++) {
      var r = new THREE.Mesh(new THREE.TorusGeometry(2.3 + i * .5, .02, 8, 180), new THREE.MeshBasicMaterial({ color: st.b, transparent: true, opacity: .75 - i * .15 }));
      r.rotation.set(1 + i * .6, i * .8, 0); g.add(r); rings.push(r);
    }
    for (var j = 0; j < 5; j++) { var s = new THREE.Mesh(new THREE.OctahedronGeometry(.16, 0), std(ctx, st, st.b, { emissive: st.a, emissiveIntensity: .4 })); g.add(s); stars.push(s); }
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        g.scale.setScalar(fit(b.camera.aspect, 1.15));
        orb.userData.u.uT.value = t; orb.scale.setScalar(1.55 + Math.sin(t * 1.6) * .05);
        rings.forEach(function (r, k) { r.rotation.z = t * (.25 + k * .1); r.rotation.x = 1 + k * .6 + Math.sin(t * .4 + k) * .15; });
        stars.forEach(function (s, k) { var a = t * .5 + k * 1.26; s.position.set(Math.cos(a) * 2.9, Math.sin(a * 1.4 + k) * 1.1, Math.sin(a) * 1.6); s.rotation.x = t * 1.4 + k; s.rotation.y = t; });
        g.rotation.y = i.ptr.x * .5; g.rotation.x = i.ptr.y * .3;
      }
    };
  };

  /* ---- a lone glossy knot, for big calls to action ---- */
  SC.knot = function (ctx, st) {
    var b = base(32, 9), g = new THREE.Group(); b.scene.add(g); lights(b.scene, st);
    var k = new THREE.Mesh(new THREE.TorusKnotGeometry(1.15, .42, 260, 36), std(ctx, st, st.a, { metalness: st.dark ? .35 : 0 })); g.add(k);
    return {
      scene: b.scene, camera: b.camera,
      update: function (dt, t, i) {
        g.scale.setScalar(fit(b.camera.aspect, .8));
        k.rotation.x = t * .25 + (i.p - .5) * 2; k.rotation.y = t * .35 + i.ptr.x * 1.2; g.rotation.x = i.ptr.y * .4;
      }
    };
  };
})();
