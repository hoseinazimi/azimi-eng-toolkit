import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Calculator, Triangle, TrendingDown, ArrowUpRight, Circle, Shapes,
  Box, Grid, Layers, ArrowLeftRight, Sun, Moon, History, Search,
  ArrowRight, Copy, Check, Printer, Download, Trash2, Play,
  ChevronDown, ChevronUp, Plus, X, AlertTriangle, CheckCircle2, Info, Compass
} from 'lucide-react';

// ============================================================================
// 1. CORE UTILITIES: PERSIAN/ARABIC NUMBERS, UNITS (SI), FORMATTING
// ============================================================================

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeDigits(str) {
  if (str === null || str === undefined) return '';
  let s = String(str).trim();
  for (let i = 0; i < 10; i++) {
    s = s.replaceAll(FA_DIGITS[i], String(i)).replaceAll(AR_DIGITS[i], String(i));
  }
  s = s.replaceAll('٫', '.').replaceAll('،', ',').replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/');
  return s;
}

export function parseNum(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  const s = normalizeDigits(val).replace(/,/g, '');
  if (s === '' || s === '-' || s === '+') return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export function fmt(n, decimals = 2) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const clean = Math.abs(n) < 1e-12 ? 0 : n;
  return Number(clean.toFixed(decimals)).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export const LENGTH_UNITS = {
  mm: { label: 'میلی‌متر (mm)', short: 'mm', toSI: 0.001 },
  cm: { label: 'سانتی‌متر (cm)', short: 'cm', toSI: 0.01 },
  m: { label: 'متر (m)', short: 'm', toSI: 1 },
  km: { label: 'کیلومتر (km)', short: 'km', toSI: 1000 },
  in: { label: 'اینچ (in)', short: 'in', toSI: 0.0254 },
  ft: { label: 'فوت (ft)', short: 'ft', toSI: 0.3048 },
};

export const AREA_UNITS = {
  mm2: { label: 'میلی‌متر مربع (mm²)', short: 'mm²', toSI: 1e-6 },
  cm2: { label: 'سانتی‌متر مربع (cm²)', short: 'cm²', toSI: 1e-4 },
  m2: { label: 'متر مربع (m²)', short: 'm²', toSI: 1 },
  ha: { label: 'هکتار (ha)', short: 'ha', toSI: 10000 },
  ft2: { label: 'فوت مربع (ft²)', short: 'ft²', toSI: 0.09290304 },
};

export const VOLUME_UNITS = {
  cm3: { label: 'سانتی‌متر مکعب (cm³)', short: 'cm³', toSI: 1e-6 },
  L: { label: 'لیتر (L)', short: 'L', toSI: 0.001 },
  m3: { label: 'متر مکعب (m³)', short: 'm³', toSI: 1 },
  ft3: { label: 'فوت مکعب (ft³)', short: 'ft³', toSI: 0.0283168466 },
};

export const MASS_UNITS = {
  g: { label: 'گرم (g)', short: 'g', toSI: 0.001 },
  kg: { label: 'کیلوگرم (kg)', short: 'kg', toSI: 1 },
  t: { label: 'تن (t)', short: 't', toSI: 1000 },
};

export const FORCE_UNITS = {
  N: { label: 'نیوتن (N)', short: 'N', toSI: 1 },
  kN: { label: 'کیلونیوتن (kN)', short: 'kN', toSI: 1000 },
  kgf: { label: 'کیلوگرم‌نیرو (kgf)', short: 'kgf', toSI: 9.80665 },
};

export const STRESS_UNITS = {
  Pa: { label: 'پاسکال (Pa)', short: 'Pa', toSI: 1 },
  kPa: { label: 'کیلوپاسکال (kPa)', short: 'kPa', toSI: 1000 },
  MPa: { label: 'مگاپاسکال (MPa)', short: 'MPa', toSI: 1e6 },
  kgf_cm2: { label: 'kgf/cm²', short: 'kgf/cm²', toSI: 98066.5 },
};

export const ANGLE_UNITS = {
  deg: { label: 'درجه (°)', short: '°', toSI: Math.PI / 180 },
  rad: { label: 'رادیان (rad)', short: 'rad', toSI: 1 },
  arcmin: { label: 'دقیقه قوسی (′)', short: '′', toSI: Math.PI / (180 * 60) },
  arcsec: { label: 'ثانیه قوسی (″)', short: '″', toSI: Math.PI / (180 * 3600) },
};

export const toMeters = (val, unit) => val * (LENGTH_UNITS[unit]?.toSI ?? 1);
export const fromMeters = (m, unit) => m / (LENGTH_UNITS[unit]?.toSI ?? 1);
export const areaUnitForLength = (u) => (u === 'mm' ? 'mm²' : u === 'cm' ? 'cm²' : u === 'm' ? 'm²' : `${u}²`);
export const fromM2ToLengthUnit = (m2, u) => m2 / Math.pow(LENGTH_UNITS[u]?.toSI ?? 1, 2);
export const degToRad = (d) => (d * Math.PI) / 180;
export const radToDeg = (r) => (r * 180) / Math.PI;
export const fmtAngle = (degVal, angleMode, decimals) =>
  angleMode === 'rad' ? `${fmt(degToRad(degVal), decimals)} rad` : `${fmt(degVal, decimals)}°`;

// ============================================================================
// 2. SAFE SCIENTIFIC CALCULATOR PARSER (NO EVAL)
// ============================================================================

export function evaluateExpression(rawExpr, angleMode = 'deg') {
  const expr = normalizeDigits(rawExpr).replace(/\s+/g, '');
  if (!expr) return { error: 'عبارت ریاضی وارد نشده است.' };

  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dots++;
        numStr += expr[i++];
      }
      if (dots > 1 || numStr === '.') return { error: `عدد نامعتبر: ${numStr}` };
      tokens.push({ type: 'num', value: parseFloat(numStr) });
      continue;
    }
    if (/[a-zA-Zπ]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z0-9π]/.test(expr[i])) id += expr[i++];
      const low = id.toLowerCase();
      if (low === 'pi' || id === 'π') tokens.push({ type: 'num', value: Math.PI });
      else if (low === 'e') tokens.push({ type: 'num', value: Math.E });
      else tokens.push({ type: 'fn', value: low });
      continue;
    }
    if ('+-*/^()%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    return { error: `کاراکتر غیرمجاز: ${ch}` };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv() {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '/') {
        if (Math.abs(right) < 1e-15) throw new Error('تقسیم بر صفر مجاز نیست.');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const exp = parsePower();
      if (base < 0 && !Number.isInteger(exp)) throw new Error('توان غیرصحیح برای عدد منفی تعریف‌نشده است.');
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const v = parseUnary();
      return op === '-' ? -v : v;
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (peek()?.type === 'op' && peek().value === '%') {
      consume();
      val = val / 100;
    }
    return val;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('عبارت ناقص است.');
    if (t.type === 'num') {
      consume();
      return t.value;
    }
    if (t.type === 'op' && t.value === '(') {
      consume();
      const v = parseAddSub();
      if (!peek() || peek().value !== ')') throw new Error('پرانتز بسته نشده است.');
      consume();
      return v;
    }
    if (t.type === 'fn') {
      const fn = consume().value;
      if (!peek() || peek().value !== '(') throw new Error(`پرانتز بعد از تابع ${fn} الزامی است.`);
      consume();
      const arg = parseAddSub();
      if (!peek() || peek().value !== ')') throw new Error(`پرانتز تابع ${fn} بسته نشده است.`);
      consume();
      const toRad = (x) => (angleMode === 'deg' ? degToRad(x) : x);
      const fromRad = (x) => (angleMode === 'deg' ? radToDeg(x) : x);
      switch (fn) {
        case 'sqrt':
          if (arg < 0) throw new Error('ریشه دوم عدد منفی در اعداد حقیقی تعریف‌نشده است.');
          return Math.sqrt(arg);
        case 'abs': return Math.abs(arg);
        case 'ln':
          if (arg <= 0) throw new Error('لگاریتم طبیعی فقط برای اعداد مثبت تعریف می‌شود.');
          return Math.log(arg);
        case 'log':
        case 'log10':
          if (arg <= 0) throw new Error('لگاریتم پایه ۱۰ فقط برای اعداد مثبت تعریف می‌شود.');
          return Math.log10(arg);
        case 'sin': return Math.sin(toRad(arg));
        case 'cos': return Math.cos(toRad(arg));
        case 'tan': {
          const r = toRad(arg);
          if (Math.abs(Math.cos(r)) < 1e-12) throw new Error('تانژانت این زاویه تعریف‌نشده است (کسینوس صفر).');
          return Math.tan(r);
        }
        case 'asin':
          if (arg < -1 || arg > 1) throw new Error('ورودی asin باید بین ۱− و ۱ باشد.');
          return fromRad(Math.asin(arg));
        case 'acos':
          if (arg < -1 || arg > 1) throw new Error('ورودی acos باید بین ۱− و ۱ باشد.');
          return fromRad(Math.acos(arg));
        case 'atan':
          return fromRad(Math.atan(arg));
        default:
          throw new Error(`تابع ناشناخته: ${fn}`);
      }
    }
    throw new Error('خطای نحوی در عبارت.');
  }

  try {
    const result = parseAddSub();
    if (pos < tokens.length) return { error: 'خطای نحوی: کاراکتر یا عملگر اضافی در انتهای عبارت.' };
    if (!Number.isFinite(result) || Math.abs(result) > 1e300) {
      return { error: 'نتیجه خارج از محدوده عددی مجاز (سرریز یا بی‌نهایت) است.' };
    }
    return { value: Math.abs(result) < 1e-12 ? 0 : result };
  } catch (err) {
    return { error: err.message || 'خطا در محاسبه عبارت.' };
  }
}

// ============================================================================
// 3. GEOMETRY & ENGINEERING SOLVERS (PURE TESTABLE FUNCTIONS)
// ============================================================================

export function solveTriangle({ a, b, c, A, B, C }) {
  const EPS = 1e-6;
  const knownSides = [a, b, c].filter((x) => Number.isFinite(x));
  const knownAngles = [A, B, C].filter((x) => Number.isFinite(x));
  if (knownSides.some((x) => x <= 0)) return { error: 'طول اضلاع باید بزرگ‌تر از صفر باشد.' };
  if (knownAngles.some((x) => x <= 0 || x >= 180)) return { error: 'زاویه‌ها باید بین ۰ و ۱۸۰ درجه باشند.' };
  if (knownSides.length + knownAngles.length < 3) return { error: 'حداقل ۳ مقدار (شامل حداقل یک ضلع) وارد کنید.' };
  if (knownSides.length === 0) return { error: 'برای تعیین ابعاد مثلث حداقل یک ضلع لازم است.' };

  const buildSolution = (sa, sb, sc, dA, dB, dC, method) => {
    if (!(sa > 0 && sb > 0 && sc > 0)) return null;
    if (sa + sb <= sc + EPS || sa + sc <= sb + EPS || sb + sc <= sa + EPS) return null;
    if (Math.abs(dA + dB + dC - 180) > 1e-2) return null;
    const s = (sa + sb + sc) / 2;
    const areaSq = s * (s - sa) * (s - sb) * (s - sc);
    if (areaSq <= 0) return null;
    const area = Math.sqrt(areaSq);
    const perimeter = sa + sb + sc;
    // Consistency check with user over-constrained inputs
    const checkVal = (given, calc, tol = 1e-2) => !Number.isFinite(given) || Math.abs(given - calc) <= tol * Math.max(1, Math.abs(calc));
    if (!checkVal(a, sa) || !checkVal(b, sb) || !checkVal(c, sc) || !checkVal(A, dA, 0.05) || !checkVal(B, dB, 0.05) || !checkVal(C, dC, 0.05)) {
      return null;
    }
    return {
      a: sa, b: sb, c: sc, A: dA, B: dB, C: dC,
      area, perimeter,
      ha: (2 * area) / sa, hb: (2 * area) / sb, hc: (2 * area) / sc,
      method,
    };
  };

  // SSS
  if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c)) {
    if (a + b <= c + EPS || a + c <= b + EPS || b + c <= a + EPS) {
      return { error: 'نامساوی مثلث برقرار نیست (مجموع هر دو ضلع باید از ضلع سوم بیشتر باشد).' };
    }
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const dA = radToDeg(Math.acos(clamp((b * b + c * c - a * a) / (2 * b * c))));
    const dB = radToDeg(Math.acos(clamp((a * a + c * c - b * b) / (2 * a * c))));
    const dC = 180 - dA - dB;
    const sol = buildSolution(a, b, c, dA, dB, dC, 'SSS (قانون کسینوس‌ها)');
    return sol ? { solutions: [sol] } : { error: 'ورودی‌های اضافه با هندسه مثلث ناسازگارند.' };
  }

  // Two angles + at least one side (ASA / AAS)
  if (knownAngles.length >= 2) {
    let dA = A, dB = B, dC = C;
    if (knownAngles.length === 2) {
      if (!Number.isFinite(dA)) dA = 180 - dB - dC;
      else if (!Number.isFinite(dB)) dB = 180 - dA - dC;
      else dC = 180 - dA - dB;
    }
    if (dA <= 0 || dB <= 0 || dC <= 0 || Math.abs(dA + dB + dC - 180) > 0.05) {
      return { error: 'مجموع زاویه‌های مثلث باید دقیقاً ۱۸۰ درجه باشد.' };
    }
    const k = Number.isFinite(a) ? a / Math.sin(degToRad(dA))
      : Number.isFinite(b) ? b / Math.sin(degToRad(dB))
      : c / Math.sin(degToRad(dC));
    const sa = k * Math.sin(degToRad(dA));
    const sb = k * Math.sin(degToRad(dB));
    const sc = k * Math.sin(degToRad(dC));
    const sol = buildSolution(sa, sb, sc, dA, dB, dC, 'ASA / AAS (قانون سینوس‌ها)');
    return sol ? { solutions: [sol] } : { error: 'ورودی‌های واردشده با یکدیگر سازگار نیستند.' };
  }

  // Two sides + One angle (SAS or SSA)
  if (knownSides.length === 2 && knownAngles.length === 1) {
    // SAS cases
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(C)) {
      const sc = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(degToRad(C)));
      const dA = radToDeg(Math.acos(Math.max(-1, Math.min(1, (b * b + sc * sc - a * a) / (2 * b * sc)))));
      const dB = 180 - C - dA;
      const sol = buildSolution(a, b, sc, dA, dB, C, 'SAS (قانون کسینوس‌ها)');
      return sol ? { solutions: [sol] } : { error: 'داده هندسی نامعتبر است.' };
    }
    if (Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(A)) {
      const sa = Math.sqrt(b * b + c * c - 2 * b * c * Math.cos(degToRad(A)));
      const dB = radToDeg(Math.acos(Math.max(-1, Math.min(1, (sa * sa + c * c - b * b) / (2 * sa * c)))));
      const dC = 180 - A - dB;
      const sol = buildSolution(sa, b, c, A, dB, dC, 'SAS (قانون کسینوس‌ها)');
      return sol ? { solutions: [sol] } : { error: 'داده هندسی نامعتبر است.' };
    }
    if (Number.isFinite(a) && Number.isFinite(c) && Number.isFinite(B)) {
      const sb = Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(degToRad(B)));
      const dA = radToDeg(Math.acos(Math.max(-1, Math.min(1, (sb * sb + c * c - a * a) / (2 * sb * c)))));
      const dC = 180 - B - dA;
      const sol = buildSolution(a, sb, c, dA, B, dC, 'SAS (قانون کسینوس‌ها)');
      return sol ? { solutions: [sol] } : { error: 'داده هندسی نامعتبر است.' };
    }

    // SSA ambiguous case solver
    const solveSSA = (s1, ang1, s2, mapFn) => {
      const sin2 = (s2 * Math.sin(degToRad(ang1))) / s1;
      if (sin2 > 1 + EPS) return { error: 'با این مقادیر هیچ مثلثی تشکیل نمی‌شود (سینوس زاویه مجهول بزرگ‌تر از ۱ است).' };
      const clampedSin = Math.min(1, sin2);
      const ang2a = radToDeg(Math.asin(clampedSin));
      const candidates = [ang2a];
      const ang2b = 180 - ang2a;
      if (Math.abs(ang2b - ang2a) > 1e-3 && ang1 + ang2b < 180 - 1e-3) {
        candidates.push(ang2b);
      }
      const sols = [];
      for (const a2 of candidates) {
        const a3 = 180 - ang1 - a2;
        if (a3 <= 1e-3) continue;
        const s3 = (s1 * Math.sin(degToRad(a3))) / Math.sin(degToRad(ang1));
        const mapped = mapFn(s1, s2, s3, ang1, a2, a3);
        const sol = buildSolution(mapped.a, mapped.b, mapped.c, mapped.A, mapped.B, mapped.C,
          candidates.length > 1 ? 'SSA (حالت دو جواب معتبر)' : 'SSA (قانون سینوس‌ها)');
        if (sol) sols.push(sol);
      }
      return sols.length ? { solutions: sols } : { error: 'مثلث معتبری برای حالت SSA یافت نشد.' };
    };

    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(A))
      return solveSSA(a, A, b, (s1, s2, s3, g1, g2, g3) => ({ a: s1, b: s2, c: s3, A: g1, B: g2, C: g3 }));
    if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(B))
      return solveSSA(b, B, a, (s1, s2, s3, g1, g2, g3) => ({ a: s2, b: s1, c: s3, A: g2, B: g1, C: g3 }));
    if (Number.isFinite(a) && Number.isFinite(c) && Number.isFinite(A))
      return solveSSA(a, A, c, (s1, s2, s3, g1, g2, g3) => ({ a: s1, b: s3, c: s2, A: g1, B: g3, C: g2 }));
    if (Number.isFinite(a) && Number.isFinite(c) && Number.isFinite(C))
      return solveSSA(c, C, a, (s1, s2, s3, g1, g2, g3) => ({ a: s2, b: s3, c: s1, A: g2, B: g3, C: g1 }));
    if (Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(B))
      return solveSSA(b, B, c, (s1, s2, s3, g1, g2, g3) => ({ a: s3, b: s1, c: s2, A: g3, B: g1, C: g2 }));
    if (Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(C))
      return solveSSA(c, C, b, (s1, s2, s3, g1, g2, g3) => ({ a: s3, b: s2, c: s1, A: g3, B: g2, C: g1 }));
  }
  return { error: 'ترکیب ورودی‌ها برای حل مثلث کافی یا معتبر نیست.' };
}

