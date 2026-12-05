import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGarmentTransform,
  computeNeighborParting,
  computePendulumAngle,
  computeRailCurveY,
  computeRailProgress,
} from './railPhysics.ts';

test('computeNeighborParting parts adjacent garments symmetrically away from hovered piece', () => {
  assert.equal(computeNeighborParting(4, 4, 40), 0);
  assert.equal(computeNeighborParting(3, 4, 40), -40);
  assert.equal(computeNeighborParting(5, 4, 40), 40);
  assert.equal(computeNeighborParting(2, 4, 40), -19);
  assert.equal(computeNeighborParting(6, 4, 40), 19);
  assert.equal(computeNeighborParting(9, 4, 40), 0);
  assert.equal(computeNeighborParting(3, null, 40), 0);
});

test('computeRailCurveY creates symmetric parabolic arc centered at zero', () => {
  assert.equal(computeRailCurveY(0, 18), 0);
  assert.equal(computeRailCurveY(1, 18), 18);
  assert.equal(computeRailCurveY(-1, 18), 18);
  assert.ok(computeRailCurveY(0.5, 18) < computeRailCurveY(1, 18));
});

test('computePendulumAngle responds to rail velocity and respects reduced motion', () => {
  const zeroMotion = computePendulumAngle({
    railVelocity: 25,
    timeSec: 3.2,
    index: 2,
    isHovered: false,
    reducedMotion: true,
  });
  assert.equal(zeroMotion, 0);

  const movingRight = computePendulumAngle({
    railVelocity: 30,
    timeSec: 0,
    index: 0,
    isHovered: false,
    reducedMotion: false,
  });
  const movingLeft = computePendulumAngle({
    railVelocity: -30,
    timeSec: 0,
    index: 0,
    isHovered: false,
    reducedMotion: false,
  });
  assert.ok(movingRight > 5);
  assert.ok(movingLeft < -5);
  assert.ok(Math.abs(movingRight) <= 12);
});

test('computeGarmentTransform lifts and turns hovered garment toward viewer', () => {
  const hovered = computeGarmentTransform({
    index: 3,
    itemCenterX: 980,
    viewportCenterX: 720,
    viewportWidth: 1440,
    hoveredIndex: 3,
    railVelocity: 0,
    timeSec: 1,
    reducedMotion: false,
    isCompact: false,
  });
  assert.equal(hovered.rotateY, 0);
  assert.equal(hovered.liftY, -7);
  assert.equal(hovered.scale, 1.055);
  assert.equal(hovered.zIndex, 40);

  const neighbor = computeGarmentTransform({
    index: 4,
    itemCenterX: 1260,
    viewportCenterX: 720,
    viewportWidth: 1440,
    hoveredIndex: 3,
    railVelocity: 0,
    timeSec: 1,
    reducedMotion: false,
    isCompact: false,
  });
  assert.equal(neighbor.partingX, 40);
  assert.ok(neighbor.rotateY < 0);
});

test('computeRailProgress clamps boundaries and maps active garment index cleanly', () => {
  assert.deepEqual(computeRailProgress(0, 3000, 16), {
    progress: 0,
    activeIndex: 0,
  });
  assert.deepEqual(computeRailProgress(1500, 3000, 16), {
    progress: 0.5,
    activeIndex: 8,
  });
  assert.deepEqual(computeRailProgress(4200, 3000, 16), {
    progress: 1,
    activeIndex: 15,
  });
  assert.deepEqual(computeRailProgress(-50, 3000, 16), {
    progress: 0,
    activeIndex: 0,
  });
});
