// 端末名の自動判定: Android Chrome は UA-CH の model、iPhone は画面サイズから機種系統、PC/Mac は OS + GPU。
import { friendlyDeviceLabel } from './android-models.js?v=20261208130433';
export { friendlyDeviceLabel };
function gpuName() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    let r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return cleanGpu(String(r || ''));
  } catch (_) { return ''; }
}
export function cleanGpu(r) {
  let s = String(r || '').replace(/\s+/g, ' ').trim();
  const m = s.match(/^ANGLE\s*\((.*)\)\s*$/s);
  if (m) {
    const parts = [];
    let buf = '', depth = 0;
    for (const ch of m[1]) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) { parts.push(buf.trim()); buf = ''; }
      else buf += ch;
    }
    if (buf.trim()) parts.push(buf.trim());
    s = parts[1] || parts[0] || m[1];
    s = s.replace(/^ANGLE Metal Renderer:\s*/i, '');
    const vk = s.match(/^(?:Vulkan|OpenGL ES|OpenGL|D3D11|Direct3D)\s*[\d.]*\s*\((.*)\)$/i);
    if (vk) s = vk[1];
  }
  s = s.replace(/\(0x[0-9a-f]+\)/ig, '');
  s = s.replace(/Direct3D[\w\s]*$/i, '');
  s = s.replace(/\bvs_\d_\d\b/ig, '').replace(/\bps_\d_\d\b/ig, '');
  s = s.replace(/,\s*D3D11\b.*$/i, '');
  s = s.replace(/\s(?:OpenGL ES|OpenGL|Vulkan)\s*[\d.]*\b.*$/i, '');
  s = s.replace(/\((?:TM|R|C)\)|®|™|©/g, '');
  s = s.replace(/^(Google )?SwiftShader.*$/i, 'SwiftShader');
  s = s.replace(/[\s,;\/]+$/g, '').replace(/\s+/g, ' ').trim();
  if (/^Apple GPU$/i.test(s)) s = 'Apple GPU';
  return s.slice(0, 80);
}
const IPHONES = [
  [440, 956, 'iPhone 16 Pro Max'], [402, 874, 'iPhone 16 Pro'], [430, 932, 'iPhone 15/16 Plus・Pro Max系'], [393, 852, 'iPhone 14 Pro/15/16系'],
  [390, 844, 'iPhone 12/13/14系'], [428, 926, 'iPhone 12/13 Pro Max・14 Plus系'], [375, 812, 'iPhone X/11 Pro/mini系'],
  [414, 896, 'iPhone XR/11系'], [375, 667, 'iPhone SE/8系'], [414, 736, 'iPhone 8 Plus系'], [420, 912, 'iPhone 17 Air系'],
];
function iphoneModel() {
  const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height);
  const hit = IPHONES.find(([a, b]) => a === w && b === h);
  return hit ? hit[2] : 'iPhone';
}
const DEVICE_MAX = 160;
const BROWSER_RE = /^(Chrome|Safari|Firefox|Edge|Opera|Samsung Internet|Brave|Vivaldi|Arc|Chromium|UC Browser|Silk)(\s+\d+)?$/i;

export function browserLabel() {
  const ua = navigator.userAgent || '';
  const rules = [
    [/Edg(?:e|A|iOS)?\/(\d+)/, 'Edge'],
    [/OPR\/(\d+)/, 'Opera'],
    [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/FxiOS\/(\d+)/, 'Firefox'],
    [/CriOS\/(\d+)/, 'Chrome'],
    [/Firefox\/(\d+)/, 'Firefox'],
    [/Chrome\/(\d+)/, 'Chrome'],
    [/Version\/(\d+).*Safari/, 'Safari'],
  ];
  for (const [re, name] of rules) {
    const m = ua.match(re);
    if (m) return m[1] ? name + ' ' + m[1] : name;
  }
  return '';
}

function composeDevice(parts) {
  return parts.filter(Boolean).join(' / ').replace(/\s+/g, ' ').trim().slice(0, DEVICE_MAX);
}