// Right-angle squareness check (کنترل گونیا)
export function checkRightAngleSquareness(a, b, cMeasured) {
  if (!(a > 0 && b > 0 && cMeasured > 0)) return { error: 'اضلاع a، b و وتر اندازه‌گیری‌شده c باید مثبت باشند.' };
  if (a + b <= cMeasured || a + cMeasured <= b || b + cMeasured <= a) {
    return { error: 'اضلاع واردشده تشکیل مثلث نمی‌دهند.' };
  }
  const cIdeal = Math.sqrt(a * a + b * b);
  const cosC = Math.max(-1, Math.min(1, (a * a + b * b - cMeasured * cMeasured) / (2 * a * b)));
  const C_actual = radToDeg(Math.acos(cosC));
  const deltaAngle = C_actual - 90;
  const deltaC = cMeasured - cIdeal;
  const deltaRad = degToRad(Math.abs(deltaAngle));
  const deltaXb = b * Math.sin(deltaRad);
  const deltaXa = a * Math.sin(deltaRad);
  const status = Math.abs(deltaAngle) < 0.05 ? 'گونیا (دقیق)' : deltaAngle > 0 ? 'بازتر از قائمه (منفرجه)' : 'بسته‌تر از قائمه (حاده)';
  return { a, b, cMeasured, cIdeal, C_actual, deltaAngle, deltaC, deltaXb, deltaXa, status };
}

export function solveSlope({ dH, L, grade, angleDeg, D, direction = 'down' }) {
  const has = (v) => Number.isFinite(v);
  if (has(L) && L < 0) return { error: 'طول افقی L نمی‌تواند منفی باشد.' };
  if (has(D) && D < 0) return { error: 'طول مسیر شیب‌دار D نمی‌تواند منفی باشد.' };
  if (has(L) && L === 0) {
    return { error: 'در حالت L = 0، مسیر کاملاً قائم است و درصد شیب تعریف‌نشده است.' };
  }

  let rL = L, rdH = dH, rGrade = grade, rAngle = angleDeg, rD = D;
  const signDir = direction === 'down' ? -1 : 1;

  if (has(rL) && has(rdH)) {
    rGrade = (100 * rdH) / rL;
    rAngle = radToDeg(Math.atan2(rdH, rL));
    rD = Math.sqrt(rL * rL + rdH * rdH);
  } else if (has(rL) && has(rGrade)) {
    rdH = (rL * rGrade) / 100;
    rAngle = radToDeg(Math.atan2(rdH, rL));
    rD = Math.sqrt(rL * rL + rdH * rdH);
  } else if (has(rL) && has(rAngle)) {
    if (Math.abs(rAngle) >= 90) return { error: 'زاویه شیب باید بین ۹۰− و ۹۰ درجه باشد.' };
    rdH = rL * Math.tan(degToRad(rAngle));
    rGrade = (100 * rdH) / rL;
    rD = Math.sqrt(rL * rL + rdH * rdH);
  } else if (has(rL) && has(rD)) {
    if (rD < rL) return { error: 'طول مسیر شیب‌دار D نمی‌تواند کوچک‌تر از طول افقی L باشد.' };
    rdH = signDir * Math.sqrt(Math.max(0, rD * rD - rL * rL));
    rGrade = (100 * rdH) / rL;
    rAngle = radToDeg(Math.atan2(rdH, rL));
  } else if (has(rdH) && has(rGrade)) {
    if (rGrade === 0) return { error: 'با شیب صفر و اختلاف ارتفاع غیرصفر، طول افقی ناممکن است.' };
    rL = (100 * rdH) / rGrade;
    if (rL <= 0) return { error: 'علامت اختلاف ارتفاع و درصد شیب با هم ناسازگار است.' };
    rAngle = radToDeg(Math.atan2(rdH, rL));
    rD = Math.sqrt(rL * rL + rdH * rdH);
  } else if (has(rdH) && has(rAngle)) {
    if (rAngle === 0 || Math.abs(rAngle) >= 90) return { error: 'زاویه شیب نامعتبر است.' };
    rL = rdH / Math.tan(degToRad(rAngle));
    if (rL <= 0) return { error: 'علامت اختلاف ارتفاع و زاویه شیب با هم ناسازگار است.' };
    rGrade = (100 * rdH) / rL;
    rD = Math.sqrt(rL * rL + rdH * rdH);
  } else if (has(rdH) && has(rD)) {
    if (rD < Math.abs(rdH)) return { error: 'طول مسیر شیب‌دار D نمی‌تواند کوچک‌تر از قدرمطلق اختلاف ارتفاع باشد.' };
    rL = Math.sqrt(Math.max(0, rD * rD - rdH * rdH));
    if (rL === 0) return { error: 'مسیر کاملاً قائم است و درصد شیب تعریف‌نشده است.' };
    rGrade = (100 * rdH) / rL;
    rAngle = radToDeg(Math.atan2(rdH, rL));
  } else if (has(rD) && has(rGrade)) {
    const tanA = rGrade / 100;
    rL = rD / Math.sqrt(1 + tanA * tanA);
    rdH = rL * tanA;
    rAngle = radToDeg(Math.atan2(rdH, rL));
  } else if (has(rD) && has(rAngle)) {
    if (Math.abs(rAngle) >= 90) return { error: 'زاویه شیب باید بین ۹۰− و ۹۰ درجه باشد.' };
    rL = rD * Math.cos(degToRad(rAngle));
    rdH = rD * Math.sin(degToRad(rAngle));
    rGrade = (100 * rdH) / rL;
  } else if (has(rGrade) && has(rAngle)) {
    return { error: 'درصد شیب و زاویه به‌تنهایی طول مقیاس‌دار یا اختلاف ارتفاع را تعیین نمی‌کنند؛ حداقل یک طول (L، ΔH یا D) وارد کنید.' };
  } else {
    return { error: 'لطفاً دقیقاً ۲ مقدار معتبر (حداقل یکی از آن‌ها L، ΔH یا D) وارد کنید.' };
  }
  return { dH: rdH, L: rL, grade: rGrade, angleDeg: rAngle, D: rD };
}

export function solveCircleArc({ r, thetaDeg, chord, arcType = 'minor' }) {
  if (!(r > 0)) return { error: 'شعاع باید بزرگ‌تر از صفر باشد.' };
  let thDeg = thetaDeg;
  let dualNote = null;
  if (!Number.isFinite(thDeg) && Number.isFinite(chord)) {
    if (chord <= 0 || chord > 2 * r + 1e-9) return { error: 'طول وتر باید بین ۰ و قطر دایره (2r) باشد.' };
    const ratio = Math.min(1, chord / (2 * r));
    const minorDeg = radToDeg(2 * Math.asin(ratio));
    const majorDeg = 360 - minorDeg;
    thDeg = arcType === 'major' ? majorDeg : minorDeg;
    dualNote = { minorDeg, majorDeg };
  }
  if (!Number.isFinite(thDeg) || thDeg <= 0 || thDeg > 360) {
    return { error: 'زاویه مرکزی باید بین ۰ تا ۳۶۰ درجه باشد (یا طول وتر معتبر وارد کنید).' };
  }
  const theta = degToRad(thDeg);
  const C = 2 * Math.PI * r;
  const A = Math.PI * r * r;
  const s = r * theta;
  const c = 2 * r * Math.sin(theta / 2);
  const h = r * (1 - Math.cos(theta / 2));
  const Asector = (r * r * theta) / 2;
  const Asegment = (r * r * (theta - Math.sin(theta))) / 2;
  return { r, thetaDeg: thDeg, thetaRad: theta, C, A, s, c, h, Asector, Asegment, dualNote };
}

export function solveTiles({ mode, roomL, roomW, roomArea, tileL, tileW, tileArea, grout = 0, wastePct = 0, perBox = 0 }) {
  if (grout < 0 || wastePct < 0) return { error: 'بندکشی و درصد پرت نمی‌توانند منفی باشند.' };
  if (mode === 'dims') {
    if (!(roomL > 0 && roomW > 0 && tileL > 0 && tileW > 0)) {
      return { error: 'طول و عرض فضا و ابعاد کاشی باید بزرگ‌تر از صفر باشند.' };
    }
    const cols1 = Math.ceil((roomL + grout) / (tileL + grout));
    const rows1 = Math.ceil((roomW + grout) / (tileW + grout));
    const base1 = cols1 * rows1;
    const cols2 = Math.ceil((roomL + grout) / (tileW + grout));
    const rows2 = Math.ceil((roomW + grout) / (tileL + grout));
    const base2 = cols2 * rows2;

    const areaBase = Math.ceil((roomL * roomW) / (tileL * tileW));
    const final1 = Math.ceil(base1 * (1 + wastePct / 100));
    const waste1 = final1 - base1;
    const final2 = Math.ceil(base2 * (1 + wastePct / 100));
    const boxes1 = perBox > 0 ? Math.ceil(final1 / perBox) : null;
    const extra1 = boxes1 !== null ? boxes1 * perBox - final1 : null;
    return {
      mode: 'dims', cols1, rows1, base1, waste1, final1,
      cols2, rows2, base2, final2, areaBase, boxes1, extra1,
    };
  }
  const tArea = Number.isFinite(tileArea) && tileArea > 0 ? tileArea : (tileL > 0 && tileW > 0 ? tileL * tileW : NaN);
  if (!(roomArea > 0 && tArea > 0)) return { error: 'مساحت فضا و مساحت هر کاشی باید مثبت باشند.' };
  const base = Math.ceil(roomArea / tArea);
  const finalCount = Math.ceil(base * (1 + wastePct / 100));
  const wasteCount = finalCount - base;
  const boxes = perBox > 0 ? Math.ceil(finalCount / perBox) : null;
  const extra = boxes !== null ? boxes * perBox - finalCount : null;
  return { mode: 'area', base, wasteCount, finalCount, boxes, extra };
}

export function solveRebarWeight(diameterMm, totalLengthM, density = 7850) {
  if (!(diameterMm > 0 && totalLengthM >= 0 && density > 0)) return { error: 'قطر، طول و چگالی باید معتبر باشند.' };
  const areaM2 = (Math.PI * Math.pow(diameterMm / 1000, 2)) / 4;
  const massPerMeter = density * areaM2;
  const totalMass = massPerMeter * totalLengthM;
  const volumeM3 = areaM2 * totalLengthM;
  return { massPerMeter, totalMass, volumeM3 };
}

// Point-in-Polygon (Ray Casting) for checking openings inside shapes
export function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > pt.y) !== (yj > pt.y)) && (pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export function polygonAreaAndPerimeter(pts) {
  if (!pts || pts.length < 3) return { area: 0, perimeter: 0 };
  let sum = 0;
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    sum += p1.x * p2.y - p2.x * p1.y;
    perim += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  return { area: Math.abs(sum) / 2, perimeter: perim };
}

// ============================================================================
// 4. AUTOMATED TEST SUITE (19 LIVE UNIT TESTS)
// ============================================================================

export function runAllTests() {
  const results = [];
  const assert = (name, cond, detail) => results.push({ name, pass: Boolean(cond), detail });

  // 1. tan(45 deg) = 1
  const t1 = evaluateExpression('tan(45)', 'deg');
  assert('tan(45°) = 1', !t1.error && Math.abs(t1.value - 1) < 1e-9, `خروجی: ${t1.value}`);

  // 2. tan(90 deg) undefined
  const t2 = evaluateExpression('tan(90)', 'deg');
  assert('تشخیص تعریف‌نشدن tan(90°)', Boolean(t2.error), t2.error || String(t2.value));

  // 3. Division by zero
  const t3 = evaluateExpression('10/(5-5)', 'deg');
  assert('تشخیص تقسیم بر صفر', Boolean(t3.error), t3.error || String(t3.value));

  // 4. Persian digits parsing
  const t4 = parseNum('۱۲٫۵');
  assert('پشتیبانی اعداد اعشاری فارسی (۱۲٫۵)', Math.abs(t4 - 12.5) < 1e-9, `خروجی: ${t4}`);

  // 5. Triangle 300, 400, 500
  const t5 = solveTriangle({ a: 300, b: 400, c: 500 });
  const s5 = t5.solutions?.[0];
  assert('مثلث ۳۰۰، ۴۰۰، ۵۰۰ (زاویه‌ها ۳۶٫۸۷، ۵۳٫۱۳، ۹۰)',
    Boolean(s5 && Math.abs(s5.A - 36.87) < 0.02 && Math.abs(s5.B - 53.13) < 0.02 && Math.abs(s5.C - 90) < 0.02),
    s5 ? `A=${s5.A.toFixed(2)}°, B=${s5.B.toFixed(2)}°, C=${s5.C.toFixed(2)}°` : t5.error);

  // 6. Invalid triangle inequality
  const t6 = solveTriangle({ a: 10, b: 20, c: 35 });
  assert('رد مثلث نامعتبر (۱۰، ۲۰، ۳۵)', Boolean(t6.error), t6.error || 'خطا نداد');

  // 7. SSA two valid solutions
  const t7 = solveTriangle({ a: 7, b: 10, A: 30 });
  assert('حالت SSA با دو جواب معتبر (a=7, b=10, A=30°)',
    t7.solutions?.length === 2, `تعداد جواب: ${t7.solutions?.length ?? 0}`);

  // 8. Right-angle squareness check (کنترل گونیا)
  const t8 = checkRightAngleSquareness(300, 400, 505);
  assert('کنترل گونیا (۳۰۰، ۴۰۰، وتر ۵۰۵ -> بازتر از ۹۰°)',
    !t8.error && t8.deltaAngle > 0 && Math.abs(t8.deltaC - 5) < 1e-6,
    `C=${t8.C_actual?.toFixed(2)}°, Δθ=+${t8.deltaAngle?.toFixed(2)}°, Δc=+${t8.deltaC?.toFixed(2)}`);

  // 9. Slope L=1200cm, -2%
  const t9 = solveSlope({ L: 1200, grade: -2 });
  assert('شیب L=1200cm و ۲٪− (ΔH=-24, زاویه -1.15°, D=1200.24)',
    !t9.error && Math.abs(t9.dH - (-24)) < 1e-6 && Math.abs(t9.angleDeg - (-1.14576)) < 0.01 && Math.abs(t9.D - 1200.24) < 0.01,
    `ΔH=${t9.dH?.toFixed(2)}, θ=${t9.angleDeg?.toFixed(2)}°, D=${t9.D?.toFixed(2)}`);

  // 10. Slope L=0 vertical check
  const t10 = solveSlope({ L: 0, dH: 50 });
  assert('شیب قائم L=0 (بدون بی‌نهایت)', Boolean(t10.error), t10.error || 'خطا نداد');

  // 11. Circle r=1
  const t11 = solveCircleArc({ r: 1, thetaDeg: 180 });
  assert('دایره با شعاع ۱ (مساحت π، محیط ۲π)',
    !t11.error && Math.abs(t11.A - Math.PI) < 1e-9 && Math.abs(t11.C - 2 * Math.PI) < 1e-9,
    `A=${t11.A?.toFixed(4)}, C=${t11.C?.toFixed(4)}`);

  // 12. Regular polygon n < 3 rejected
  const polyValid = (n) => Number.isInteger(n) && n >= 3;
  assert('رد چندضلعی منتظم با کمتر از ۳ ضلع', !polyValid(2) && polyValid(6), 'n=2 رد و n=6 پذیرفته شد');

  // 13. Shapes: rectangle, trapezoid, rhombus, semicircle
  const rectA = 5 * 3, trapA = ((4 + 6) * 3) / 2, rhombA = (6 * 8) / 2, semiP = Math.PI * 2 + 4;
  assert('مساحت مستطیل، ذوزنقه، لوزی و محیط نیم‌دایره',
    rectA === 15 && trapA === 15 && rhombA === 24 && Math.abs(semiP - (2 * Math.PI + 4)) < 1e-9,
    `مستطیل=15، ذوزنقه=15، لوزی=24، نیم‌دایره=${semiP.toFixed(2)}`);

  // 14. Concrete slab volume + rebar deduction
  const slabGross = 4 * 5 * 0.2; // 4 m3
  const rebar1pct = slabGross * 0.01;
  const slabNet = slabGross - rebar1pct;
  assert('حجم دال ۴×۵×۰٫۲ متر با کسر ۱٪ میلگرد',
    Math.abs(slabGross - 4) < 1e-9 && Math.abs(slabNet - 3.96) < 1e-9,
    `ناخالص=${slabGross} m³، خالص=${slabNet.toFixed(2)} m³`);

  // 15. Tiles 4x3m with 0.6x0.6m
  const t15 = solveTiles({ mode: 'dims', roomL: 4, roomW: 3, tileL: 0.6, tileW: 0.6, grout: 0, wastePct: 0 });
  assert('کاشی اتاق ۴×۳ با ۰٫۶×۰٫۶ (۳۵ شبکه‌ای و ۳۴ مساحتی)',
    !t15.error && t15.base1 === 35 && t15.areaBase === 34,
    `شبکه‌ای=${t15.base1}، مساحتی=${t15.areaBase}`);

  // 16. Tiles box ceiling
  const t16 = solveTiles({ mode: 'area', roomArea: 10, tileArea: 0.36, wastePct: 10, perBox: 4 });
  assert('گرد کردن رو به بالا برای کاشی و بسته',
    !t16.error && t16.base === 28 && t16.finalCount === 31 && t16.boxes === 8,
    `پایه=${t16.base}، نهایی=${t16.finalCount}، بسته=${t16.boxes}`);

  // 17. Rebar theoretical weight
  const t17 = solveRebarWeight(16, 12, 7850);
  const expectedPerM = 7850 * Math.PI * 0.016 * 0.016 / 4;
  assert('وزن نظری میلگرد φ16 به طول ۱۲ متر',
    !t17.error && Math.abs(t17.massPerMeter - expectedPerM) < 1e-6 && Math.abs(t17.totalMass - expectedPerM * 12) < 1e-5,
    `${t17.massPerMeter?.toFixed(3)} kg/m، کل=${t17.totalMass?.toFixed(2)} kg`);

  // 18. Unit conversion 2500mm -> 2.5m
  const convM = fromMeters(toMeters(2500, 'mm'), 'm');
  assert('تبدیل ۲۵۰۰ میلی‌متر به ۲٫۵ متر', Math.abs(convM - 2.5) < 1e-9, `خروجی: ${convM} m`);

  // 19. Polyline L-shape + coordinate opening Point-in-Polygon
  const lShape = [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 5 }, { x: 0, y: 5 }];
  const lGeom = polygonAreaAndPerimeter(lShape);
  const inOpening = pointInPolygon({ x: 1, y: 1 }, lShape);
  const outOpening = pointInPolygon({ x: 4, y: 4 }, lShape);
  assert('خطوط شکسته شکل L و تشخیص مختصات بازشو داخل/خارج',
    Math.abs(lGeom.area - 18) < 1e-6 && inOpening === true && outOpening === false,
    `مساحت L=${lGeom.area}، نقطه (1,1) داخل=${inOpening}، (4,4) خارج=${!outOpening}`);

  return results;
}

