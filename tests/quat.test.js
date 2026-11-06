// The seven self-test checks from Lab 3's quat.js, as node tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../src/math/quat.js';
import { closeArr, close } from './helpers.js';

const Y = [0, 1, 0], Z = [0, 0, 1];
const q90y = () => Q.fromAxisAngle(Y, Math.PI / 2);

test('fromAxisAngle(y, 90°) uses the HALF angle', () => {
  closeArr(q90y(), [0, Math.SQRT1_2, 0, Math.SQRT1_2]);
});

test('90° about +y sends (1,0,0) to (0,0,−1)', () => {
  closeArr(Q.rotateVector(q90y(), [1, 0, 0]), [0, 0, -1]);
});

test('multiplying two 90° turns gives 180°', () => {
  closeArr(Q.rotateVector(Q.multiply(q90y(), q90y()), [1, 0, 0]), [-1, 0, 0]);
});

test('quaternion multiplication does NOT commute', () => {
  const a = Q.fromAxisAngle(Y, 1.1), b = Q.fromAxisAngle(Z, 0.8);
  const ab = Q.multiply(a, b), ba = Q.multiply(b, a);
  assert.ok(ab.some((v, i) => Math.abs(v - ba[i]) > 1e-3));
});

test('toMat4 agrees with rotateVector (column-major!)', () => {
  closeArr(Q.toMat4(q90y()), [0,0,-1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1]);
});

test('slerp halfway to 90° is exactly 45°', () => {
  closeArr(Q.slerp(Q.identity(), [0, 0.70710678, 0, 0.70710678], 0.5), [0, 0.38268343, 0, 0.92387953]);
});

test('slerp to −q takes the SHORT way (the dot<0 flip)', () => {
  const s = Q.slerp(Q.identity(), Q.negate([0, 0.09983342, 0, 0.99500417]), 1.0);
  close(Q.axisAngleOf(s).angle, 0.2, 1e-4);
});