function detectFromHints(ua, gpu, model, os, pv, browser) {
  let head = '';
  if (/iPhone/.test(ua)) {
    const iv = (ua.match(/OS (\d+)[_.](\d+)/) || []);
    head = `${iphoneModel()} / iOS ${iv[1] ? iv[1] + '.' + iv[2] : ''}`.trim();
  } else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    const iv = (ua.match(/Version\/(\d+(?:\.\d+)?)/) || []);
    head = `iPad${iv[1] ? ' / iPadOS ' + iv[1] : ''}`;
  } else if (/Android/.test(ua) || os === 'Android') {
    if (!model) { const m = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\sBuild|[;)])/); if (m && m[1] !== 'K') model = m[1].trim(); }
    const av = pv ? pv.split('.')[0] : ((ua.match(/Android (\d+)/) || [])[1] || '');
    head = `${model || 'Android端末'} / Android ${av}`.trim();
  } else {
    let o = 'PC';
    if (os === 'Windows' || /Windows/.test(ua)) o = pv && parseInt(pv, 10) >= 13 ? 'Windows 11' : 'Windows';
    else if (os === 'macOS' || /Mac OS X/.test(ua)) o = 'Mac';
    else if (os === 'Chrome OS' || /CrOS/.test(ua)) o = 'ChromeOS';
    else if (/Linux/.test(ua)) o = 'Linux';
    head = o;
  }
  return composeDevice([head, browser, gpu]);
}

export function detectDeviceSync() {
  return detectFromHints(navigator.userAgent || '', gpuName(), '', '', '', browserLabel());
}

export async function detectDevice() {
  const ua = navigator.userAgent || '';
  const gpu = gpuName();
  const browser = browserLabel();
  let model = '', os = '', pv = '';
  try {
    const d = navigator.userAgentData;
    if (d && d.getHighEntropyValues) {
      const v = await Promise.race([
        d.getHighEntropyValues(['model', 'platform', 'platformVersion']),
        new Promise((res) => setTimeout(() => res(null), 800)),
      ]);
      if (v) { model = (v.model || '').trim(); os = v.platform || ''; pv = v.platformVersion || ''; }
    }
  } catch (_) {}
  return detectFromHints(ua, gpu, model, os, pv, browser);
}

export function parseDeviceLine(s) {
  // Android の型番は表示のときだけ製品名つき「製品名（型番）」にする（保存データは変えない）
  const raw = friendlyDeviceLabel(String(s || '')).replace(/\s+/g, ' ').trim();
  const parts = raw.split(' / ').map((x) => x.trim()).filter(Boolean);
  let os = '', browser = '', gpu = '';
  const isOsVer = (p) => /^(iOS|iPadOS|Android|Windows|Mac|Linux|ChromeOS)\b/i.test(p);
  const isGpu = (p) => /GPU|GeForce|Radeon|Iris|Arc\b|Adreno|Mali|SwiftShader|Apple|Intel|NVIDIA|AMD|Qualcomm|PowerVR|Xclipse|Immortalis|UHD|HD Graphics|ANGLE/i.test(p);
  if (parts.length >= 3 && BROWSER_RE.test(parts[1])) {
    os = parts[0] + (parts[2] && isOsVer(parts[2]) ? ' / ' + parts[2] : '');
    browser = parts[1];
    gpu = parts.slice(isOsVer(parts[2]) ? 3 : 2).join(' / ');
  } else if (parts.length >= 2 && BROWSER_RE.test(parts[parts.length - 2]) && isGpu(parts[parts.length - 1])) {
    browser = parts[parts.length - 2];
    gpu = parts[parts.length - 1];
    os = parts.slice(0, -2).join(' / ');
  } else if (parts.length >= 2 && isGpu(parts[parts.length - 1])) {
    gpu = parts[parts.length - 1];
    os = parts.slice(0, -1).join(' / ');
  } else {
    os = raw;
  }
  return { raw, os, browser, gpu };
}
export const RANK_LOCK_MSG = 'この端末ではランキング登録されません（PCはPC版、スマホはモバイル版で登録できます）';

function isIpadLike() {
  const ua = navigator.userAgent || '';
  if (/iPad/.test(ua)) return true;
  // iPadOS 13+ often sends a desktop Macintosh UA; touch points reveal the tablet.
  if (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1) return true;
  return false;
}

/** 'mobile' (phone/tablet) or 'pc' (desktop). Used for ranking eligibility. */
export function deviceClass() {
  try {
    const uad = navigator.userAgentData;
    if (uad && typeof uad.mobile === 'boolean') {
      if (uad.mobile) return 'mobile';
      if (isIpadLike()) return 'mobile';
      return 'pc';
    }
  } catch (_) {}
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPod/.test(ua)) return 'mobile';
  if (isIpadLike()) return 'mobile';
  try {
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches) return 'mobile';
  } catch (_) {}
  return 'pc';
}

export function isMobileLike() { return deviceClass() === 'mobile'; }
export function canRankMode(mode) { return mode === deviceClass(); }