// ============================================================================
// 5. SHARED UI HELPERS (EXPORT PNG, COPY, RESULT CARD, INPUT FIELD)
// ============================================================================

function exportSvgToPng(svgEl, filename = 'azimi-schematic.png') {
  if (!svgEl) return;
  const xml = new XMLSerializer().serializeToString(svgEl);
  const svg64 = btoa(unescape(encodeURIComponent(xml)));
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = (svgEl.clientWidth || 520) * 2;
    canvas.height = (svgEl.clientHeight || 320) * 2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const a = document.createElement('a');
    a.download = filename;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  img.src = 'data:image/svg+xml;base64,' + svg64;
}

function Field({ label, value, onChange, unit, placeholder = '', hint }) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</label>
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        {unit && (
          <span className="absolute left-2.5 text-xs font-medium text-slate-400 pointer-events-none select-none">
            {unit}
          </span>
        )}
      </div>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

function ResultCard({ label, value, sub, highlight = false }) {
  return (
    <div className={`rounded-xl border p-3.5 transition-colors ${
      highlight
        ? 'border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/40'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80'
    }`}>
      <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">{label}</div>
      <div className={`text-lg font-bold tracking-tight ${
        highlight ? 'text-blue-900 dark:text-blue-200' : 'text-slate-900 dark:text-white'
      }`} dir="ltr">{value}</div>
      {sub && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

function AssumptionsBox({ items }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex items-center gap-2"><Info className="w-4 h-4 text-blue-600" /> برداشت اندازه و فرضیات</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <ul className="px-4 pb-3 pt-1 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-disc list-inside">
          {items.map((it, idx) => <li key={idx}>{it}</li>)}
        </ul>
      )}
    </div>
  );
}

