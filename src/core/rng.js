// ============================================================
//  core/rng.js — Deterministic RNG service for the gameplay core
//
//  Rule: src/game/** and src/core/** must never call Math.random()
//  directly. Every "roll a chance / pick a random target / shuffle"
//  decision goes through this module instead.
//
//  Why this file is the one exception to "no Math.random() in core":
//  a PRNG has to be seeded from *something* non-deterministic the
//  very first time, unless the app explicitly calls setSeed(). That
//  one-time entropy pull is quarantined here, behind a documented
//  boundary, instead of being scattered across combat/skill files as
//  ad-hoc Math.random() calls that can't be seeded, replayed, or
//  unit-tested.
//
//  main.js (or a test harness) can call setSeed(n) at boot to get a
//  fully reproducible match — same seed → identical crits, dodges,
//  random targets, shuffled decks, every time.
// ============================================================

// Mulberry32 — small, fast, seedable PRNG. Good enough for gameplay
// (not cryptographic use).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function freshEntropySeed() {
  // Only place in the gameplay core allowed to touch Date.now()/Math.random():
  // used exactly once, only when nobody has called setSeed() yet.
  return ((Date.now() ^ (Math.random() * 0xFFFFFFFF)) >>> 0);
}

let _seed = freshEntropySeed();
let _next = mulberry32(_seed);

/** Re-seed the RNG. Call at match start for reproducible games/replays/tests. */
export function setSeed(seed) {
  _seed = seed >>> 0;
  _next = mulberry32(_seed);
}

/** Seed actually in use (useful for logging a replay key). */
export function getSeed() {
  return _seed;
}

/** Float in [0, 1), like Math.random(). */
export function random() {
  return _next();
}

/** Integer in [0, maxExclusive). */
export function randomInt(maxExclusive) {
  return Math.floor(_next() * maxExclusive);
}

/** true with the given percent chance (0-100). */
export function chance(percent) {
  return _next() * 100 < percent;
}

/** Pick one random element from a non-empty array. Returns undefined for empty input. */
export function pick(arr) {
  if (!arr || !arr.length) return undefined;
  return arr[randomInt(arr.length)];
}

/** Fisher-Yates shuffle. Returns a new array; does not mutate the input. */
export function shuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const rng = { setSeed, getSeed, random, randomInt, chance, pick, shuffle };
