// 猫VS犬ベンチ — 戦闘の見た目。斬撃・弾・火花・回復・体力バーは使い回し、同時に出す数を上限する。
import * as THREE from './vendor/three.module.min.js';
import { skillName } from './skills.js?v=20261209154622';
import { createSpellFx, ELEM_CSS } from './spellfx.js?v=20261209154622';

const BAR_MAX = 28;

function packDecode(p) {
  p = p | 0;
  return {
    job: p & 15,
    team: (p >> 4) & 1,
    boss: (p >> 5) & 1,
    dmg: (p >> 6) & 255,
    elem: (p >> 14) & 15,
    crit: (p >> 18) & 1,
    shape: (p >> 19) & 63,
  };
}

export function createCombatFx(scene, camera) {
  const spell = createSpellFx(scene, camera);
  let fxQ = 2;
  let held = false;
  const slashGeo = new THREE.PlaneGeometry(1, 0.16);
  const sparkGeo = new THREE.SphereGeometry(0.08, 6, 4);
  const geos = {
    0: new THREE.BoxGeometry(0.2, 0.16, 0.18),
    1: new THREE.SphereGeometry(0.14, 8, 6),
    2: new THREE.ConeGeometry(0.18, 0.46, 4),
    3: new THREE.SphereGeometry(0.16, 8, 6),
    4: new THREE.BoxGeometry(0.08, 0.34, 0.12),
    5: new THREE.BoxGeometry(0.07, 0.07, 0.72),
    6: new THREE.SphereGeometry(0.15, 8, 5),
    7: new THREE.SphereGeometry(0.15, 8, 6),
    8: new THREE.RingGeometry(0.08, 0.22, 14),
    9: new THREE.ConeGeometry(0.09, 0.58, 6),
    10: new THREE.TorusGeometry(0.18, 0.045, 6, 12),
    11: new THREE.ConeGeometry(0.2, 0.55, 6),
    12: new THREE.SphereGeometry(0.09, 6, 4),
  };
  const elemTrail = (elem, team) => {
    const hex = [0, 0xff4a12, 0x3ec8ff, 0x9a4bff, 0xc47a32, 0x6a32c8, 0xffc14a, 0xffd36a, 0x3ddea0, 0xff7ab8];
    return hex[elem] || (team ? 0x3aa0ff : 0xff6a1a);
  };
  const cols = {
    0: 0xffb000, 1: 0xff5a00, 2: 0x3ecbff, 3: 0xff2a00, 4: 0x4ad8ff, 5: 0xffe000,
    6: 0xffc400, 7: 0xd24bff, 8: 0x39ff6a, 9: 0xff46c8,
  };
  const glowMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.58, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  const softMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });

  const campL = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 26), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  const campR = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 26), new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
  campL.rotation.x = -Math.PI / 2; campL.position.set(-2.4, 0.32, -8); campL.renderOrder = 1;
  campR.rotation.x = -Math.PI / 2; campR.position.set(2.4, 0.32, -8); campR.renderOrder = 1;
  scene.add(campL, campR);
  const ringGeo = new THREE.RingGeometry(0.28, 0.48, 24);
  const rings = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(ringGeo, softMat(0xff5a18));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5;
    scene.add(m);
    rings.push({ m, life: 0, max: 0.4, grow: 1, flat: 1 });
  }
  const pillGeo = new THREE.CylinderGeometry(0.16, 0.32, 1.8, 8, 1, true);
  const pills = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(pillGeo, softMat(0x22b85a));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 5;
    scene.add(m);
    pills.push({ m, life: 0, max: 0.45 });
  }
  const markGeo = new THREE.RingGeometry(0.1, 0.2, 16);
  const markMat = new THREE.MeshBasicMaterial({ color: 0xffaa44 });
  const marks = new THREE.InstancedMesh(markGeo, markMat, 16);
  marks.count = 0; marks.frustumCulled = false; marks.renderOrder = 8;
  const markCol = new THREE.InstancedBufferAttribute(new Float32Array(16 * 3), 3);
  marks.instanceColor = markCol;
  scene.add(marks);
  const slashes = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(slashGeo, glowMat(0xff3d00));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
    scene.add(m);
    slashes.push({ m, life: 0, max: 0.22 });
  }
  const elemFrag = /* glsl */`
    varying vec2 vUv; varying vec3 vP;
    uniform float uTime; uniform float uKind; uniform float uOp;
    void main(){
      float k = uKind;
      float r = length(vP);
      vec3 col = vec3(1.0, 0.4, 0.05);
      float a = smoothstep(0.85, 0.15, r);
      if (k < 3.5) {
        col = mix(vec3(1.0, 0.62, 0.05), vec3(0.92, 0.16, 0.0), smoothstep(0.08, 0.42, r));
        col = mix(col, vec3(0.32, 0.03, 0.0), smoothstep(0.4, 0.82, r));
        a *= 0.75 + 0.25 * sin(uTime * 18.0 + vP.y * 12.0);
      } else if (k < 4.5) {
        col = mix(vec3(0.55, 0.9, 1.0), vec3(0.15, 0.35, 0.95), smoothstep(0.1, 0.6, r));
        a *= step(0.08, abs(fract(vP.y * 4.0 + uTime) - 0.5));
      } else if (k < 5.5) {
        float flick = 0.65 + 0.35 * step(0.5, fract(uTime * 24.0 + vUv.x * 3.0));
        col = mix(vec3(0.35, 0.15, 0.85), vec3(0.45, 0.9, 1.0), smoothstep(0.25, 0.0, abs(vP.x)));
        a *= flick * smoothstep(0.7, 0.05, abs(vP.x));
      } else if (k < 6.5) {
        col = mix(vec3(0.55, 0.32, 0.12), vec3(0.85, 0.45, 0.1), vUv.y);
        a *= smoothstep(0.8, 0.2, r);
      } else if (k < 7.5) {
        col = mix(vec3(0.15, 0.0, 0.2), vec3(0.62, 0.15, 0.95), smoothstep(0.0, 0.7, r));
        a *= 0.8 + 0.2 * sin(uTime * 10.0 + r * 8.0);
      } else if (k < 8.5) {
        col = mix(vec3(0.1, 0.85, 0.35), vec3(0.7, 1.0, 0.4), smoothstep(0.2, 0.7, vUv.y));
        a *= 0.7 + 0.3 * sin(uTime * 12.0 + vP.x * 9.0);
      } else {
        col = mix(vec3(0.95, 0.75, 0.2), vec3(1.0, 0.45, 0.55), vUv.y);
        a *= 0.85;
      }
      if (a < 0.04) discard;
      gl_FragColor = vec4(col * uOp, a * uOp);
    }`;
  const elemVert = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  const shots = [];
  for (let i = 0; i < 22; i++) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uKind: { value: 3 }, uOp: { value: 0.92 } }, vertexShader: elemVert, fragmentShader: elemFrag });
    const m = new THREE.Mesh(geos[3], mat);
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
    scene.add(m);
    shots.push({ m, life: 0, dur: 0.36, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, kind: 3, boss: 0 });
  }
  const sparks = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(sparkGeo, glowMat(0xff5a00));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 7;
    scene.add(m);
    sparks.push({ m, life: 0, max: 0.28, vy: 0.6 });
  }

  const barGeo = new THREE.PlaneGeometry(0.62, 0.075);
  const barMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true,
    vertexShader: `
      attribute float aFill; attribute float aTeam;
      varying float vFill; varying float vTeam; varying vec2 vUv;
      void main() {
        vFill = aFill; vTeam = aTeam; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      precision mediump float;
      varying float vFill; varying float vTeam; varying vec2 vUv;
      void main() {
        vec3 bg = vec3(0.12, 0.08, 0.06);
        vec3 fg = vTeam > 0.5 ? vec3(0.28, 0.62, 1.0) : vec3(1.0, 0.48, 0.16);
        if (vFill < 0.35) fg = vec3(1.0, 0.25, 0.18);
        float on = step(vUv.x, clamp(vFill, 0.0, 1.0));
        vec3 c = mix(bg, fg, on);
        float edge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        gl_FragColor = vec4(c, 0.92 * edge + 0.5);
      }`,
  });
  const bars = new THREE.InstancedMesh(barGeo, barMat, BAR_MAX);
  bars.count = 0; bars.frustumCulled = false; bars.renderOrder = 9;
  const aFill = new THREE.InstancedBufferAttribute(new Float32Array(BAR_MAX), 1);
  const aTeam = new THREE.InstancedBufferAttribute(new Float32Array(BAR_MAX), 1);
  aFill.setUsage(THREE.DynamicDrawUsage); aTeam.setUsage(THREE.DynamicDrawUsage);
  barGeo.setAttribute('aFill', aFill);
  barGeo.setAttribute('aTeam', aTeam);
  scene.add(bars);
  const dummy = new THREE.Object3D();

  const layer = document.createElement('div');
  layer.id = 'dmg-layer';
  document.body.appendChild(layer);
  const nums = [];
  for (let i = 0; i < 8; i++) {
    const el = document.createElement('div');
    el.className = 'dmg-num';
    layer.appendChild(el);
    nums.push({ el, life: 0, x: 0, y: 0, z: 0 });
  }
  let ni = 0, shake = 0, callText = '', callLife = 0, duelN = 0, duelBuf = null;
  const duelRings = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(ringGeo, softMat(0xff5a18));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 4;
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    duelRings.push(m);
  }
  const spotRing = new THREE.Mesh(ringGeo, softMat(0xe0a020));
  spotRing.visible = false; spotRing.frustumCulled = false; spotRing.renderOrder = 4;
  spotRing.rotation.x = -Math.PI / 2;
  scene.add(spotRing);
  let spotMark = null;
  let seenBuf = new Uint8Array(256);
  const proj = new THREE.Vector3();

  function freeSlot(pool) {
    for (let i = 0; i < pool.length; i++) if (pool[i].life <= 0) return pool[i];
    return pool[0];
  }

  function slash(x, y, z, x2, y2, z2, boss, team, tint) {
    const s = freeSlot(slashes);
    const m = s.m;
    m.position.set((x + x2) * 0.5, (y + y2) * 0.5 + 0.25, (z + z2) * 0.5);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(Math.atan2(x2 - x, 0.4) + (boss ? 0.4 : -0.6));
    const sc = boss ? 2.05 : 1.55;
    m.scale.set(sc, sc * 0.42, 1);
    m.material.color.setHex(tint != null ? tint : (team ? 0x3ec0ff : 0xff3d00));
    m.material.opacity = 1;
    m.visible = true;
    s.life = boss ? 0.34 : 0.22;
    s.max = s.life;
  }
  function shot(x, y, z, x2, y2, z2, kind, boss) {
    const s = freeSlot(shots);
    const m = s.m;
    const g = geos[kind] || geos[3];
    if (m.geometry !== g) m.geometry = g;
    if (m.material.uniforms) { m.material.uniforms.uKind.value = kind; m.material.uniforms.uOp.value = 0.94; }
    m.position.set(x, y, z);
    m.lookAt(x2, y2, z2);
    const sc = boss ? 1.7 : 1.15;
    m.scale.set(kind === 5 || kind === 9 ? sc * 1.2 : sc, sc, kind === 6 ? sc * 0.7 : sc);
    m.visible = true;
    s.life = boss ? 0.62 : 0.46;
    s.dur = s.life;
    s.ax = x; s.ay = y; s.az = z; s.bx = x2; s.by = y2; s.bz = z2;
    s.kind = kind; s.boss = boss;
  }
  function spark(x, y, z, kind, boss) {
    const s = freeSlot(sparks);
    const m = s.m;
    m.position.set(x, y, z);
    m.material.color.setHex(cols[kind] || 0xff5a00);
    m.material.opacity = 1;
    m.scale.setScalar(boss ? 1.1 : 0.65);
    m.visible = true;
    s.life = boss ? 0.32 : 0.2;
    s.max = s.life;
    s.vy = 0.8;
  }
  function ringAt(x, y, z, color, life, grow, flat) {
    if (grow > 1.4) {
      let big = 0;
      for (const r of rings) if (r.life > 0 && r.grow > 1.4) big++;
      if (big >= 3) return;
    }
    const s = freeSlot(rings);
    const m = s.m;
    m.position.set(x, y, z);
    if (flat) { m.rotation.set(-Math.PI / 2, 0, 0); } else m.quaternion.copy(camera.quaternion);
    m.material.color.setHex(color);
    m.material.opacity = 0.42;
    m.scale.setScalar(1);
    m.visible = true;
    s.life = Math.min(life, 0.22); s.max = s.life; s.grow = Math.min(grow, 1.2); s.flat = flat;
  }
  function pillar(x, y, z, color) {
    const s = freeSlot(pills);
    const m = s.m;
    m.position.set(x, y + 0.7, z);
    m.material.color.setHex(color);
    m.material.opacity = 0.4;
    m.scale.set(1, 1, 1);
    m.visible = true;
    s.life = 0.32; s.max = 0.32;
  }
  const STRAT = ['突撃！', '防衛！', '包囲陣！'];
  let showNum = true;
  function number(x, y, z, text, color, big, sizePx) {
    if (!showNum || z < -8.2) return;
    let yy = y + 0.35;
    for (let tries = 0; tries < 5; tries++) {
      let hit = false;
      for (const o of nums) {
        if (o.life <= 0.08) continue;
        if (Math.abs(o.x - x) < 0.55 && Math.abs(o.z - z) < 0.7 && Math.abs(o.y - yy) < 0.34) {
          if (o.el.textContent === text) return;
          yy += 0.4; hit = true; break;
        }
      }
      if (!hit) break;
    }
    const s = nums[ni]; ni = (ni + 1) % nums.length;
    s.el.textContent = text;
    s.el.style.color = color;
    s.el.style.fontSize = (sizePx || (big ? 16 : 12)) + 'px';
    s.life = big ? 0.62 : 0.5;
    s.x = x; s.y = yy; s.z = z;
  }

  const api = {
    reset() {
      for (const s of slashes) { s.life = 0; s.m.visible = false; }
      for (const s of shots) { s.life = 0; s.m.visible = false; }
      for (const s of sparks) { s.life = 0; s.m.visible = false; }
      for (const s of nums) { s.life = 0; s.el.style.opacity = '0'; }
      for (const s of rings) { s.life = 0; s.m.visible = false; }
      for (const s of pills) { s.life = 0; s.m.visible = false; }
      bars.count = 0; marks.count = 0; shake = 0; callLife = 0;
      spell.reset();
    },
    shakeVec() {
      const s = Math.max(shake, spell.shake || 0);
      return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s * 0.45, z: 0 };
    },
    setQuality(v) { fxQ = v | 0; spell.setQuality(fxQ); },
    hold(on) { held = !!on; spell.hold(on); },
    preview(kind) {
      spell.reset();
      for (const s of shots) { s.life = 0; s.m.visible = false; }
      if (kind === 'cast') {
        spell.preview('cast');
        shot(-1.15, 6.9, -0.35, 0.95, 6.4, -1.05, 5, 0);
        const s = shots[0];
        s.life = s.dur * 0.48;
        number(-1.15, 7.6, -0.35, 'サンダー', ELEM_CSS[5], false, 13);
        return;
      }
      if (kind === 'hell') {
        spell.preview('hell');
        number(-0.85, 7.9, -0.4, '業火', ELEM_CSS[3], false, 15);
        return;
      }
      spell.preview(kind);
    },
    call() { return callLife > 0 ? callText : ''; },
    showSpot(s) { spotMark = s && s.length >= 15 ? s : null; },
    showNumbers(v) {
      showNum = !!v;
      if (!showNum) for (const s of nums) { s.life = 0; s.el.style.opacity = '0'; }
    },
    syncDuels(arr) {
      duelN = 0;
      if (!arr) return;
      duelN = Math.min(12, arr.length / 6 | 0);
      duelBuf = arr;
    },
    syncMarks(arr) {
      if (!arr || !arr.length) { marks.count = 0; return; }
      const n = Math.min(16, arr.length / 7 | 0);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const o = i * 7;
        dummy.position.set(arr[o], arr[o + 1] + 0.35, arr[o + 2]);
        dummy.scale.setScalar(arr[o + 6] ? 1.4 : 0.9);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        marks.setMatrixAt(i, dummy.matrix);
        c.setHex(arr[o + 3] ? 0x4aa3ff : 0xff8a3d);
        marks.setColorAt(i, c);
      }
      marks.count = n;
      marks.instanceMatrix.needsUpdate = true;
      if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
    },
    push(arr) {
      if (!arr || !arr.length) return;
      const n = Math.min(arr.length / 8 | 0, 40);
      for (let i = 0; i < n; i++) {
        const o = i * 8;
        const type = arr[o] | 0;
        const x = arr[o + 1], y = arr[o + 2], z = arr[o + 3];
        const x2 = arr[o + 4], y2 = arr[o + 5], z2 = arr[o + 6];
        const info = packDecode(arr[o + 7]);
        if (type === 25 || type === 27 || type === 28 || type === 29) spell.push(type, x, y, z, x2, y2, z2);
        else if (type === 1) slash(x, y, z, x2, y2, z2, info.boss, info.team, elemTrail(info.elem, info.team));
        else if (type === 2) shot(x, y, z, x2, y2, z2, info.shape || info.elem || 3, info.boss);
        else if (type === 7) slash(x, y + 0.1, z, x2, y2 + 0.1, z2, info.boss, 1, 0x1a8cff);
        else if (type === 4) {
          const col = info.elem === 8 ? 0x22b85a : info.elem === 9 ? 0xd49212 : (info.team ? 0x1f7fe0 : 0xe85a14);
          pillar(x2 || x, y, z, col);
        }
        else if (type === 5) ringAt(x, y, z, 0xffc400, 0.36, 2.4, 1);
        else if (type === 6) ringAt(x, Math.max(0.4, y), z, info.boss ? 0xff3d8a : 0xff6a00, 0.34, info.boss ? 2.6 : 1.8, 1);
        else if (type === 8) ringAt(x, y, z, info.team ? 0x44d0ff : 0xff44aa, 0.36, 2.2, 1);
        else if (type === 9) { spark(x, y + 0.4, z, 3, 1); spark(x + 0.2, y + 0.7, z, 5, 1); ringAt(x, y, z, 0xff2244, 0.32, 2.4, 1); }
        else if (type === 10) ringAt(x, y, z, info.team ? 0x4aa3ff : 0xff6a2a, 0.7, 2.8, 1);
        else if (type === 11) spark(x, y, z, 4, 0);
        else if (type === 22) {
          const code = arr[o + 4];
          number(x, y, z, code > 2.5 ? '反撃' : code > 1.5 ? '受け' : '回避', '#f4fbff', false);
        }
        else if (type === 20) number(x, y, z, '勝利！', '#ffe14a', true);
        else if (type === 18) {
          const name = skillName(arr[o + 4]);
          if (name) {
            const col = ELEM_CSS[Math.max(0, Math.min(9, z2 | 0))];
            if (y2 > 1.5) spell.banner(name, col);
            else number(x, y + 0.2, z, name, col, y2 > 0.5, y2 > 0.5 ? 14 : 12);
          }
        }
        else if (type === 16) {
          const code = arr[o + 7] | 0;
          if (code >= 400) callText = (code % 10 ? '犬王、出陣！' : '猫王、出陣！');
          else if (code >= 200) { const tm = ((code - 200) / 10) | 0; const st = (code - 200) % 10; callText = (tm ? '犬軍：' : '猫軍：') + (STRAT[st] || ''); }
          else callText = (code >= 100 ? '犬' : '猫') + ((code % 100) || 1) + '戦隊';
          callLife = 1.6;
        }
        else if (type === 3) {
          spark(x2 || x, y2 || y, z2 || z, info.elem || 3, info.boss || info.crit);
          if (info.dmg > 0) {
            const heal = info.elem === 8;
            const big = !!(info.boss || info.crit);
            number(x2 || x, y2 || y, z2 || z, heal ? ('+' + info.dmg) : (info.crit ? ('会心 ' + info.dmg) : String(info.dmg)), heal ? '#b8ff9a' : (big ? '#ffe14a' : '#fff'), big);
          }
        }
      }
    },
    update(dt) {
      for (const s of slashes) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.m.material.opacity = Math.min(0.58, Math.max(0, s.life / s.max));
        s.m.rotateZ(dt * 8);
        if (s.life <= 0) s.m.visible = false;
      }
      for (const s of shots) {
        if (s.life <= 0) continue;
        if (!held) s.life -= dt;
        const u = 1 - Math.max(0, s.life / s.dur);
        s.m.position.set(s.ax + (s.bx - s.ax) * u, s.ay + (s.by - s.ay) * u, s.az + (s.bz - s.az) * u);
        if (s.m.material.uniforms) s.m.material.uniforms.uTime.value = performance.now() * 0.001;
        if (s.m.material.uniforms) s.m.material.uniforms.uOp.value = s.life < 0.08 ? s.life / 0.08 : 0.94;
        if (s.kind === 8 || s.kind === 10) {
          s.m.quaternion.copy(camera.quaternion);
          s.m.scale.setScalar(Math.min(1.8, (s.boss ? 1.35 : 1.0) * (0.7 + u * 0.45)));
        }
        if (s.kind === 3 && fxQ >= 2 && s.life > 0 && Math.random() < 0.28) spark(s.m.position.x, s.m.position.y, s.m.position.z, 3, 0);
        if (s.life <= 0) {
          s.m.visible = false;
          spell.impact(s.bx, s.by, s.bz, s.kind, s.boss);
        }
      }
      for (const s of rings) {
        if (s.life <= 0) continue;
        s.life -= dt;
        const u = 1 - Math.max(0, s.life / s.max);
        s.m.scale.setScalar(Math.min(1.8, 0.45 + u * s.grow * 0.7));
        s.m.material.opacity = Math.min(0.32, Math.max(0, s.life / s.max) * 0.4);
        if (s.life <= 0) s.m.visible = false;
      }
      for (const s of pills) {
        if (s.life <= 0) continue;
        s.life -= dt;
        const py = 0.35 + (1 - s.life / s.max) * 1.05;
        s.m.scale.set(0.55, py, 0.55);
        s.m.material.opacity = Math.min(0.7, Math.max(0, s.life / s.max) * 0.75);
        if (s.life <= 0) s.m.visible = false;
      }
      if (spotMark) {
        spotRing.visible = true;
        spotRing.position.set((spotMark[9] + spotMark[12]) * 0.5, (spotMark[10] + spotMark[13]) * 0.5 + 0.04, (spotMark[11] + spotMark[14]) * 0.5);
        spotRing.scale.setScalar(1.7);
        spotRing.material.opacity = 0.4;
      } else spotRing.visible = false;
      for (let i = 0; i < duelRings.length; i++) {
        const m = duelRings[i];
        if (!duelBuf || i >= duelN) { m.visible = false; continue; }
        const o = i * 6;
        m.visible = true;
        m.position.set((duelBuf[o] + duelBuf[o + 3]) * 0.5, (duelBuf[o + 1] + duelBuf[o + 4]) * 0.5, (duelBuf[o + 2] + duelBuf[o + 5]) * 0.5);
        m.scale.setScalar(1.05);
        m.material.opacity = 0.12;
        m.material.color.setHex(i % 2 ? 0xff3d00 : 0x2f9bff);
      }
      shake *= Math.exp(-dt * 5);
      spell.update(dt);
      if (callLife > 0) callLife -= dt;
      for (const s of sparks) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.m.position.y += s.vy * dt;
        s.m.scale.multiplyScalar(1 + dt * 1.5);
        if (s.m.scale.x > 1.15) s.m.scale.setScalar(1.15);
        s.m.material.opacity = Math.min(0.55, Math.max(0, s.life / s.max));
        if (s.life <= 0) s.m.visible = false;
      }
      for (const s of nums) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.y += dt * 0.45;
        proj.set(s.x, s.y, s.z).project(camera);
        if (proj.z < 1) {
          s.el.style.opacity = String(Math.max(0, s.life / 0.7));
          s.el.style.left = ((proj.x * 0.5 + 0.5) * innerWidth) + 'px';
          s.el.style.top = ((-proj.y * 0.5 + 0.5) * innerHeight) + 'px';
        } else s.el.style.opacity = '0';
        if (s.life <= 0) s.el.style.opacity = '0';
      }
    },
    /** カメラに近い生きている子とボスだけ、頭上に細い体力バー。 */
    syncBars(pose, meta, n, order) {
      if (!pose || !n) { bars.count = 0; return; }
      const picked = [];
      if (seenBuf.length < n) seenBuf = new Uint8Array(n);
      else seenBuf.fill(0, 0, n);
      const seen = seenBuf;
      const consider = (k) => {
        if (k < 0 || k >= n || seen[k]) return;
        const m4 = meta && meta.length >= (k + 1) * 4 ? meta : null;
        const b0 = m4 ? m4[k * 4] : 0;
        const ko = (b0 >> 1) & 1;
        if (ko) return;
        const boss = (b0 >> 2) & 1;
        const hp = m4 ? (m4[k * 4 + 3] / 255) : 1;
        const team = b0 & 1;
        seen[k] = 1;
        if (boss || picked.length < 22) picked.push({ k, boss, hp, team });
      };
      if (order) {
        for (let i = 0; i < order.length && i < n; i++) {
          const k = order[i] | 0;
          const b0 = meta && meta.length >= (k + 1) * 4 ? meta[k * 4] : 0;
          if ((b0 >> 2) & 1) consider(k);
        }
        for (let i = 0; i < order.length && picked.length < 22; i++) consider(order[i] | 0);
      } else {
        for (let k = 0; k < n && picked.length < 22; k++) consider(k);
      }
      const cnt = Math.min(BAR_MAX, picked.length);
      for (let i = 0; i < cnt; i++) {
        const it = picked[i];
        const p = it.k * 10;
        const lift = it.boss ? 2.15 : it.team ? 1.45 : 0.72;
        dummy.position.set(pose[p], pose[p + 1] + lift, pose[p + 2]);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(it.boss ? 2.6 : it.team ? 1.45 : 0.72, it.boss ? 1.7 : it.team ? 1.15 : 0.58, 1);
        dummy.updateMatrix();
        bars.setMatrixAt(i, dummy.matrix);
        aFill.setX(i, it.hp);
        aTeam.setX(i, it.team);
      }
      bars.count = cnt;
      bars.instanceMatrix.needsUpdate = true;
      aFill.needsUpdate = true;
      aTeam.needsUpdate = true;
    },
  };
  return api;
}