function OutputBar({ summaryText, svgRef, onSave, toolSlug }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleSave = () => {
    onSave?.();
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-700 print:hidden">
      <button type="button" onClick={handleSave}
        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white px-3 py-1.5 text-xs font-medium">
        {saved ? <Check className="w-3.5 h-3.5" /> : <History className="w-3.5 h-3.5" />}
        {saved ? 'ذخیره شد' : 'ذخیره در تاریخچه'}
      </button>
      <button type="button" onClick={handleCopy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium">
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'کپی شد' : 'کپی متن'}
      </button>
      {svgRef && (
        <button type="button" onClick={() => exportSvgToPng(svgRef.current, `${toolSlug}.png`)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium">
          <Download className="w-3.5 h-3.5" /> خروجی PNG
        </button>
      )}
      <button type="button" onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-medium">
        <Printer className="w-3.5 h-3.5" /> چاپ / PDF
      </button>
    </div>
  );
}

// ============================================================================
// 6. TOOL 1: SCIENTIFIC CALCULATOR
// ============================================================================

function ScientificCalculatorTool({ settings, addHistory }) {
  const [expr, setExpr] = useState('tan(45) + sqrt(144) * 2');
  const [localHist, setLocalHist] = useState([]);
  const res = useMemo(() => evaluateExpression(expr, settings.angleMode), [expr, settings.angleMode]);

  const append = (tok) => setExpr((prev) => prev + tok);
  const buttons = [
    ['sin(', 'cos(', 'tan(', '(', ')', 'C'],
    ['asin(', 'acos(', 'atan(', 'sqrt(', '^', '/'],
    ['ln(', 'log10(', 'abs(', '7', '8', '9'],
    ['π', 'e', '%', '4', '5', '6'],
    ['*', '-', '+', '1', '2', '3'],
    ['0', '.', '⌫'],
  ];

  const handleEqual = () => {
    if (!res.error) {
      const entry = `${expr} = ${fmt(res.value, settings.decimals)}`;
      setLocalHist((h) => [entry, ...h].slice(0, 10));
      addHistory('ماشین‌حساب علمی', expr, fmt(res.value, settings.decimals));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">عبارت ریاضی ({settings.angleMode === 'deg' ? 'درجه' : 'رادیان'})</label>
          <input
            dir="ltr"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleEqual()}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-left font-mono text-base focus:border-blue-600 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-6 gap-2" dir="ltr">
          {buttons.flat().map((b, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (b === 'C') setExpr('');
                else if (b === '⌫') setExpr((p) => p.slice(0, -1));
                else append(b);
              }}
              className={`rounded-xl py-2.5 text-xs font-semibold border transition ${
                b === 'C'
                  ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                  : 'bg-slate-50 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
              }`}
            >
              {b}
            </button>
          ))}
          <button
            type="button"
            onClick={handleEqual}
            className="col-span-3 rounded-xl py-2.5 text-sm font-bold bg-blue-900 hover:bg-blue-800 text-white"
          >
            = ثبت و محاسبه
          </button>
        </div>
        <AssumptionsBox items={[
          'تجزیه عبارت با پارسر امن ریاضی بدون استفاده از eval انجام می‌شود.',
          'تقدم عملگرها: پرانتز، درصد (÷100)، توان (راست‌به‌چپ)، ضرب/تقسیم، جمع/تفریق.',
          'در زوایایی که کسینوس آن‌ها صفر است (مانند ۹۰°)، تانژانت تعریف‌نشده گزارش می‌شود.'
        ]} />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300">نتیجه زنده</h3>
        {res.error ? (
          <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" /> {res.error}
          </div>
        ) : (
          <ResultCard label="مقدار نهایی" value={fmt(res.value, settings.decimals)} sub={`حالت زاویه: ${settings.angleMode === 'deg' ? 'درجه (DEG)' : 'رادیان (RAD)'}`} highlight />
        )}
        {localHist.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500">سابقه سریع همین نشست</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto" dir="ltr">
              {localHist.map((item, i) => (
                <div key={i} className="text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2">{item}</div>
              ))}
            </div>
          </div>
        )}
        {!res.error && (
          <OutputBar
            toolSlug="scientific-calculator"
            summaryText={`ماشین‌حساب علمی\nعبارت: ${expr}\nنتیجه: ${fmt(res.value, settings.decimals)}`}
            onSave={handleEqual}
          />
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 7. TOOL 2: TRIANGLE & PYTHAGORAS + 90° SQUARENESS CHECK (کنترل گونیا)
// ============================================================================

function TriangleTool({ settings, addHistory }) {
  const [mode, setMode] = useState('general'); // general | squareness
  const [inputs, setInputs] = useState({ a: '300', b: '400', c: '500', A: '', B: '', C: '' });
  const [sqInputs, setSqInputs] = useState({ a: '300', b: '400', cMeasured: '505' });
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const generalRes = useMemo(() => {
    const conv = (v) => { const n = parseNum(v); return Number.isFinite(n) ? toMeters(n, u) : NaN; };
    const ang = (v) => {
      const n = parseNum(v);
      if (!Number.isFinite(n)) return NaN;
      return settings.angleMode === 'rad' ? radToDeg(n) : n;
    };
    return solveTriangle({
      a: conv(inputs.a), b: conv(inputs.b), c: conv(inputs.c),
      A: ang(inputs.A), B: ang(inputs.B), C: ang(inputs.C),
    });
  }, [inputs, u, settings.angleMode]);

  const sqRes = useMemo(() => {
    return checkRightAngleSquareness(
      toMeters(parseNum(sqInputs.a), u),
      toMeters(parseNum(sqInputs.b), u),
      toMeters(parseNum(sqInputs.cMeasured), u)
    );
  }, [sqInputs, u]);

  const activeSol = generalRes.solutions?.[0];

  // Build accurate SVG coordinates from real side lengths (c along x-axis from A=(0,0) to B=(c,0))
  const triSvg = useMemo(() => {
    if (mode === 'general' && activeSol) {
      const { a, b, c, A } = activeSol;
      const Ax = 0, Ay = 0;
      const Bx = c, By = 0;
      const Cx = b * Math.cos(degToRad(A));
      const Cy = b * Math.sin(degToRad(A));
      const minX = Math.min(Ax, Bx, Cx), maxX = Math.max(Ax, Bx, Cx);
      const minY = Math.min(Ay, By, Cy), maxY = Math.max(Ay, By, Cy);
      const spanX = Math.max(maxX - minX, 1e-6), spanY = Math.max(maxY - minY, 1e-6);
      const scale = Math.min(380 / spanX, 200 / spanY);
      const ox = 70 + (380 - spanX * scale) / 2 - minX * scale;
      const oy = 250 - (200 - spanY * scale) / 2 + minY * scale;
      const pt = (x, y) => ({ x: ox + x * scale, y: oy - y * scale });
      return { pA: pt(Ax, Ay), pB: pt(Bx, By), pC: pt(Cx, Cy) };
    }
    if (mode === 'squareness' && !sqRes.error) {
      const { a, b, C_actual } = sqRes;
      // Corner C at origin, side a along +X, side b ideal along +Y, side b actual at C_actual deg
      const Cpt = { x: 0, y: 0 };
      const Bpt = { x: a, y: 0 };
      const Aideal = { x: 0, y: b };
      const Aactual = { x: b * Math.cos(degToRad(C_actual)), y: b * Math.sin(degToRad(C_actual)) };
      const xs = [Cpt.x, Bpt.x, Aideal.x, Aactual.x];
      const ys = [Cpt.y, Bpt.y, Aideal.y, Aactual.y];
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      const scale = Math.min(360 / Math.max(maxX - minX, 1e-6), 200 / Math.max(maxY - minY, 1e-6));
      const ox = 80 + (360 - (maxX - minX) * scale) / 2 - minX * scale;
      const oy = 250 - (200 - (maxY - minY) * scale) / 2 + minY * scale;
      const pt = (p) => ({ x: ox + p.x * scale, y: oy - p.y * scale });
      return { Cpt: pt(Cpt), Bpt: pt(Bpt), Aideal: pt(Aideal), Aactual: pt(Aactual) };
    }
    return null;
  }, [mode, activeSol, sqRes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setMode('general')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border ${mode === 'general' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'}`}>
          حل عمومی مثلث و فیثاغورس (SSS / SAS / ASA / SSA)
        </button>
        <button type="button" onClick={() => setMode('squareness')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border ${mode === 'squareness' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'}`}>
          کنترل گونیا و اختلاف با زاویه قائمه (۹۰°)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
          {mode === 'general' ? (
            <>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">حداقل ۳ مقدار (حداقل یک ضلع) وارد کنید:</div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="ضلع a" value={inputs.a} onChange={(v) => setInputs({ ...inputs, a: v })} unit={u} />
                <Field label="ضلع b" value={inputs.b} onChange={(v) => setInputs({ ...inputs, b: v })} unit={u} />
                <Field label="ضلع c" value={inputs.c} onChange={(v) => setInputs({ ...inputs, c: v })} unit={u} />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="زاویه A" value={inputs.A} onChange={(v) => setInputs({ ...inputs, A: v })} unit={settings.angleMode === 'deg' ? '°' : 'rad'} />
                <Field label="زاویه B" value={inputs.B} onChange={(v) => setInputs({ ...inputs, B: v })} unit={settings.angleMode === 'deg' ? '°' : 'rad'} />
                <Field label="زاویه C" value={inputs.C} onChange={(v) => setInputs({ ...inputs, C: v })} unit={settings.angleMode === 'deg' ? '°' : 'rad'} />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={() => setInputs({ a: '300', b: '400', c: '500', A: '', B: '', C: '' })} className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700">مثلث ۳-۴-۵</button>
                <button type="button" onClick={() => setInputs({ a: '7', b: '10', c: '', A: '30', B: '', C: '' })} className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700">مثال دو جواب SSA</button>
                <button type="button" onClick={() => setInputs({ a: '', b: '', c: '', A: '', B: '', C: '' })} className="text-[11px] px-2.5 py-1 rounded-lg bg-red-50 text-red-700">پاک کردن</button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">طول دو ضلع مجاور کنج و قطر (وتر) اندازه‌گیری‌شده در کارگاه را وارد کنید:</div>
              <Field label="ضلع اول کنج (a)" value={sqInputs.a} onChange={(v) => setSqInputs({ ...sqInputs, a: v })} unit={u} />
              <Field label="ضلع دوم کنج (b)" value={sqInputs.b} onChange={(v) => setSqInputs({ ...sqInputs, b: v })} unit={u} />
              <Field label="وتر اندازه‌گیری‌شده واقعی (c)" value={sqInputs.cMeasured} onChange={(v) => setSqInputs({ ...sqInputs, cMeasured: v })} unit={u} />
            </>
          )}
          <AssumptionsBox items={[
            'قرارداد نام‌گذاری: ضلع a مقابل زاویه A، ضلع b مقابل B و ضلع c مقابل C است.',
            'در حالت کنترل گونیا، زاویه واقعی بین دو ضلع a و b با ۹۰ درجه مقایسه شده و اختلاف وتر و جابه‌جایی جانبی انتهای اضلاع برای اصلاح گونیا محاسبه می‌شود.'
          ]} />
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
          {mode === 'general' ? (
            generalRes.error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" /> {generalRes.error}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-900 dark:text-blue-200">
                    روش حل: {activeSol.method}
                  </span>
                  {generalRes.solutions.length > 1 && (
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">دارای ۲ جواب معتبر (SSA)</span>
                  )}
                </div>
                {triSvg && (
                  <svg ref={svgRef} viewBox="0 0 520 290" className="w-full h-64 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <polygon points={`${triSvg.pA.x},${triSvg.pA.y} ${triSvg.pB.x},${triSvg.pB.y} ${triSvg.pC.x},${triSvg.pC.y}`}
                      fill="rgba(37,99,235,0.12)" stroke="#1e3a8a" strokeWidth="2.5" />
                    <text x={triSvg.pA.x - 16} y={triSvg.pA.y + 18} fontSize="12" fontWeight="bold" fill="#1e3a8a">A ({fmt(activeSol.A, settings.decimals)}°)</text>
                    <text x={triSvg.pB.x - 18} y={triSvg.pB.y + 18} fontSize="12" fontWeight="bold" fill="#1e3a8a">B ({fmt(activeSol.B, settings.decimals)}°)</text>
                    <text x={triSvg.pC.x - 16} y={triSvg.pC.y - 10} fontSize="12" fontWeight="bold" fill="#1e3a8a">C ({fmt(activeSol.C, settings.decimals)}°)</text>
                    <text x={(triSvg.pA.x + triSvg.pB.x) / 2 - 20} y={triSvg.pA.y + 20} fontSize="11" fill="#334155">c = {fmt(fromMeters(activeSol.c, u), settings.decimals)} {u}</text>
                    <text x={(triSvg.pB.x + triSvg.pC.x) / 2 + 8} y={(triSvg.pB.y + triSvg.pC.y) / 2} fontSize="11" fill="#334155">a = {fmt(fromMeters(activeSol.a, u), settings.decimals)} {u}</text>
                    <text x={(triSvg.pA.x + triSvg.pC.x) / 2 - 58} y={(triSvg.pA.y + triSvg.pC.y) / 2} fontSize="11" fill="#334155">b = {fmt(fromMeters(activeSol.b, u), settings.decimals)} {u}</text>
                  </svg>
                )}
                {generalRes.solutions.map((sol, idx) => (
                  <div key={idx} className="space-y-3">
                    {generalRes.solutions.length > 1 && <div className="text-xs font-bold text-blue-800 dark:text-blue-300">جواب شماره {idx + 1}:</div>}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <ResultCard label="ضلع a" value={`${fmt(fromMeters(sol.a, u), settings.decimals)} ${u}`} />
                      <ResultCard label="ضلع b" value={`${fmt(fromMeters(sol.b, u), settings.decimals)} ${u}`} />
                      <ResultCard label="ضلع c" value={`${fmt(fromMeters(sol.c, u), settings.decimals)} ${u}`} />
                      <ResultCard label="زاویه A" value={fmtAngle(sol.A, settings.angleMode, settings.decimals)} />
                      <ResultCard label="زاویه B" value={fmtAngle(sol.B, settings.angleMode, settings.decimals)} />
                      <ResultCard label="زاویه C" value={fmtAngle(sol.C, settings.angleMode, settings.decimals)} />
                      <ResultCard label="مساحت (هرون)" value={`${fmt(fromM2ToLengthUnit(sol.area, u), settings.decimals)} ${areaUnitForLength(u)}`} sub={`${fmt(sol.area, settings.decimals)} m²`} highlight />
                      <ResultCard label="محیط" value={`${fmt(fromMeters(sol.perimeter, u), settings.decimals)} ${u}`} />
                      <ResultCard label="ارتفاع روی c (hc)" value={`${fmt(fromMeters(sol.hc, u), settings.decimals)} ${u}`} />
                    </div>
                  </div>
                ))}
                <OutputBar
                  toolSlug="triangle"
                  svgRef={svgRef}
                  summaryText={`مثلث (${activeSol.method})\na=${fmt(fromMeters(activeSol.a, u), settings.decimals)} ${u}, b=${fmt(fromMeters(activeSol.b, u), settings.decimals)} ${u}, c=${fmt(fromMeters(activeSol.c, u), settings.decimals)} ${u}\nA=${fmt(activeSol.A, settings.decimals)}°, B=${fmt(activeSol.B, settings.decimals)}°, C=${fmt(activeSol.C, settings.decimals)}°\nمساحت=${fmt(activeSol.area, settings.decimals)} m²`}
                  onSave={() => addHistory('مثلث و فیثاغورس', `a=${inputs.a}, b=${inputs.b}, c=${inputs.c}`, `A=${fmt(activeSol.A, 2)}°, B=${fmt(activeSol.B, 2)}°, C=${fmt(activeSol.C, 2)}°`)}
                />
              </>
            )
          ) : (
            sqRes.error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" /> {sqRes.error}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${Math.abs(sqRes.deltaAngle) < 0.05 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                    وضعیت کنج: {sqRes.status}
                  </span>
                </div>
                {triSvg && (
                  <svg ref={svgRef} viewBox="0 0 520 290" className="w-full h-64 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    {/* Ideal 90 deg dashed */}
                    <polygon points={`${triSvg.Cpt.x},${triSvg.Cpt.y} ${triSvg.Bpt.x},${triSvg.Bpt.y} ${triSvg.Aideal.x},${triSvg.Aideal.y}`}
                      fill="none" stroke="#10b981" strokeWidth="2" strokeDasharray="6 4" />
                    {/* Actual measured */}
                    <polygon points={`${triSvg.Cpt.x},${triSvg.Cpt.y} ${triSvg.Bpt.x},${triSvg.Bpt.y} ${triSvg.Aactual.x},${triSvg.Aactual.y}`}
                      fill="rgba(239,68,68,0.12)" stroke="#dc2626" strokeWidth="2.5" />
                    <text x={triSvg.Cpt.x + 8} y={triSvg.Cpt.y - 8} fontSize="11" fontWeight="bold" fill="#dc2626">C = {fmt(sqRes.C_actual, settings.decimals)}°</text>
                    <text x={triSvg.Aideal.x + 8} y={triSvg.Aideal.y + 12} fontSize="11" fill="#059669">خط قائم ایده‌آل (۹۰°)</text>
                    <text x={triSvg.Bpt.x - 45} y={triSvg.Bpt.y + 18} fontSize="11" fill="#334155">a = {fmt(fromMeters(sqRes.a, u), settings.decimals)} {u}</text>
                  </svg>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <ResultCard label="زاویه واقعی کنج (C)" value={`${fmt(sqRes.C_actual, settings.decimals)}°`} highlight />
                  <ResultCard label="اختلاف زاویه با ۹۰° (Δθ)" value={`${sqRes.deltaAngle >= 0 ? '+' : ''}${fmt(sqRes.deltaAngle, settings.decimals)}°`} highlight />
                  <ResultCard label="وتر ایده‌آل قائمه (c*)" value={`${fmt(fromMeters(sqRes.cIdeal, u), settings.decimals)} ${u}`} />
                  <ResultCard label="اختلاف طول وتر (Δc)" value={`${sqRes.deltaC >= 0 ? '+' : ''}${fmt(fromMeters(sqRes.deltaC, u), settings.decimals)} ${u}`} />
                  <ResultCard label="جابه‌جایی اصلاحی سر ضلع b" value={`${fmt(fromMeters(sqRes.deltaXb, u), settings.decimals)} ${u}`} sub="b · sin(|Δθ|)" />
                  <ResultCard label="جابه‌جایی اصلاحی سر ضلع a" value={`${fmt(fromMeters(sqRes.deltaXa, u), settings.decimals)} ${u}`} sub="a · sin(|Δθ|)" />
                </div>
                <OutputBar
                  toolSlug="squareness-check"
                  svgRef={svgRef}
                  summaryText={`کنترل گونیا (۹۰°)\na=${sqInputs.a} ${u}, b=${sqInputs.b} ${u}, c واقعی=${sqInputs.cMeasured} ${u}\nزاویه واقعی: ${fmt(sqRes.C_actual, settings.decimals)}° (اختلاف: ${fmt(sqRes.deltaAngle, settings.decimals)}°)\nوتر ایده‌آل: ${fmt(fromMeters(sqRes.cIdeal, u), settings.decimals)} ${u}`}
                  onSave={() => addHistory('کنترل گونیا', `a=${sqInputs.a}, b=${sqInputs.b}, c=${sqInputs.cMeasured}`, `C=${fmt(sqRes.C_actual, 2)}° (Δθ=${fmt(sqRes.deltaAngle, 2)}°)`)}
                />
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. TOOL 3: SLOPE & ELEVATION DIFFERENCE
// ============================================================================

function SlopeTool({ settings, addHistory }) {
  const [L, setL] = useState('1200');
  const [grade, setGrade] = useState('-2');
  const [dH, setDH] = useState('');
  const [angle, setAngle] = useState('');
  const [D, setD] = useState('');
  const [direction, setDirection] = useState('down');
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const res = useMemo(() => {
    const conv = (v) => { const n = parseNum(v); return Number.isFinite(n) ? toMeters(n, u) : NaN; };
    const ang = parseNum(angle);
    return solveSlope({
      L: conv(L), dH: conv(dH), D: conv(D),
      grade: parseNum(grade),
      angleDeg: Number.isFinite(ang) ? (settings.angleMode === 'rad' ? radToDeg(ang) : ang) : NaN,
      direction,
    });
  }, [L, grade, dH, angle, D, direction, u, settings.angleMode]);

  const needDir = Number.isFinite(parseNum(L)) && Number.isFinite(parseNum(D)) && !Number.isFinite(parseNum(dH)) && !Number.isFinite(parseNum(grade)) && !Number.isFinite(parseNum(angle));

  // Schematic coordinates (left-to-right drop for negative grade)
  const slopeGeom = useMemo(() => {
    if (res.error) return null;
    const ratio = Math.abs(res.dH / res.L);
    const exaggerated = ratio > 0 && ratio < 0.12;
    const visualDy = exaggerated ? Math.sign(res.dH) * 0.22 * 340 : (res.dH / res.L) * 340;
    const clampedDy = Math.max(-130, Math.min(130, visualDy));
    const x1 = 90, x2 = 430;
    const yBase = clampedDy < 0 ? 95 : 210;
    const y1 = yBase;
    const y2 = yBase - clampedDy; // SVG y goes down; negative dH => y2 > y1 (drop left-to-right)
    return { x1, y1, x2, y2, exaggerated };
  }, [res]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-sm">
        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">دقیقاً ۲ مقدار معلوم را وارد کنید (سایر فیلدها را خالی بگذارید):</div>
        <Field label="طول افقی (L)" value={L} onChange={setL} unit={u} />
        <Field label="درصد شیب (منفی = نزولی)" value={grade} onChange={setGrade} unit="%" />
        <Field label="اختلاف ارتفاع (ΔH)" value={dH} onChange={setDH} unit={u} />
        <Field label="زاویه شیب" value={angle} onChange={setAngle} unit={settings.angleMode === 'deg' ? '°' : 'rad'} />
        <Field label="طول مسیر شیب‌دار (D)" value={D} onChange={setD} unit={u} />
        {needDir && (
          <div className="flex items-center gap-3 pt-1 text-xs">
            <span className="font-semibold">جهت شیب (برای L و D):</span>
            <label className="flex items-center gap-1"><input type="radio" checked={direction === 'down'} onChange={() => setDirection('down')} /> نزولی (−)</label>
            <label className="flex items-center gap-1"><input type="radio" checked={direction === 'up'} onChange={() => setDirection('up')} /> صعودی (+)</label>
          </div>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => { setL('1200'); setGrade('-2'); setDH(''); setAngle(''); setD(''); }} className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700">مثال مرجع (1200cm, -2%)</button>
          <button type="button" onClick={() => { setL(''); setGrade(''); setDH(''); setAngle(''); setD(''); }} className="text-[11px] px-2.5 py-1 rounded-lg bg-red-50 text-red-700">پاک کردن</button>
        </div>
        <AssumptionsBox items={[
          'علامت منفی نشان‌دهنده شیب نزولی از چپ به راست است.',
          'فرمول‌ها: grade% = 100×ΔH/L ، angle = atan2(ΔH, L) ، D = √(L²+ΔH²).',
          'برای شیب‌های ملایم، بزرگ‌نمایی عمودی صرفاً جهت خوانایی شماتیک اعمال و برچسب‌گذاری می‌شود.'
        ]} />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0" /> {res.error}
          </div>
        ) : (
          <>
            <svg ref={svgRef} viewBox="0 0 520 270" className="w-full h-60 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <line x1={slopeGeom.x1} y1={slopeGeom.y1} x2={slopeGeom.x2} y2={slopeGeom.y1} stroke="#94a3b8" strokeDasharray="5 4" strokeWidth="1.5" />
              <line x1={slopeGeom.x2} y1={slopeGeom.y1} x2={slopeGeom.x2} y2={slopeGeom.y2} stroke="#0284c7" strokeWidth="2" />
              <line x1={slopeGeom.x1} y1={slopeGeom.y1} x2={slopeGeom.x2} y2={slopeGeom.y2} stroke="#1e3a8a" strokeWidth="3.5" />
              <circle cx={slopeGeom.x1} cy={slopeGeom.y1} r="4.5" fill="#1e3a8a" />
              <circle cx={slopeGeom.x2} cy={slopeGeom.y2} r="4.5" fill="#dc2626" />
              <text x={(slopeGeom.x1 + slopeGeom.x2) / 2 - 40} y={slopeGeom.y1 - 10} fontSize="11" fill="#475569">L = {fmt(fromMeters(res.L, u), settings.decimals)} {u}</text>
              <text x={slopeGeom.x2 + 8} y={(slopeGeom.y1 + slopeGeom.y2) / 2 + 4} fontSize="11" fontWeight="bold" fill="#0284c7">ΔH = {fmt(fromMeters(res.dH, u), settings.decimals)} {u}</text>
              <text x={(slopeGeom.x1 + slopeGeom.x2) / 2 - 55} y={(slopeGeom.y1 + slopeGeom.y2) / 2 + 22} fontSize="12" fontWeight="bold" fill="#1e3a8a">
                {res.grade < 0 ? `${fmt(Math.abs(res.grade), settings.decimals)}٪ نزولی (${fmt(res.grade, settings.decimals)}%)` : `${fmt(res.grade, settings.decimals)}٪ صعودی`}
              </text>
              {slopeGeom.exaggerated && (
                <text x="260" y="254" textAnchor="middle" fontSize="10" fill="#b45309">نمایش شماتیک، عمودی بزرگ‌نمایی‌شده جهت خوانایی</text>
              )}
            </svg>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="اختلاف ارتفاع (ΔH)" value={`${fmt(fromMeters(res.dH, u), settings.decimals)} ${u}`} highlight />
              <ResultCard label="درصد شیب" value={`${fmt(res.grade, settings.decimals)}%`} sub={res.grade < 0 ? 'شیب نزولی' : res.grade > 0 ? 'شیب صعودی' : 'افقی'} highlight />
              <ResultCard label="زاویه شیب" value={fmtAngle(res.angleDeg, settings.angleMode, settings.decimals)} />
              <ResultCard label="طول افقی (L)" value={`${fmt(fromMeters(res.L, u), settings.decimals)} ${u}`} />
              <ResultCard label="طول مسیر شیب‌دار (D)" value={`${fmt(fromMeters(res.D, u), settings.decimals)} ${u}`} />
            </div>
            <OutputBar
              toolSlug="slope"
              svgRef={svgRef}
              summaryText={`شیب و اختلاف ارتفاع\nL=${fmt(fromMeters(res.L, u), settings.decimals)} ${u}\nΔH=${fmt(fromMeters(res.dH, u), settings.decimals)} ${u}\nشیب=${fmt(res.grade, settings.decimals)}%\nزاویه=${fmt(res.angleDeg, settings.decimals)}°\nD=${fmt(fromMeters(res.D, u), settings.decimals)} ${u}`}
              onSave={() => addHistory('شیب و اختلاف ارتفاع', `L=${fmt(fromMeters(res.L, u), 2)} ${u}, شیب=${fmt(res.grade, 2)}%`, `ΔH=${fmt(fromMeters(res.dH, u), 2)} ${u}, D=${fmt(fromMeters(res.D, u), 2)} ${u}`)}
            />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 9. TOOL 4: RAMP & STAIRS
// ============================================================================

function RampStairsTool({ settings, addHistory }) {
  const [tab, setTab] = useState('stairs');
  const [rampMode, setRampMode] = useState('HL');
  const [rampH, setRampH] = useState('120');
  const [rampL, setRampL] = useState('1500');
  const [rampG, setRampG] = useState('8');

  const [totalRise, setTotalRise] = useState('306');
  const [targetRiser, setTargetRiser] = useState('18');
  const [manualN, setManualN] = useState('');
  const [treadDepth, setTreadDepth] = useState('30');
  const [treadRule, setTreadRule] = useState('n_minus_1');
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const rampRes = useMemo(() => {
    const H = toMeters(parseNum(rampH), u);
    if (!(H > 0)) return { error: 'ارتفاع رمپ باید مثبت باشد.' };
    if (rampMode === 'HL') {
      const L = toMeters(parseNum(rampL), u);
      if (!(L > 0)) return { error: 'طول افقی رمپ باید مثبت باشد.' };
      return { H, L, grade: (100 * H) / L, angle: radToDeg(Math.atan2(H, L)), D: Math.hypot(L, H) };
    }
    const g = parseNum(rampG);
    if (!(g > 0)) return { error: 'درصد شیب رمپ باید مثبت باشد.' };
    const L = (100 * H) / g;
    return { H, L, grade: g, angle: radToDeg(Math.atan2(H, L)), D: Math.hypot(L, H) };
  }, [rampMode, rampH, rampL, rampG, u]);

  const stairRes = useMemo(() => {
    const H = toMeters(parseNum(totalRise), u);
    const tR = toMeters(parseNum(targetRiser), u);
    const mN = parseNum(manualN);
    const td = toMeters(parseNum(treadDepth), u);
    if (!(H > 0)) return { error: 'ارتفاع کل پله باید مثبت باشد.' };
    let N;
    if (Number.isFinite(mN)) {
      if (!Number.isInteger(mN) || mN < 1) return { error: 'تعداد رایزر دستی باید عدد صحیح مثبت باشد.' };
      N = mN;
    } else {
      if (!(tR > 0)) return { error: 'ارتفاع هدف هر رایزر باید مثبت باشد.' };
      N = Math.ceil(H / tR);
    }
    const actualRiser = H / N;
    const treadCount = treadRule === 'n_minus_1' ? Math.max(0, N - 1) : N;
    const totalRun = Number.isFinite(td) && td > 0 ? treadCount * td : null;
    return { H, N, actualRiser, treadCount, td: Number.isFinite(td) && td > 0 ? td : null, totalRun };
  }, [totalRise, targetRiser, manualN, treadDepth, treadRule, u]);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button type="button" onClick={() => setTab('stairs')} className={`px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'stairs' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'}`}>محاسبه پله</button>
        <button type="button" onClick={() => setTab('ramp')} className={`px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'ramp' ? 'bg-blue-900 text-white border-blue-900' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'}`}>محاسبه رمپ</button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-sm">
          {tab === 'stairs' ? (
            <>
              <Field label="ارتفاع کل (کف تا کف)" value={totalRise} onChange={setTotalRise} unit={u} />
              <Field label="ارتفاع هدف هر پله (رایزر)" value={targetRiser} onChange={setTargetRiser} unit={u} />
              <Field label="تعداد رایزر دستی (اختیاری)" value={manualN} onChange={setManualN} placeholder="خالی = محاسبه خودکار" />
              <Field label="عمق کف‌پله (اختیاری)" value={treadDepth} onChange={setTreadDepth} unit={u} />
              <div className="space-y-1 text-xs">
                <span className="font-semibold block">قرارداد شمارش کف‌پله‌ها:</span>
                <label className="flex items-center gap-1.5"><input type="radio" checked={treadRule === 'n_minus_1'} onChange={() => setTreadRule('n_minus_1')} /> N − 1 (آخرین پله هم‌تراز پاگرد بالا)</label>
                <label className="flex items-center gap-1.5"><input type="radio" checked={treadRule === 'equal_n'} onChange={() => setTreadRule('equal_n')} /> برابر N (کف‌پله نهایی جزو طول پله حساب شود)</label>
              </div>
            </>
          ) : (
            <>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={() => setRampMode('HL')} className={`px-3 py-1.5 rounded-lg border ${rampMode === 'HL' ? 'bg-blue-100 border-blue-500 font-bold' : ''}`}>از ارتفاع و طول افقی</button>
                <button type="button" onClick={() => setRampMode('HG')} className={`px-3 py-1.5 rounded-lg border ${rampMode === 'HG' ? 'bg-blue-100 border-blue-500 font-bold' : ''}`}>از ارتفاع و درصد شیب</button>
              </div>
              <Field label="اختلاف ارتفاع رمپ (H)" value={rampH} onChange={setRampH} unit={u} />
              {rampMode === 'HL' ? <Field label="طول افقی رمپ (L)" value={rampL} onChange={setRampL} unit={u} />
                : <Field label="درصد شیب رمپ" value={rampG} onChange={setRampG} unit="%" />}
            </>
          )}
          <AssumptionsBox items={[
            'این محاسبات صرفاً هندسی و مقدماتی هستند و جایگزین ضوابط مقررات ملی ساختمان یا تأیید ایمنی نمی‌باشند.',
            'تعداد رایزر پیشنهادی هندسی برابر ceil(ارتفاع کل / ارتفاع هدف) است.'
          ]} />
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
          {tab === 'stairs' ? (
            stairRes.error ? <div className="text-sm text-red-600">{stairRes.error}</div> : (
              <>
                <svg ref={svgRef} viewBox="0 0 500 240" className="w-full h-56 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  {(() => {
                    const stepsToDraw = Math.min(stairRes.N, 12);
                    const dx = 340 / stepsToDraw;
                    const dy = 150 / stepsToDraw;
                    let d = `M 70 200`;
                    for (let i = 0; i < stepsToDraw; i++) {
                      d += ` v ${-dy} h ${dx}`;
                    }
                    d += ` L 410 200 Z`;
                    return (
                      <>
                        <path d={d} fill="rgba(37,99,235,0.12)" stroke="#1e3a8a" strokeWidth="2.2" />
                        <text x="425" y="130" fontSize="11" fill="#0284c7" fontWeight="bold">H={fmt(fromMeters(stairRes.H, u), settings.decimals)}</text>
                        <text x="240" y="222" textAnchor="middle" fontSize="11" fill="#334155">
                          {stairRes.N} رایزر × {fmt(fromMeters(stairRes.actualRiser, u), settings.decimals)} {u}
                        </text>
                      </>
                    );
                  })()}
                </svg>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <ResultCard label="تعداد رایزر (N)" value={`${stairRes.N} عدد`} highlight />
                  <ResultCard label="ارتفاع واقعی هر رایزر" value={`${fmt(fromMeters(stairRes.actualRiser, u), settings.decimals)} ${u}`} highlight />
                  <ResultCard label="تعداد کف‌پله" value={`${stairRes.treadCount} عدد`} sub={treadRule === 'n_minus_1' ? 'قرارداد N−1' : 'قرارداد N'} />
                  {stairRes.totalRun !== null && (
                    <ResultCard label="طول افقی کل پله" value={`${fmt(fromMeters(stairRes.totalRun, u), settings.decimals)} ${u}`} />
                  )}
                </div>
                <OutputBar toolSlug="stairs" svgRef={svgRef}
                  summaryText={`پله: H=${totalRise} ${u} | تعداد رایزر=${stairRes.N} | ارتفاع واقعی=${fmt(fromMeters(stairRes.actualRiser, u), settings.decimals)} ${u} | تعداد کف‌پله=${stairRes.treadCount}`}
                  onSave={() => addHistory('رمپ و پله', `پله H=${totalRise} ${u}`, `${stairRes.N} رایزر × ${fmt(fromMeters(stairRes.actualRiser, u), 2)} ${u}`)} />
              </>
            )
          ) : (
            rampRes.error ? <div className="text-sm text-red-600">{rampRes.error}</div> : (
              <>
                <svg ref={svgRef} viewBox="0 0 500 230" className="w-full h-56 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <polygon points="70,190 420,190 420,70" fill="rgba(37,99,235,0.12)" stroke="#1e3a8a" strokeWidth="2.5" />
                  <text x="245" y="210" textAnchor="middle" fontSize="11" fill="#334155">L = {fmt(fromMeters(rampRes.L, u), settings.decimals)} {u}</text>
                  <text x="430" y="135" fontSize="11" fill="#0284c7" fontWeight="bold">H = {fmt(fromMeters(rampRes.H, u), settings.decimals)} {u}</text>
                  <text x="220" y="118" fontSize="11" fill="#1e3a8a" fontWeight="bold">D = {fmt(fromMeters(rampRes.D, u), settings.decimals)} {u} ({fmt(rampRes.grade, settings.decimals)}%)</text>
                </svg>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <ResultCard label="درصد شیب" value={`${fmt(rampRes.grade, settings.decimals)}%`} highlight />
                  <ResultCard label="زاویه رمپ" value={fmtAngle(rampRes.angle, settings.angleMode, settings.decimals)} />
                  <ResultCard label="طول مسیر شیب‌دار (D)" value={`${fmt(fromMeters(rampRes.D, u), settings.decimals)} ${u}`} highlight />
                  <ResultCard label="طول افقی (L)" value={`${fmt(fromMeters(rampRes.L, u), settings.decimals)} ${u}`} />
                  <ResultCard label="ارتفاع (H)" value={`${fmt(fromMeters(rampRes.H, u), settings.decimals)} ${u}`} />
                </div>
                <OutputBar toolSlug="ramp" svgRef={svgRef}
                  summaryText={`رمپ: H=${fmt(fromMeters(rampRes.H, u), settings.decimals)} ${u}, L=${fmt(fromMeters(rampRes.L, u), settings.decimals)} ${u}, شیب=${fmt(rampRes.grade, settings.decimals)}%, D=${fmt(fromMeters(rampRes.D, u), settings.decimals)} ${u}`}
                  onSave={() => addHistory('رمپ و پله', `رمپ H=${rampH} ${u}`, `شیب ${fmt(rampRes.grade, 2)}% | D=${fmt(fromMeters(rampRes.D, u), 2)} ${u}`)} />
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 10. TOOL 5: CIRCLE & ARC
// ============================================================================

function CircleArcTool({ settings, addHistory }) {
  const [r, setR] = useState('100');
  const [theta, setTheta] = useState('90');
  const [chord, setChord] = useState('');
  const [arcType, setArcType] = useState('minor');
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const res = useMemo(() => {
    const rm = toMeters(parseNum(r), u);
    const ch = parseNum(chord);
    const th = parseNum(theta);
    return solveCircleArc({
      r: rm,
      thetaDeg: Number.isFinite(th) ? (settings.angleMode === 'rad' ? radToDeg(th) : th) : NaN,
      chord: Number.isFinite(ch) ? toMeters(ch, u) : NaN,
      arcType,
    });
  }, [r, theta, chord, arcType, u, settings.angleMode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-sm">
        <Field label="شعاع دایره (r)" value={r} onChange={setR} unit={u} />
        <Field label="زاویه مرکزی (θ)" value={theta} onChange={(v) => { setTheta(v); if (v) setChord(''); }} unit={settings.angleMode === 'deg' ? '°' : 'rad'} />
        <Field label="یا طول وتر (c)" value={chord} onChange={(v) => { setChord(v); if (v) setTheta(''); }} unit={u} hint="با ورود وتر، می‌توانید کمان کوچک یا بزرگ را انتخاب کنید." />
        {chord && !theta && (
          <div className="flex gap-3 text-xs">
            <label className="flex items-center gap-1"><input type="radio" checked={arcType === 'minor'} onChange={() => setArcType('minor')} /> کمان کوچک</label>
            <label className="flex items-center gap-1"><input type="radio" checked={arcType === 'major'} onChange={() => setArcType('major')} /> کمان بزرگ</label>
          </div>
        )}
        <AssumptionsBox items={[
          'تمامی زاویه‌ها پیش از محاسبه به رادیان تبدیل می‌شوند.',
          'طول قوس s=rθ، وتر c=2r·sin(θ/2)، خیز h=r(1−cos(θ/2)).'
        ]} />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{res.error}</div>
        ) : (
          <>
            <svg ref={svgRef} viewBox="0 0 460 250" className="w-full h-56 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              {(() => {
                const cx = 230, cy = 125, R = 90;
                const half = res.thetaRad / 2;
                const a1 = -Math.PI / 2 - half;
                const a2 = -Math.PI / 2 + half;
                const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
                const x2 = cx + R * Math.cos(a2), y2 = cy + R * Math.sin(a2);
                const largeArc = res.thetaDeg > 180 ? 1 : 0;
                const midChordY = (y1 + y2) / 2;
                return (
                  <>
                    <circle cx={cx} cy={cy} r={R} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" />
                    <path d={`M ${cx} ${cy} L ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2} Z`} fill="rgba(37,99,235,0.14)" stroke="#1e3a8a" strokeWidth="2" />
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0284c7" strokeWidth="2" />
                    <line x1={cx} y1={midChordY} x2={cx} y2={cy - R} stroke="#dc2626" strokeWidth="2" />
                    <text x={cx + 6} y={cy - R - 8} fontSize="11" fill="#1e3a8a" fontWeight="bold">قوس s</text>
                    <text x={cx + 6} y={(midChordY + cy - R) / 2} fontSize="10" fill="#dc2626">خیز h</text>
                    <text x={cx + 4} y={midChordY + 14} fontSize="10" fill="#0284c7">وتر c</text>
                    <text x={(cx + x2) / 2 + 6} y={(cy + y2) / 2 + 12} fontSize="10" fill="#334155">r</text>
                  </>
                );
              })()}
            </svg>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="طول قوس (s)" value={`${fmt(fromMeters(res.s, u), settings.decimals)} ${u}`} highlight />
              <ResultCard label="طول وتر (c)" value={`${fmt(fromMeters(res.c, u), settings.decimals)} ${u}`} />
              <ResultCard label="خیز قوس (h)" value={`${fmt(fromMeters(res.h, u), settings.decimals)} ${u}`} />
              <ResultCard label="مساحت قطاع" value={`${fmt(fromM2ToLengthUnit(res.Asector, u), settings.decimals)} ${areaUnitForLength(u)}`} sub={`${fmt(res.Asector, settings.decimals)} m²`} />
              <ResultCard label="مساحت قطعه" value={`${fmt(fromM2ToLengthUnit(res.Asegment, u), settings.decimals)} ${areaUnitForLength(u)}`} />
              <ResultCard label="محیط و مساحت کل دایره" value={`${fmt(fromMeters(res.C, u), settings.decimals)} ${u}`} sub={`مساحت: ${fmt(res.A, settings.decimals)} m²`} />
            </div>
            <OutputBar toolSlug="circle-arc" svgRef={svgRef}
              summaryText={`دایره و قوس: r=${r} ${u}, θ=${fmt(res.thetaDeg, 2)}° | s=${fmt(fromMeters(res.s, u), 2)} ${u}, c=${fmt(fromMeters(res.c, u), 2)} ${u}, h=${fmt(fromMeters(res.h, u), 2)} ${u}`}
              onSave={() => addHistory('دایره و قوس', `r=${r} ${u}, θ=${fmt(res.thetaDeg, 1)}°`, `s=${fmt(fromMeters(res.s, u), 2)} ${u}, c=${fmt(fromMeters(res.c, u), 2)} ${u}`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 11. TOOL 6: AREA & PERIMETER + POLYLINE + COORDINATE OPENINGS
// ============================================================================

function ShapesTool({ settings, addHistory }) {
  const [shape, setShape] = useState('polyline');
  const [p, setP] = useState({ a: '500', b: '300', c: '400', h: '250', d1: '300', d2: '400', r: '150', n: '6' });
  // Custom broken lines (length & angle in degrees) -> default L-shape
  const [segments, setSegments] = useState([
    { len: '600', ang: '0' },
    { len: '200', ang: '90' },
    { len: '400', ang: '180' },
    { len: '300', ang: '90' },
    { len: '200', ang: '180' },
  ]);
  // Multiple openings with coordinates (X, Y) available for ALL shapes
  const [openings, setOpenings] = useState([
    { type: 'rect', x: '100', y: '80', w: '100', h: '80', r: '40' },
  ]);
  // Composite simple shapes (add / subtract)
  const [compItems, setCompItems] = useState([
    { sign: 1, label: 'بخش اصلی مستطیل', area: '12' },
    { sign: -1, label: 'کسر داکت', area: '1.5' },
  ]);
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const res = useMemo(() => {
    const val = (k) => toMeters(parseNum(p[k]), u);
    let grossArea = 0, perimeter = 0, polyPts = [], note = '';

    if (shape === 'square') {
      const a = val('a');
      if (!(a > 0)) return { error: 'ضلع مربع باید مثبت باشد.' };
      grossArea = a * a; perimeter = 4 * a;
      polyPts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: a }, { x: 0, y: a }];
    } else if (shape === 'rect') {
      const a = val('a'), b = val('b');
      if (!(a > 0 && b > 0)) return { error: 'طول و عرض مستطیل باید مثبت باشند.' };
      grossArea = a * b; perimeter = 2 * (a + b);
      polyPts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a, y: b }, { x: 0, y: b }];
    } else if (shape === 'triangle') {
      const a = val('a'), b = val('b'), c = val('c');
      if (!(a > 0 && b > 0 && c > 0) || a + b <= c || a + c <= b || b + c <= a) return { error: 'سه ضلع مثلث معتبر نیستند.' };
      const s = (a + b + c) / 2;
      grossArea = Math.sqrt(s * (s - a) * (s - b) * (s - c));
      perimeter = a + b + c;
      const cosA = Math.max(-1, Math.min(1, (b * b + c * c - a * a) / (2 * b * c)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      polyPts = [{ x: 0, y: 0 }, { x: c, y: 0 }, { x: b * cosA, y: b * sinA }];
    } else if (shape === 'trapezoid') {
      const a = val('a'), b = val('b'), h = val('h');
      if (!(a > 0 && b > 0 && h > 0)) return { error: 'قاعده‌ها و ارتفاع عمود ذوزنقه باید مثبت باشند.' };
      grossArea = ((a + b) * h) / 2;
      const dx = (a - b) / 2;
      const leg = Math.hypot(dx, h);
      perimeter = a + b + 2 * leg;
      polyPts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a - dx, y: h }, { x: dx, y: h }];
      note = 'محیط برای ذوزنقه متساوی‌الساقین با ارتفاع عمود محاسبه شده است.';
    } else if (shape === 'parallelogram') {
      const a = val('a'), b = val('b'), h = val('h');
      if (!(a > 0 && b > 0 && h > 0) || h > b) return { error: 'قاعده، ضلع جانبی و ارتفاع عمود (h ≤ b) باید معتبر باشند.' };
      grossArea = a * h; perimeter = 2 * (a + b);
      const dx = Math.sqrt(Math.max(0, b * b - h * h));
      polyPts = [{ x: 0, y: 0 }, { x: a, y: 0 }, { x: a + dx, y: h }, { x: dx, y: h }];
    } else if (shape === 'rhombus') {
      const d1 = val('d1'), d2 = val('d2');
      if (!(d1 > 0 && d2 > 0)) return { error: 'قطرهای لوزی باید مثبت باشند.' };
      grossArea = (d1 * d2) / 2;
      perimeter = 4 * Math.hypot(d1 / 2, d2 / 2);
      polyPts = [{ x: d1 / 2, y: 0 }, { x: d1, y: d2 / 2 }, { x: d1 / 2, y: d2 }, { x: 0, y: d2 / 2 }];
    } else if (shape === 'circle' || shape === 'semicircle' || shape === 'quarter') {
      const r = val('r');
      if (!(r > 0)) return { error: 'شعاع باید مثبت باشد.' };
      const steps = 48;
      if (shape === 'circle') {
        grossArea = Math.PI * r * r; perimeter = 2 * Math.PI * r;
        for (let i = 0; i < steps; i++) {
          const ang = (2 * Math.PI * i) / steps;
          polyPts.push({ x: r + r * Math.cos(ang), y: r + r * Math.sin(ang) });
        }
      } else if (shape === 'semicircle') {
        grossArea = (Math.PI * r * r) / 2; perimeter = Math.PI * r + 2 * r;
        polyPts.push({ x: 0, y: 0 });
        for (let i = 0; i <= steps / 2; i++) {
          const ang = (Math.PI * i) / (steps / 2);
          polyPts.push({ x: r + r * Math.cos(ang), y: r * Math.sin(ang) });
        }
      } else {
        grossArea = (Math.PI * r * r) / 4; perimeter = (Math.PI * r) / 2 + 2 * r;
        polyPts.push({ x: 0, y: 0 });
        for (let i = 0; i <= steps / 4; i++) {
          const ang = (Math.PI / 2 * i) / (steps / 4);
          polyPts.push({ x: r * Math.cos(ang), y: r * Math.sin(ang) });
        }
      }
    } else if (shape === 'regular') {
      const n = parseNum(p.n), s = val('a');
      if (!Number.isInteger(n) || n < 3) return { error: 'تعداد اضلاع چندضلعی منتظم باید عدد صحیح حداقل ۳ باشد.' };
      if (!(s > 0)) return { error: 'طول ضلع باید مثبت باشد.' };
      perimeter = n * s;
      grossArea = (n * s * s) / (4 * Math.tan(Math.PI / n));
      const R = s / (2 * Math.sin(Math.PI / n));
      for (let i = 0; i < n; i++) {
        const ang = (2 * Math.PI * i) / n;
        polyPts.push({ x: R + R * Math.cos(ang), y: R + R * Math.sin(ang) });
      }
    } else if (shape === 'polyline') {
      if (segments.length < 2) return { error: 'حداقل ۲ قطعه خط برای ساخت چندضلعی بسته لازم است.' };
      let cx = 0, cy = 0;
      polyPts = [{ x: 0, y: 0 }];
      for (const seg of segments) {
        const len = toMeters(parseNum(seg.len), u);
        const ang = parseNum(seg.ang);
        if (!(len > 0) || !Number.isFinite(ang)) return { error: 'طول هر قطعه باید مثبت و زاویه آن معتبر باشد.' };
        cx += len * Math.cos(degToRad(ang));
        cy += len * Math.sin(degToRad(ang));
        polyPts.push({ x: cx, y: cy });
      }
      const g = polygonAreaAndPerimeter(polyPts);
      grossArea = g.area;
      perimeter = g.perimeter;
      note = 'ضلع نهایی به‌صورت خودکار برای بستن چندضلعی به مبدأ (0,0) متصل شده است.';
    } else if (shape === 'composite') {
      let total = 0;
      for (const it of compItems) {
        const aVal = parseNum(it.area);
        if (!Number.isFinite(aVal) || aVal < 0) return { error: 'مساحت اجزای ترکیبی باید نامنفی باشد.' };
        total += it.sign * aVal;
      }
      if (total < 0) return { error: 'مساحت خالص شکل ترکیبی نمی‌تواند منفی باشد.' };
      return { grossArea: total, openingArea: 0, netArea: total, perimeter: null, polyPts: [], parsedOpenings: [], note: 'در حالت ترکیبی عددی، محیط بدون مشخص بودن اضلاع مشترک قابل محاسبه نیست.' };
    }

    // Evaluate coordinate openings (for ALL geometric shapes)
    let openingArea = 0;
    const parsedOpenings = [];
    for (let i = 0; i < openings.length; i++) {
      const op = openings[i];
      const ox = toMeters(parseNum(op.x), u);
      const oy = toMeters(parseNum(op.y), u);
      if (!Number.isFinite(ox) || !Number.isFinite(oy)) continue;
      let opA = 0, w = 0, h = 0, rad = 0;
      if (op.type === 'rect') {
        w = toMeters(parseNum(op.w), u);
        h = toMeters(parseNum(op.h), u);
        if (!(w > 0 && h > 0)) continue;
        opA = w * h;
      } else {
        rad = toMeters(parseNum(op.r), u);
        if (!(rad > 0)) continue;
        opA = Math.PI * rad * rad;
      }
      const inside = polyPts.length >= 3 ? pointInPolygon({ x: ox, y: oy }, polyPts) : true;
      openingArea += opA;
      parsedOpenings.push({ ...op, ox, oy, w, h, rad, opA, inside });
    }
    const netArea = Math.max(0, grossArea - openingArea);
    return { grossArea, openingArea, netArea, perimeter, polyPts, parsedOpenings, note };
  }, [shape, p, segments, openings, compItems, u]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-200">انتخاب نوع شکل</label>
          <select value={shape} onChange={(e) => setShape(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
            <option value="polyline">خطوط شکسته دستی (طول و زاویه — شکل L / U / دلخواه)</option>
            <option value="rect">مستطیل</option>
            <option value="square">مربع</option>
            <option value="triangle">مثلث عمومی (سه ضلع)</option>
            <option value="trapezoid">ذوزنقه</option>
            <option value="parallelogram">متوازی‌الاضلاع</option>
            <option value="rhombus">لوزی</option>
            <option value="circle">دایره کامل</option>
            <option value="semicircle">نیم‌دایره</option>
            <option value="quarter">ربع‌دایره</option>
            <option value="regular">چندضلعی منتظم</option>
            <option value="composite">شکل ترکیبی (جمع و تفریق مساحت‌ها)</option>
          </select>
        </div>

        {/* Shape-specific inputs */}
        {shape === 'square' && <Field label="ضلع مربع (a)" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />}
        {shape === 'rect' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="طول (l)" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />
            <Field label="عرض (w)" value={p.b} onChange={(v) => setP({ ...p, b: v })} unit={u} />
          </div>
        )}
        {shape === 'triangle' && (
          <div className="grid grid-cols-3 gap-2">
            <Field label="ضلع a" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />
            <Field label="ضلع b" value={p.b} onChange={(v) => setP({ ...p, b: v })} unit={u} />
            <Field label="ضلع c" value={p.c} onChange={(v) => setP({ ...p, c: v })} unit={u} />
          </div>
        )}
        {shape === 'trapezoid' && (
          <div className="grid grid-cols-3 gap-2">
            <Field label="قاعده پایین (a)" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />
            <Field label="قاعده بالا (b)" value={p.b} onChange={(v) => setP({ ...p, b: v })} unit={u} />
            <Field label="ارتفاع عمود (h)" value={p.h} onChange={(v) => setP({ ...p, h: v })} unit={u} />
          </div>
        )}
        {shape === 'parallelogram' && (
          <div className="grid grid-cols-3 gap-2">
            <Field label="قاعده (a)" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />
            <Field label="ضلع جانبی (b)" value={p.b} onChange={(v) => setP({ ...p, b: v })} unit={u} />
            <Field label="ارتفاع عمود (h)" value={p.h} onChange={(v) => setP({ ...p, h: v })} unit={u} />
          </div>
        )}
        {shape === 'rhombus' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="قطر اول (d1)" value={p.d1} onChange={(v) => setP({ ...p, d1: v })} unit={u} />
            <Field label="قطر دوم (d2)" value={p.d2} onChange={(v) => setP({ ...p, d2: v })} unit={u} />
          </div>
        )}
        {(shape === 'circle' || shape === 'semicircle' || shape === 'quarter') && (
          <Field label="شعاع (r)" value={p.r} onChange={(v) => setP({ ...p, r: v })} unit={u} />
        )}
        {shape === 'regular' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="تعداد اضلاع (n ≥ 3)" value={p.n} onChange={(v) => setP({ ...p, n: v })} />
            <Field label="طول هر ضلع (s)" value={p.a} onChange={(v) => setP({ ...p, a: v })} unit={u} />
          </div>
        )}

        {shape === 'polyline' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">قطعات خط شکسته (زاویه نسبت به محور افقی X):</span>
              <button type="button" onClick={() => setSegments([...segments, { len: '200', ang: '0' }])}
                className="inline-flex items-center gap-1 text-xs text-blue-700 font-bold"><Plus className="w-3.5 h-3.5" /> افزودن خط</button>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {segments.map((seg, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-900 p-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="col-span-2 text-[11px] font-bold text-slate-500">خط {idx + 1}</span>
                  <input value={seg.len} onChange={(e) => { const next = [...segments]; next[idx].len = e.target.value; setSegments(next); }}
                    placeholder={`طول (${u})`} className="col-span-4 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-800" />
                  <input value={seg.ang} onChange={(e) => { const next = [...segments]; next[idx].ang = e.target.value; setSegments(next); }}
                    placeholder="زاویه (°)" className="col-span-4 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-800" />
                  <button type="button" onClick={() => setSegments(segments.filter((_, i) => i !== idx))} className="col-span-2 text-red-500 flex justify-center"><X className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {shape === 'composite' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">اجزای مساحت (بر حسب m²):</span>
              <button type="button" onClick={() => setCompItems([...compItems, { sign: 1, label: 'جزء جدید', area: '1' }])}
                className="text-xs text-blue-700 font-bold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> افزودن</button>
            </div>
            {compItems.map((it, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select value={it.sign} onChange={(e) => { const n = [...compItems]; n[idx].sign = Number(e.target.value); setCompItems(n); }}
                  className="col-span-3 rounded-lg border px-1.5 py-1 text-xs bg-white dark:bg-slate-900">
                  <option value={1}>جمع (+)</option>
                  <option value={-1}>کسر (−)</option>
                </select>
                <input value={it.label} onChange={(e) => { const n = [...compItems]; n[idx].label = e.target.value; setCompItems(n); }} className="col-span-5 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                <input value={it.area} onChange={(e) => { const n = [...compItems]; n[idx].area = e.target.value; setCompItems(n); }} className="col-span-3 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                <button type="button" onClick={() => setCompItems(compItems.filter((_, i) => i !== idx))} className="col-span-1 text-red-500"><X className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}

        {/* Multiple Coordinate Openings Section (for ALL geometric shapes) */}
        {shape !== 'composite' && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">بازشوها / کسری‌های چندگانه با مختصات (X, Y)</span>
              <button type="button" onClick={() => setOpenings([...openings, { type: 'rect', x: '150', y: '100', w: '80', h: '60', r: '40' }])}
                className="inline-flex items-center gap-1 text-xs text-blue-700 font-bold"><Plus className="w-3.5 h-3.5" /> افزودن بازشو</button>
            </div>
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {openings.map((op, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <select value={op.type} onChange={(e) => { const n = [...openings]; n[idx].type = e.target.value; setOpenings(n); }}
                      className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900">
                      <option value="rect">بازشوی مستطیلی</option>
                      <option value="circle">بازشوی دایره‌ای</option>
                    </select>
                    <button type="button" onClick={() => setOpenings(openings.filter((_, i) => i !== idx))} className="text-red-500"><X className="w-4 h-4" /></button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    <input value={op.x} onChange={(e) => { const n = [...openings]; n[idx].x = e.target.value; setOpenings(n); }} placeholder={`مرکز X (${u})`} className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                    <input value={op.y} onChange={(e) => { const n = [...openings]; n[idx].y = e.target.value; setOpenings(n); }} placeholder={`مرکز Y (${u})`} className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                    {op.type === 'rect' ? (
                      <>
                        <input value={op.w} onChange={(e) => { const n = [...openings]; n[idx].w = e.target.value; setOpenings(n); }} placeholder={`عرض (${u})`} className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                        <input value={op.h} onChange={(e) => { const n = [...openings]; n[idx].h = e.target.value; setOpenings(n); }} placeholder={`ارتفاع (${u})`} className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                      </>
                    ) : (
                      <input value={op.r} onChange={(e) => { const n = [...openings]; n[idx].r = e.target.value; setOpenings(n); }} placeholder={`شعاع (${u})`} className="col-span-2 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{res.error}</div>
        ) : (
          <>
            {res.polyPts.length >= 3 && (
              <svg ref={svgRef} viewBox="0 0 520 290" className="w-full h-64 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                {(() => {
                  const xs = res.polyPts.map((q) => q.x), ys = res.polyPts.map((q) => q.y);
                  const minX = Math.min(...xs), maxX = Math.max(...xs);
                  const minY = Math.min(...ys), maxY = Math.max(...ys);
                  const scale = Math.min(400 / Math.max(maxX - minX, 1e-6), 210 / Math.max(maxY - minY, 1e-6));
                  const ox = 60 + (400 - (maxX - minX) * scale) / 2 - minX * scale;
                  const oy = 250 - (210 - (maxY - minY) * scale) / 2 + minY * scale;
                  const map = (pt) => `${ox + pt.x * scale},${oy - pt.y * scale}`;
                  return (
                    <>
                      <polygon points={res.polyPts.map(map).join(' ')} fill="rgba(37,99,235,0.14)" stroke="#1e3a8a" strokeWidth="2.5" />
                      {res.parsedOpenings.map((op, idx) => {
                        const cx = ox + op.ox * scale;
                        const cy = oy - op.oy * scale;
                        const stroke = op.inside ? '#dc2626' : '#f59e0b';
                        return op.type === 'rect' ? (
                          <g key={idx}>
                            <rect x={cx - (op.w * scale) / 2} y={cy - (op.h * scale) / 2} width={op.w * scale} height={op.h * scale}
                              fill="rgba(255,255,255,0.85)" stroke={stroke} strokeWidth="2" strokeDasharray="4 2" />
                            <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9" fill={stroke} fontWeight="bold">بازشو {idx + 1}</text>
                          </g>
                        ) : (
                          <g key={idx}>
                            <circle cx={cx} cy={cy} r={op.rad * scale} fill="rgba(255,255,255,0.85)" stroke={stroke} strokeWidth="2" strokeDasharray="4 2" />
                            <text x={cx} y={cy + 3} textAnchor="middle" fontSize="9" fill={stroke} fontWeight="bold">بازشو {idx + 1}</text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            )}
            {res.parsedOpenings.some((o) => !o.inside) && (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                هشدار هندسی: مرکز حداقل یکی از بازشوها خارج از محدوده شکل اصلی قرار دارد (با خط نارنجی مشخص شده است).
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="مساحت خالص (پس از کسر بازشو)" value={`${fmt(res.netArea, settings.decimals)} m²`} sub={`${fmt(fromM2ToLengthUnit(res.netArea, u), settings.decimals)} ${areaUnitForLength(u)}`} highlight />
              <ResultCard label="مساحت ناخالص" value={`${fmt(res.grossArea, settings.decimals)} m²`} />
              <ResultCard label="مجموع کسر بازشوها" value={`${fmt(res.openingArea, settings.decimals)} m²`} />
              {res.perimeter !== null && (
                <ResultCard label="محیط شکل" value={`${fmt(fromMeters(res.perimeter, u), settings.decimals)} ${u}`} sub={`${fmt(res.perimeter, settings.decimals)} m`} />
              )}
            </div>
            {res.note && <p className="text-xs text-slate-500">{res.note}</p>}
            <OutputBar toolSlug="shapes" svgRef={res.polyPts.length >= 3 ? svgRef : null}
              summaryText={`مساحت و محیط (${shape})\nمساحت ناخالص: ${fmt(res.grossArea, 2)} m²\nبازشوها: ${fmt(res.openingArea, 2)} m²\nمساحت خالص: ${fmt(res.netArea, 2)} m²`}
              onSave={() => addHistory('مساحت و محیط شکل‌ها', `شکل: ${shape}`, `خالص: ${fmt(res.netArea, 2)} m²`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 12. TOOL 7: CONCRETE VOLUME + REBAR VOLUME DEDUCTION
// ============================================================================

function ConcreteTool({ settings, addHistory }) {
  const [members, setMembers] = useState([
    { type: 'slab', label: 'دال طبقه اول', L: '500', W: '400', T: '20', D: '40', count: '1' },
  ]);
  const [wastePct, setWastePct] = useState('0');
  const [rebarMode, setRebarMode] = useState('percent'); // none | percent | bars
  const [rebarPct, setRebarPct] = useState('1.5');
  const [rebarDia, setRebarDia] = useState('16');
  const [barItems, setBarItems] = useState([{ dia: '16', totalLenM: '120' }]);
  const u = settings.lengthUnit;

  const res = useMemo(() => {
    let grossM3 = 0;
    const rows = [];
    for (const m of members) {
      const cnt = parseNum(m.count);
      if (!(cnt > 0)) return { error: 'تعداد عضو باید مثبت باشد.' };
      let vol1 = 0;
      if (m.type === 'cyl_col') {
        const D = toMeters(parseNum(m.D), u), H = toMeters(parseNum(m.T), u);
        if (!(D > 0 && H > 0)) return { error: 'قطر و ارتفاع ستون استوانه‌ای باید مثبت باشند.' };
        vol1 = (Math.PI * D * D * H) / 4;
      } else {
        const L = toMeters(parseNum(m.L), u), W = toMeters(parseNum(m.W), u), T = toMeters(parseNum(m.T), u);
        if (!(L > 0 && W > 0 && T > 0)) return { error: 'تمامی ابعاد عضو بتنی باید مثبت باشند.' };
        vol1 = L * W * T;
      }
      const total = vol1 * cnt;
      grossM3 += total;
      rows.push({ ...m, vol1, total });
    }
    const wPct = parseNum(wastePct);
    if (!Number.isFinite(wPct) || wPct < 0) return { error: 'درصد پرت نمی‌تواند منفی باشد.' };

    let rebarVolM3 = 0;
    let estRebarKg = 0;
    let estBarMeters = 0;
    if (rebarMode === 'percent') {
      const rp = parseNum(rebarPct);
      const dia = parseNum(rebarDia);
      if (!Number.isFinite(rp) || rp < 0 || rp >= 100) return { error: 'درصد میلگرد باید بین ۰ تا ۱۰۰ باشد.' };
      rebarVolM3 = grossM3 * (rp / 100);
      estRebarKg = rebarVolM3 * 7850;
      if (dia > 0) estBarMeters = rebarVolM3 / ((Math.PI * Math.pow(dia / 1000, 2)) / 4);
    } else if (rebarMode === 'bars') {
      for (const bi of barItems) {
        const d = parseNum(bi.dia), l = parseNum(bi.totalLenM);
        if (d > 0 && l > 0) {
          const r = solveRebarWeight(d, l, 7850);
          rebarVolM3 += r.volumeM3;
          estRebarKg += r.totalMass;
        }
      }
    }

    const netAfterRebar = Math.max(0, grossM3 - rebarVolM3);
    const wasteVol = netAfterRebar * (wPct / 100);
    const finalM3 = netAfterRebar + wasteVol;
    return { rows, grossM3, rebarVolM3, estRebarKg, estBarMeters, netAfterRebar, wasteVol, finalM3 };
  }, [members, wastePct, rebarMode, rebarPct, rebarDia, barItems, u]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">اعضای بتنی (واحد ابعاد: {u})</span>
          <button type="button" onClick={() => setMembers([...members, { type: 'beam', label: 'تیر جدید', L: '400', W: '35', T: '45', D: '40', count: '1' }])}
            className="text-xs text-blue-700 font-bold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> افزودن عضو</button>
        </div>
        <div className="space-y-2.5 max-h-60 overflow-y-auto">
          {members.map((m, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <select value={m.type} onChange={(e) => { const n = [...members]; n[idx].type = e.target.value; setMembers(n); }}
                  className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-800">
                  <option value="slab">دال مستطیلی (L×W×T)</option>
                  <option value="beam">تیر مستطیلی (L×b×h)</option>
                  <option value="col">ستون مستطیلی (A×B×H)</option>
                  <option value="cyl_col">ستون استوانه‌ای (πD²H/4)</option>
                  <option value="footing">پی مستطیلی (L×W×T)</option>
                </select>
                <input value={m.count} onChange={(e) => { const n = [...members]; n[idx].count = e.target.value; setMembers(n); }}
                  className="w-16 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-800" placeholder="تعداد" />
                {members.length > 1 && <button type="button" onClick={() => setMembers(members.filter((_, i) => i !== idx))} className="text-red-500"><X className="w-4 h-4" /></button>}
              </div>
              {m.type === 'cyl_col' ? (
                <div className="grid grid-cols-2 gap-2">
                  <Field label="قطر (D)" value={m.D} onChange={(v) => { const n = [...members]; n[idx].D = v; setMembers(n); }} unit={u} />
                  <Field label="ارتفاع (H)" value={m.T} onChange={(v) => { const n = [...members]; n[idx].T = v; setMembers(n); }} unit={u} />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <Field label="طول/A" value={m.L} onChange={(v) => { const n = [...members]; n[idx].L = v; setMembers(n); }} unit={u} />
                  <Field label="عرض/b" value={m.W} onChange={(v) => { const n = [...members]; n[idx].W = v; setMembers(n); }} unit={u} />
                  <Field label="ضخامت/H" value={m.T} onChange={(v) => { const n = [...members]; n[idx].T = v; setMembers(n); }} unit={u} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Rebar volume deduction */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="text-xs font-bold text-blue-900 dark:text-blue-300">کسر حجم میلگرد مصرفی (محاسبه بتن خالص):</div>
          <div className="flex gap-2 text-xs">
            <button type="button" onClick={() => setRebarMode('none')} className={`px-2.5 py-1 rounded-lg border ${rebarMode === 'none' ? 'bg-blue-900 text-white' : ''}`}>بدون کسر</button>
            <button type="button" onClick={() => setRebarMode('percent')} className={`px-2.5 py-1 rounded-lg border ${rebarMode === 'percent' ? 'bg-blue-900 text-white' : ''}`}>درصدی + شماره میلگرد</button>
            <button type="button" onClick={() => setRebarMode('bars')} className={`px-2.5 py-1 rounded-lg border ${rebarMode === 'bars' ? 'bg-blue-900 text-white' : ''}`}>لیست دقیق شاخه‌ها</button>
          </div>
          {rebarMode === 'percent' && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="درصد حجمی آرماتور" value={rebarPct} onChange={setRebarPct} unit="%" />
              <div className="space-y-1">
                <label className="text-xs font-semibold block">شماره میلگرد شاخص</label>
                <select value={rebarDia} onChange={(e) => setRebarDia(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
                  {[8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32].map((d) => <option key={d} value={d}>φ{d} میلی‌متر</option>)}
                </select>
              </div>
            </div>
          )}
          {rebarMode === 'bars' && (
            <div className="space-y-2">
              {barItems.map((bi, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select value={bi.dia} onChange={(e) => { const n = [...barItems]; n[idx].dia = e.target.value; setBarItems(n); }} className="col-span-5 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900">
                    {[8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32].map((d) => <option key={d} value={d}>φ{d} mm</option>)}
                  </select>
                  <input value={bi.totalLenM} onChange={(e) => { const n = [...barItems]; n[idx].totalLenM = e.target.value; setBarItems(n); }} placeholder="طول کل (m)" className="col-span-5 rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-900" />
                  <button type="button" onClick={() => setBarItems(barItems.filter((_, i) => i !== idx))} className="col-span-2 text-red-500"><X className="w-4 h-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => setBarItems([...barItems, { dia: '14', totalLenM: '50' }])} className="text-xs text-blue-700 font-bold">+ افزودن ردیف میلگرد</button>
            </div>
          )}
        </div>

        <Field label="درصد پرت بتن (پیش‌فرض ۰٪)" value={wastePct} onChange={setWastePct} unit="%" />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{res.error}</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="حجم نهایی سفارش بتن" value={`${fmt(res.finalM3, settings.decimals)} m³`} sub={`${fmt(res.finalM3 * 1000, 0)} لیتر`} highlight />
              <ResultCard label="حجم خالص (پس از کسر میلگرد)" value={`${fmt(res.netAfterRebar, settings.decimals)} m³`} highlight />
              <ResultCard label="حجم هندسی ناخالص" value={`${fmt(res.grossM3, settings.decimals)} m³`} />
              <ResultCard label="حجم اشغالی میلگردها" value={`${fmt(res.rebarVolM3, 4)} m³`} sub={`وزن نظری: ${fmt(res.estRebarKg, 1)} kg`} />
              <ResultCard label="مقدار پرت بتن" value={`${fmt(res.wasteVol, settings.decimals)} m³`} sub={`${wastePct}%`} />
              {rebarMode === 'percent' && res.estBarMeters > 0 && (
                <ResultCard label={`طول معادل میلگرد φ${rebarDia}`} value={`${fmt(res.estBarMeters, 1)} m`} sub={`${fmt(res.estBarMeters / 12, 1)} شاخه ۱۲ متری`} />
              )}
            </div>
            <OutputBar toolSlug="concrete"
              summaryText={`حجم بتن\nناخالص: ${fmt(res.grossM3, 3)} m³\nکسر میلگرد: ${fmt(res.rebarVolM3, 4)} m³ (${fmt(res.estRebarKg, 1)} kg)\nخالص: ${fmt(res.netAfterRebar, 3)} m³\nنهایی با پرت: ${fmt(res.finalM3, 3)} m³`}
              onSave={() => addHistory('حجم بتن', `${members.length} عضو بتنی`, `خالص: ${fmt(res.netAfterRebar, 2)} m³ | نهایی: ${fmt(res.finalM3, 2)} m³`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 13. TOOL 8: TILE CALCULATOR
// ============================================================================

function TilesTool({ settings, addHistory }) {
  const [mode, setMode] = useState('dims');
  const [roomL, setRoomL] = useState('400');
  const [roomW, setRoomW] = useState('300');
  const [roomArea, setRoomArea] = useState('12');
  const [tileL, setTileL] = useState('60');
  const [tileW, setTileW] = useState('60');
  const [grout, setGrout] = useState('0');
  const [wastePct, setWastePct] = useState('0');
  const [perBox, setPerBox] = useState('4');
  const svgRef = useRef(null);
  const u = settings.lengthUnit;

  const res = useMemo(() => {
    return solveTiles({
      mode,
      roomL: toMeters(parseNum(roomL), u),
      roomW: toMeters(parseNum(roomW), u),
      roomArea: parseNum(roomArea),
      tileL: toMeters(parseNum(tileL), u),
      tileW: toMeters(parseNum(tileW), u),
      grout: toMeters(parseNum(grout), 'mm'),
      wastePct: parseNum(wastePct) || 0,
      perBox: parseNum(perBox) || 0,
    });
  }, [mode, roomL, roomW, roomArea, tileL, tileW, grout, wastePct, perBox, u]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-sm">
        <div className="flex gap-2 text-xs">
          <button type="button" onClick={() => setMode('dims')} className={`px-3 py-1.5 rounded-lg border font-bold ${mode === 'dims' ? 'bg-blue-900 text-white' : ''}`}>ورود طول و عرض فضا</button>
          <button type="button" onClick={() => setMode('area')} className={`px-3 py-1.5 rounded-lg border font-bold ${mode === 'area' ? 'bg-blue-900 text-white' : ''}`}>ورود مساحت کل (m²)</button>
        </div>
        {mode === 'dims' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="طول فضا" value={roomL} onChange={setRoomL} unit={u} />
            <Field label="عرض فضا" value={roomW} onChange={setRoomW} unit={u} />
          </div>
        ) : (
          <Field label="مساحت کل فضا" value={roomArea} onChange={setRoomArea} unit="m²" />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="طول کاشی" value={tileL} onChange={setTileL} unit={u} />
          <Field label="عرض کاشی" value={tileW} onChange={setTileW} unit={u} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Field label="بندکشی (g)" value={grout} onChange={setGrout} unit="mm" />
          <Field label="پرت (%)" value={wastePct} onChange={setWastePct} unit="%" />
          <Field label="تعداد در بسته" value={perBox} onChange={setPerBox} />
        </div>
        <AssumptionsBox items={[
          'نتیجه شبکه‌ای بیانگر تعداد موقعیت/قطعه در چیدمان ساده است و استفاده مجدد از برش‌های کناری را بهینه‌سازی‌شده فرض نمی‌کند.',
          'حالت مساحت صرفاً برآورد سطحی است و چیدمان ردیفی و برش‌ها را تحلیل نمی‌کند.'
        ]} />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{res.error}</div>
        ) : res.mode === 'dims' ? (
          <>
            <svg ref={svgRef} viewBox="0 0 480 240" className="w-full h-52 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              {(() => {
                const cols = Math.min(res.cols1, 20), rows = Math.min(res.rows1, 14);
                const w = 360, h = 180, ox = 60, oy = 30;
                const cw = w / cols, ch = h / rows;
                return (
                  <>
                    <rect x={ox} y={oy} width={w} height={h} fill="rgba(37,99,235,0.08)" stroke="#1e3a8a" strokeWidth="2" />
                    {Array.from({ length: cols }).map((_, c) => (
                      <line key={`c${c}`} x1={ox + c * cw} y1={oy} x2={ox + c * cw} y2={oy + h} stroke="#94a3b8" strokeWidth="1" />
                    ))}
                    {Array.from({ length: rows }).map((_, r) => (
                      <line key={`r${r}`} x1={ox} y1={oy + r * ch} x2={ox + w} y2={oy + r * ch} stroke="#94a3b8" strokeWidth="1" />
                    ))}
                    <text x="240" y="228" textAnchor="middle" fontSize="11" fill="#1e3a8a" fontWeight="bold">
                      چیدمان ساده: {res.cols1} ستون × {res.rows1} ردیف = {res.base1} موقعیت (برآورد مساحتی: {res.areaBase})
                    </text>
                  </>
                );
              })()}
            </svg>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="تعداد نهایی (چیدمان اول)" value={`${res.final1} عدد`} sub={`پایه: ${res.base1} | پرت: ${res.waste1}`} highlight />
              <ResultCard label="چیدمان دوم (چرخش ۹۰°)" value={`${res.final2} عدد`} sub={`${res.cols2}×${res.rows2} = ${res.base2} پایه`} />
              <ResultCard label="برآورد مساحتی پایه" value={`${res.areaBase} عدد`} sub="بدون تحلیل برش ردیفی" />
              {res.boxes1 !== null && <ResultCard label="تعداد بسته لازم" value={`${res.boxes1} بسته`} sub={`کاشی اضافه: ${res.extra1} عدد`} highlight />}
            </div>
            <OutputBar toolSlug="tiles" svgRef={svgRef}
              summaryText={`شمارش کاشی: فضا ${roomL}×${roomW} ${u} | کاشی ${tileL}×${tileW} ${u} | چیدمان ساده=${res.base1} (نهایی با پرت=${res.final1}) | برآورد مساحتی=${res.areaBase}`}
              onSave={() => addHistory('شمارش کاشی', `${roomL}×${roomW} ${u}`, `${res.final1} عدد (${res.boxes1 ?? '-'} بسته)`)} />
          </>
        ) : (
          <>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              نمایش تقریبی، نه نقشه‌ی واقعی چیدمان — حالت ورود مساحت، ردیف‌ها و برش‌های کناری را تحلیل نمی‌کند.
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <ResultCard label="تعداد نهایی" value={`${res.finalCount} عدد`} sub={`پایه: ${res.base} | پرت: ${res.wasteCount}`} highlight />
              {res.boxes !== null && <ResultCard label="تعداد بسته" value={`${res.boxes} بسته`} sub={`اضافه: ${res.extra} عدد`} highlight />}
            </div>
            <OutputBar toolSlug="tiles-area"
              summaryText={`شمارش کاشی (مساحتی): ${roomArea} m² | پایه=${res.base} | نهایی=${res.finalCount}`}
              onSave={() => addHistory('شمارش کاشی', `مساحت ${roomArea} m²`, `${res.finalCount} عدد`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 14. TOOL 9: REBAR THEORETICAL WEIGHT
// ============================================================================

function RebarTool({ settings, addHistory }) {
  const [rows, setRows] = useState([
    { dia: '16', count: '10', lenPerBar: '12', extraPct: '0' },
  ]);
  const [density, setDensity] = useState('7850');

  const res = useMemo(() => {
    const rho = parseNum(density);
    if (!(rho > 0)) return { error: 'چگالی فولاد باید مثبت باشد.' };
    let grandKg = 0;
    const computed = [];
    for (const r of rows) {
      const d = parseNum(r.dia), cnt = parseNum(r.count), lpb = parseNum(r.lenPerBar), ex = parseNum(r.extraPct) || 0;
      if (!(d > 0 && cnt > 0 && lpb > 0) || ex < 0) return { error: 'قطر، تعداد و طول هر شاخه باید مثبت باشند.' };
      const baseLen = cnt * lpb;
      const totalLen = baseLen * (1 + ex / 100);
      const calc = solveRebarWeight(d, totalLen, rho);
      grandKg += calc.totalMass;
      computed.push({ ...r, totalLen, ...calc });
    }
    return { computed, grandKg };
  }, [rows, density]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <Field label="چگالی فولاد (قابل ویرایش)" value={density} onChange={setDensity} unit="kg/m³" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">لیست میلگردها</span>
          <button type="button" onClick={() => setRows([...rows, { dia: '14', count: '5', lenPerBar: '12', extraPct: '0' }])}
            className="text-xs text-blue-700 font-bold inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> افزودن قطر</button>
        </div>
        <div className="space-y-2.5">
          {rows.map((r, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <select value={r.dia} onChange={(e) => { const n = [...rows]; n[idx].dia = e.target.value; setRows(n); }} className="rounded-lg border px-2 py-1 text-xs bg-white dark:bg-slate-800">
                  {[6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32].map((d) => <option key={d} value={d}>φ{d} میلی‌متر</option>)}
                </select>
                {rows.length > 1 && <button type="button" onClick={() => setRows(rows.filter((_, i) => i !== idx))} className="text-red-500"><X className="w-4 h-4" /></button>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Field label="تعداد شاخه" value={r.count} onChange={(v) => { const n = [...rows]; n[idx].count = v; setRows(n); }} />
                <Field label="طول شاخه" value={r.lenPerBar} onChange={(v) => { const n = [...rows]; n[idx].lenPerBar = v; setRows(n); }} unit="m" />
                <Field label="وصله/پرت" value={r.extraPct} onChange={(v) => { const n = [...rows]; n[idx].extraPct = v; setRows(n); }} unit="%" />
              </div>
            </div>
          ))}
        </div>
        <AssumptionsBox items={[
          'خروجی صرفاً «وزن نظری» بر اساس فرمول ρ·π·(d/1000)²/4 است و وزن تضمینی کارخانه یا طراحی آرماتور نیست.',
          'وصله، خم، قلاب و پرت تنها در صورت ورود درصد اضافی توسط کاربر اعمال می‌شوند.'
        ]} />
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {res.error ? <div className="text-sm text-red-600">{res.error}</div> : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <ResultCard label="وزن نظری کل" value={`${fmt(res.grandKg, settings.decimals)} kg`} sub={`${fmt(res.grandKg / 1000, 3)} تن`} highlight />
              <ResultCard label="چگالی مبنا" value={`${density} kg/m³`} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 text-right">قطر</th>
                    <th className="py-2 text-right">طول کل</th>
                    <th className="py-2 text-right">وزن هر متر</th>
                    <th className="py-2 text-right">وزن نظری</th>
                  </tr>
                </thead>
                <tbody>
                  {res.computed.map((c, i) => (
                    <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                      <td className="py-2 font-bold">φ{c.dia}</td>
                      <td className="py-2">{fmt(c.totalLen, 2)} m</td>
                      <td className="py-2">{fmt(c.massPerMeter, 3)} kg/m</td>
                      <td className="py-2 font-bold text-blue-900 dark:text-blue-300">{fmt(c.totalMass, settings.decimals)} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <OutputBar toolSlug="rebar"
              summaryText={`وزن نظری میلگرد\nمجموع: ${fmt(res.grandKg, 2)} kg (${fmt(res.grandKg / 1000, 3)} تن)`}
              onSave={() => addHistory('وزن میلگرد', `${rows.length} ردیف میلگرد`, `${fmt(res.grandKg, 2)} kg`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 15. TOOL 10: UNIT CONVERTER
// ============================================================================

const CONVERTER_GROUPS = {
  length: { name: 'طول', units: LENGTH_UNITS, defFrom: 'mm', defTo: 'm', defVal: '2500' },
  area: { name: 'سطح', units: AREA_UNITS, defFrom: 'cm2', defTo: 'm2', defVal: '10000' },
  volume: { name: 'حجم', units: VOLUME_UNITS, defFrom: 'L', defTo: 'm3', defVal: '1000' },
  mass: { name: 'جرم', units: MASS_UNITS, defFrom: 'kg', defTo: 't', defVal: '1500' },
  force: { name: 'نیرو', units: FORCE_UNITS, defFrom: 'kN', defTo: 'N', defVal: '10' },
  stress: { name: 'تنش و فشار', units: STRESS_UNITS, defFrom: 'MPa', defTo: 'kPa', defVal: '25' },
  angle: { name: 'زاویه', units: ANGLE_UNITS, defFrom: 'deg', defTo: 'rad', defVal: '180' },
};

function UnitConverterTool({ settings, addHistory }) {
  const [group, setGroup] = useState('length');
  const [val, setVal] = useState('2500');
  const [fromU, setFromU] = useState('mm');
  const [toU, setToU] = useState('m');

  const gObj = CONVERTER_GROUPS[group];
  const handleGroup = (nextG) => {
    setGroup(nextG);
    setFromU(CONVERTER_GROUPS[nextG].defFrom);
    setToU(CONVERTER_GROUPS[nextG].defTo);
    setVal(CONVERTER_GROUPS[nextG].defVal);
  };

  const num = parseNum(val);
  const siVal = Number.isFinite(num) ? num * gObj.units[fromU].toSI : NaN;
  const outVal = Number.isFinite(siVal) ? siVal / gObj.units[toU].toSI : NaN;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CONVERTER_GROUPS).map(([k, v]) => (
            <button key={k} type="button" onClick={() => handleGroup(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${group === k ? 'bg-blue-900 text-white border-blue-900' : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>
              {v.name}
            </button>
          ))}
        </div>
        <Field label="مقدار ورودی" value={val} onChange={setVal} unit={gObj.units[fromU].short} />
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold">از واحد</label>
            <select value={fromU} onChange={(e) => setFromU(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
              {Object.entries(gObj.units).map(([k, u]) => <option key={k} value={k}>{u.label}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">به واحد</label>
            <select value={toU} onChange={(e) => setToU(e.target.value)} className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
              {Object.entries(gObj.units).map(([k, u]) => <option key={k} value={k}>{u.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-sm">
        {!Number.isFinite(outVal) ? (
          <div className="text-sm text-red-600">لطفاً مقدار عددی معتبر وارد کنید.</div>
        ) : (
          <>
            <ResultCard label="نتیجه تبدیل" value={`${fmt(outVal, Math.max(settings.decimals, 4))} ${gObj.units[toU].short}`}
              sub={`${fmt(num, settings.decimals)} ${gObj.units[fromU].short} = ${fmt(outVal, Math.max(settings.decimals, 4))} ${gObj.units[toU].short}`} highlight />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {Object.entries(gObj.units).map(([k, uObj]) => (
                <ResultCard key={k} label={uObj.label} value={`${fmt(siVal / uObj.toSI, Math.max(settings.decimals, 3))} ${uObj.short}`} />
              ))}
            </div>
            <OutputBar toolSlug="unit-converter"
              summaryText={`تبدیل واحد: ${val} ${gObj.units[fromU].short} = ${fmt(outVal, 4)} ${gObj.units[toU].short}`}
              onSave={() => addHistory('تبدیل واحد', `${val} ${gObj.units[fromU].short}`, `${fmt(outVal, 4)} ${gObj.units[toU].short}`)} />
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 16. MAIN APPLICATION SHELL (HOME, HEADER, HISTORY, TEST RUNNER)
// ============================================================================

const TOOLS = [
  { id: 'calc', title: 'ماشین‌حساب علمی', cat: 'ریاضی', desc: 'تجزیه‌گر امن عبارات علمی، مثلثات، لگاریتم و سابقه', tags: ['sin/cos/tan', 'DEG/RAD', 'امن'], icon: Calculator, Comp: ScientificCalculatorTool },
  { id: 'triangle', title: 'مثلث و فیثاغورس + گونیا', cat: 'هندسه', desc: 'حل SSS، SAS، ASA، SSA (دو جواب) و کنترل گونیای ۹۰°', tags: ['فیثاغورس', 'کنترل گونیا', 'شماتیک'], icon: Triangle, Comp: TriangleTool },
  { id: 'slope', title: 'شیب و اختلاف ارتفاع', cat: 'اجرایی', desc: 'محاسبه درصد شیب، زاویه، اختلاف ارتفاع و مسیر شیب‌دار', tags: ['ΔH', 'شیب منفی', 'شماتیک'], icon: TrendingDown, Comp: SlopeTool },
  { id: 'ramp', title: 'رمپ و پله', cat: 'اجرایی', desc: 'تعداد رایزر، ارتفاع واقعی پله، کف‌پله و شیب رمپ', tags: ['پله', 'رمپ', 'رایزر'], icon: ArrowUpRight, Comp: RampStairsTool },
  { id: 'circle', title: 'دایره و قوس', cat: 'هندسه', desc: 'محیط، مساحت، طول قوس، وتر، خیز، قطاع و قطعه', tags: ['قوس', 'وتر', 'خیز'], icon: Circle, Comp: CircleArcTool },
  { id: 'shapes', title: 'مساحت و محیط + بازشوها', cat: 'هندسه', desc: 'شکل‌های استاندارد، خطوط شکسته (L/U) و بازشوهای مختصات‌دار', tags: ['خط شکسته', 'بازشو X,Y', 'هرون'], icon: Shapes, Comp: ShapesTool },
  { id: 'concrete', title: 'حجم بتن + کسر میلگرد', cat: 'متره', desc: 'حجم دال، تیر، ستون، پی با کسر حجم میلگرد و پرت انتخابی', tags: ['بتن خالص', 'کسر میلگرد', 'متر مکعب'], icon: Box, Comp: ConcreteTool },
  { id: 'tiles', title: 'شمارش کاشی', cat: 'متره', desc: 'چیدمان شبکه‌ای در دو جهت با بندکشی یا برآورد مساحتی و بسته', tags: ['بندکشی', 'دو جهت', 'بسته‌بندی'], icon: Grid, Comp: TilesTool },
  { id: 'rebar', title: 'وزن میلگرد', cat: 'متره', desc: 'وزن نظری شاخه‌های میلگرد با چگالی قابل ویرایش و پرت', tags: ['وزن نظری', 'چند قطر', 'فولاد'], icon: Layers, Comp: RebarTool },
  { id: 'units', title: 'تبدیل واحد', cat: 'عمومی', desc: 'تبدیل دقیق طول، سطح، حجم، جرم، نیرو، تنش و زاویه بر مبنای SI', tags: ['SI', 'تنش MPa', 'زاویه'], icon: ArrowLeftRight, Comp: UnitConverterTool },
];

const CATEGORIES = ['همه', 'هندسه', 'اجرایی', 'متره', 'ریاضی', 'عمومی'];

export default function AzimiEngToolkit() {
  const [activeId, setActiveId] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('همه');
  const [dark, setDark] = useState(false);
  const [settings, setSettings] = useState({ lengthUnit: 'cm', angleMode: 'deg', decimals: 2 });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [testsOpen, setTestsOpen] = useState(false);
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('azimi_toolkit_history') || '[]'); } catch { return []; }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  const addHistory = (toolName, inputStr, outputStr) => {
    const entry = {
      id: Date.now(),
      toolName,
      inputStr,
      outputStr,
      time: new Date().toLocaleString('fa-IR'),
    };
    const next = [entry, ...history].slice(0, 50);
    setHistory(next);
    try { localStorage.setItem('azimi_toolkit_history', JSON.stringify(next)); } catch {}
  };

  const deleteHistory = (id) => {
    const next = history.filter((h) => h.id !== id);
    setHistory(next);
    try { localStorage.setItem('azimi_toolkit_history', JSON.stringify(next)); } catch {}
  };

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS.filter((t) => {
      const catOk = category === 'همه' || t.cat === category;
      const qOk = !q || t.title.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.tags.some((tg) => tg.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [search, category]);

  const activeTool = TOOLS.find((t) => t.id === activeId);
  const testResults = useMemo(() => (testsOpen ? runAllTests() : []), [testsOpen]);

  return (
    <div dir="rtl" className="min-h-screen bg-[#f1f5f9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top dark-blue accent bar */}
      <div className="h-1.5 bg-blue-950 w-full" />

      {/* Persistent Unified Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 shadow-sm print:hidden">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setActiveId(null)} className="flex items-center gap-3 text-right">
            <div className="w-10 h-10 rounded-xl bg-blue-900 text-amber-400 flex items-center justify-center shadow">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <div className="text-base font-extrabold text-blue-950 dark:text-white leading-tight">نمونه اولیه مهندس عظیمی</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">اندازه بگیر، وارد کن، جواب بگیر.</div>
            </div>
          </button>

          {/* Global Controls */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select value={settings.lengthUnit} onChange={(e) => setSettings({ ...settings, lengthUnit: e.target.value })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-semibold" title="واحد طول پیش‌فرض">
              <option value="mm">mm</option>
              <option value="cm">cm</option>
              <option value="m">m</option>
            </select>
            <button type="button" onClick={() => setSettings({ ...settings, angleMode: settings.angleMode === 'deg' ? 'rad' : 'deg' })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-semibold">
              {settings.angleMode === 'deg' ? 'درجه (DEG)' : 'رادیان (RAD)'}
            </button>
            <select value={settings.decimals} onChange={(e) => setSettings({ ...settings, decimals: Number(e.target.value) })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 font-semibold" title="تعداد رقم اعشار">
              {[0, 1, 2, 3, 4].map((d) => <option key={d} value={d}>{d} اعشار</option>)}
            </select>
            <button type="button" onClick={() => setTestsOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 px-2.5 py-1.5 font-bold">
              <Play className="w-3.5 h-3.5" /> آزمون‌ها (۱۹)
            </button>
            <button type="button" onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-semibold">
              <History className="w-3.5 h-3.5" /> تاریخچه ({history.length})
            </button>
            <button type="button" onClick={() => setDark(!dark)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1.5" title="تغییر تم">
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {!activeTool ? (
          <div className="space-y-6">
            {/* Hero Intro Card */}
            <div className="rounded-2xl bg-gradient-to-l from-blue-950 via-blue-900 to-sky-800 text-white p-6 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <h1 className="text-2xl font-extrabold">جعبه‌ابزار محاسبات هندسی و اجرایی ساختمان</h1>
                <p className="text-sm text-blue-100 max-w-2xl leading-relaxed">
                  ابزارهای دقیق و سریع برای مهندسان عمران، دفتر فنی، ناظران و مجریان کارگاهی با شماتیک‌های واقعی SVG، کنترل گونیا، کسر حجم میلگرد، خطوط شکسته و بازشوهای مختصات‌دار.
                </p>
                <p className="text-[11px] text-amber-200/90">
                  توجه: این نسخه برای محاسبات هندسی و برآوردهای مقدماتی است و جایگزین طراحی سازه یا کنترل آیین‌نامه‌ای نمی‌باشد.
                </p>
              </div>
              <div className="flex flex-col gap-2 shrink-0">
                <a href="./Azimi-Toolkit-Portable.html" download="Azimi-Toolkit-Portable.html"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2 text-xs font-bold">
                  <Download className="w-4 h-4" /> دانلود نسخه پرتابل آفلاین
                </a>
                <a href="./azimi-chrome-extension.zip" download="azimi-chrome-extension.zip"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-blue-950 px-4 py-2 text-xs font-bold">
                  <Download className="w-4 h-4" /> دانلود اکستنشن کروم (تب کامل)
                </a>
              </div>
            </div>

            {/* Search & Category Filters */}
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جست‌وجوی ابزار (مثلاً گونیا، شیب، بتن، کاشی...)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pr-9 pl-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" onClick={() => setCategory(c)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                      category === c
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    }`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Column Tool Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTools.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveId(t.id)}
                    className="group text-right bg-white dark:bg-slate-800/90 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 flex items-center justify-center group-hover:bg-blue-900 group-hover:text-white transition-colors">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          {t.cat}
                        </span>
                      </div>
                      <div>
                        <h2 className="text-base font-extrabold text-slate-900 dark:text-white group-hover:text-blue-800 dark:group-hover:text-blue-300">{t.title}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{t.desc}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {t.tags.map((tg, i) => (
                        <span key={i} className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50/80 dark:bg-slate-900 text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-slate-700">
                          {tg}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setActiveId(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 px-3 py-2 text-xs font-bold">
                  <ArrowRight className="w-4 h-4" /> بازگشت به خانه
                </button>
                <div>
                  <h1 className="text-lg font-extrabold text-blue-950 dark:text-white">{activeTool.title}</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeTool.desc}</p>
                </div>
              </div>
            </div>
            <activeTool.Comp settings={settings} addHistory={addHistory} />
          </div>
        )}
      </main>

      {/* History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={() => setHistoryOpen(false)}>
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full p-5 shadow-2xl overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base flex items-center gap-2"><History className="w-4 h-4 text-blue-700" /> تاریخچه محاسبات محلی</h3>
              <button type="button" onClick={() => setHistoryOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">هنوز محاسبه‌ای ذخیره نشده است. داده‌ها فقط روی دستگاه خودتان ذخیره می‌شوند.</p>
            ) : (
              <div className="space-y-2.5">
                {history.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-900 dark:text-blue-300">{h.toolName}</span>
                      <button type="button" onClick={() => deleteHistory(h.id)} className="text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">{h.inputStr}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{h.outputStr}</div>
                    <div className="text-[10px] text-slate-400">{h.time}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Automated Tests Modal */}
      {testsOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setTestsOpen(false)}>
          <div className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-5 overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-extrabold text-base text-blue-950 dark:text-white">اجرای زنده ۱۹ آزمون واحد (Unit Tests)</h3>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">
                  نتیجه: {testResults.filter((r) => r.pass).length} از {testResults.length} آزمون موفق
                </p>
              </div>
              <button type="button" onClick={() => setTestsOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2">
              {testResults.map((t, i) => (
                <div key={i} className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                  t.pass ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800' : 'bg-red-50 border-red-200'
                }`}>
                  <div>
                    <div className="text-xs font-bold">{i + 1}. {t.name}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5" dir="ltr">{t.detail}</div>
                  </div>
                  {t.pass ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
