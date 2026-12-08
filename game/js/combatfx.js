// 猫VS犬ベンチ — 戦闘の見た目。斬撃・弾・火花・回復・体力バーは使い回し、同時に出す数を上限する。
import * as THREE from './vendor/three.module.min.js';

const BAR_MAX = 28;

function packDecode(p) {
  p = p | 0;
  return {
    job: p & 15,
    team: (p >> 4) & 1,
    boss: (p >> 5) & 1,
    dmg: (p >> 6) & 255,
    elem: (p >> 14) & 7,
  };
}

export function createCombatFx(scene, camera) {
  const slashGeo = new THREE.PlaneGeometry(1, 0.16);
  const sparkGeo = new THREE.SphereGeometry(0.08, 6, 4);
  const geos = {
    3: new THREE.SphereGeometry(0.13, 8, 6),
    4: new THREE.OctahedronGeometry(0.12, 0),
    5: new THREE.BoxGeometry(0.07, 0.07, 0.5),
    6: new THREE.ConeGeometry(0.05, 0.42, 5),
    7: new THREE.SphereGeometry(0.11, 8, 6),
    8: new THREE.RingGeometry(0.08, 0.22, 14),
    9: new THREE.RingGeometry(0.06, 0.2, 12),
  };
  const cols = {
    0: 0xfff3c4, 1: 0xfff6ea, 2: 0xd7ecff, 3: 0xff4d1a, 4: 0xb9f6ff, 5: 0xfff15a,
    6: 0xf7f1e4, 7: 0xd07bff, 8: 0x3dff78, 9: 0xffd15a,
  };
  const mkMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });

  const slashes = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(slashGeo, mkMat(0xfff3c4));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
    scene.add(m);
    slashes.push({ m, life: 0, max: 0.22 });
  }
  const shots = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(geos[3], mkMat(0xff4d1a));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
    scene.add(m);
    shots.push({ m, life: 0, dur: 0.36, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, kind: 3, boss: 0 });
  }
  const sparks = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(sparkGeo, mkMat(0xffffff));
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
  let ni = 0;
  let seenBuf = new Uint8Array(256);
  const proj = new THREE.Vector3();

  function freeSlot(pool) {
    for (let i = 0; i < pool.length; i++) if (pool[i].life <= 0) return pool[i];
    return pool[0];
  }

  function slash(x, y, z, x2, y2, z2, boss, team) {
    const s = freeSlot(slashes);
    const m = s.m;
    const dx = x2 - x, dy = y2 - y, dz = z2 - z;
    const len = Math.hypot(dx, dy, dz) || 0.4;
    m.position.set((x + x2) * 0.5, (y + y2) * 0.5 + 0.05, (z + z2) * 0.5);
    m.lookAt(x2, y2, z2);
    const sc = (boss ? 2.6 : 1) * Math.min(2.2, 0.55 + len * 0.45);
    m.scale.set(sc, boss ? 2.2 : 1, 1);
    m.material.color.setHex(team ? 0x8ec4ff : 0xffe08a);
    m.material.opacity = 0.95;
    m.visible = true;
    s.life = boss ? 0.34 : 0.2;
    s.max = s.life;
  }
  function shot(x, y, z, x2, y2, z2, kind, boss) {
    const s = freeSlot(shots);
    const m = s.m;
    const g = geos[kind] || geos[3];
    if (m.geometry !== g) m.geometry = g;
    m.material.color.setHex(cols[kind] || 0xffffff);
    m.material.opacity = 1;
    m.position.set(x, y, z);
    m.lookAt(x2, y2, z2);
    const sc = boss ? 2.4 : 1;
    m.scale.setScalar(sc);
    m.visible = true;
    s.life = boss ? 0.48 : 0.32;
    s.dur = s.life;
    s.ax = x; s.ay = y; s.az = z; s.bx = x2; s.by = y2; s.bz = z2;
    s.kind = kind; s.boss = boss;
  }
  function spark(x, y, z, kind, boss) {
    const s = freeSlot(sparks);
    const m = s.m;
    m.position.set(x, y, z);
    m.material.color.setHex(cols[kind] || 0xffffff);
    m.material.opacity = 1;
    m.scale.setScalar(boss ? 2.2 : 1);
    m.visible = true;
    s.life = boss ? 0.4 : 0.26;
    s.max = s.life;
    s.vy = 0.8;
  }
  function number(x, y, z, text, color, big) {
    if (z < -16) return;
    const s = nums[ni]; ni = (ni + 1) % nums.length;
    s.el.textContent = text;
    s.el.style.color = color;
    s.el.style.fontSize = big ? '22px' : '14px';
    s.life = 0.7;
    s.x = x; s.y = y + 0.35; s.z = z;
  }

  const api = {
    reset() {
      for (const s of slashes) { s.life = 0; s.m.visible = false; }
      for (const s of shots) { s.life = 0; s.m.visible = false; }
      for (const s of sparks) { s.life = 0; s.m.visible = false; }
      for (const s of nums) { s.life = 0; s.el.style.opacity = '0'; }
      bars.count = 0;
    },
    push(arr) {
      if (!arr || !arr.length) return;
      const n = Math.min(arr.length / 8 | 0, 32);
      for (let i = 0; i < n; i++) {
        const o = i * 8;
        const type = arr[o] | 0;
        const x = arr[o + 1], y = arr[o + 2], z = arr[o + 3];
        const x2 = arr[o + 4], y2 = arr[o + 5], z2 = arr[o + 6];
        const info = packDecode(arr[o + 7]);
        if (type === 1) slash(x, y, z, x2, y2, z2, info.boss, info.team);
        else if (type === 2 || type === 4 || type === 5) shot(x, y, z, x2, y2, z2, info.elem || (type === 4 ? 8 : type === 5 ? 9 : 3), info.boss);
        else if (type === 3) {
          spark(x2 || x, y2 || y, z2 || z, info.elem || 3, info.boss);
          if (info.dmg > 0) {
            const heal = info.elem === 8;
            number(x2 || x, y2 || y, z2 || z, heal ? ('+' + info.dmg) : String(info.dmg), heal ? '#b8ff9a' : (info.boss ? '#ffe14a' : '#fff'), info.boss);
          }
        }
      }
    },
    update(dt) {
      for (const s of slashes) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.m.material.opacity = Math.max(0, s.life / s.max);
        s.m.rotateZ(dt * 8);
        if (s.life <= 0) s.m.visible = false;
      }
      for (const s of shots) {
        if (s.life <= 0) continue;
        s.life -= dt;
        const u = 1 - Math.max(0, s.life / s.dur);
        s.m.position.set(s.ax + (s.bx - s.ax) * u, s.ay + (s.by - s.ay) * u, s.az + (s.bz - s.az) * u);
        s.m.material.opacity = s.life < 0.08 ? s.life / 0.08 : 1;
        if (s.kind === 8 || s.kind === 9) {
          s.m.quaternion.copy(camera.quaternion);
          s.m.scale.setScalar((s.boss ? 2.2 : 1) * (0.6 + u * 1.8));
        }
        if (s.life <= 0) s.m.visible = false;
      }
      for (const s of sparks) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.m.position.y += s.vy * dt;
        s.m.scale.multiplyScalar(1 + dt * 1.5);
        s.m.material.opacity = Math.max(0, s.life / s.max);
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
        const lift = it.boss ? 1.45 : 0.48;
        dummy.position.set(pose[p], pose[p + 1] + lift, pose[p + 2]);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(it.boss ? 2.4 : 1, it.boss ? 1.7 : 1, 1);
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
