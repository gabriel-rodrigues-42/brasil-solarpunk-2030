import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  DEFAULT_MOTOR_TUNING,
  applyKnockback,
  clampBodyToBounds,
  segmentHitsCollider,
  stepMotor,
} from '../src/game/shared/physics/CharacterMotor';
import { ActionBuffer, applyStickCurve } from '../src/game/shared/input/InputIntent';

test('CharacterMotor: reaches 90% speed in <= 120 ms and brakes to 10% in <= 130 ms', () => {
  const body = { x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
  const maxSpeed = 230;
  const dt = 1 / 60;

  let accelMs = 0;
  for (let i = 1; i <= 60; i++) {
    stepMotor(body, 1, 0, maxSpeed, dt, [], DEFAULT_MOTOR_TUNING);
    if (body.vx >= maxSpeed * 0.9) {
      accelMs = i * dt * 1000;
      break;
    }
  }
  assert.ok(accelMs > 0 && accelMs <= 120, `Expected t90 <= 120ms, got ${accelMs.toFixed(1)}ms`);

  // Now release input and measure stop to <= 10%
  let brakeMs = 0;
  for (let i = 1; i <= 60; i++) {
    stepMotor(body, 0, 0, maxSpeed, dt, [], DEFAULT_MOTOR_TUNING);
    if (Math.hypot(body.vx, body.vy) <= maxSpeed * 0.1) {
      brakeMs = i * dt * 1000;
      break;
    }
  }
  assert.ok(brakeMs > 0 && brakeMs <= 130, `Expected brake <= 130ms, got ${brakeMs.toFixed(1)}ms`);
});

test('CharacterMotor: head-on 0px offset into circular obstacle slides cleanly without pinning', () => {
  const obs = { x: 0, y: -120, r: 44, blocksShots: true };
  const body = { x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
  const dt = 1 / 60;

  let contactFrames = 0;
  let cleared = false;
  for (let i = 0; i < 120; i++) {
    const contacts = stepMotor(body, 0, -1, 230, dt, [obs], DEFAULT_MOTOR_TUNING);
    if (contacts.length > 0 && Math.abs(body.vy) < 40) contactFrames++;
    if (body.y < obs.y - obs.r) {
      cleared = true;
      break;
    }
  }
  const pinnedMs = contactFrames * dt * 1000;
  assert.ok(cleared, `Hero failed to slide past head-on obstacle (ended at y=${body.y.toFixed(1)})`);
  assert.ok(pinnedMs <= 150, `Expected head-on stall <= 150ms, got ${pinnedMs.toFixed(1)}ms`);
});

test('CharacterMotor: knockback caps at 420 px/s and decays smoothly', () => {
  const body = { x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
  applyKnockback(body, 600, 0);
  assert.ok(Math.abs(body.kx - 420) < 0.01, `Expected cap 420, got ${body.kx}`);
  for (let i = 0; i < 12; i++) {
    stepMotor(body, 0, 0, 230, 1 / 60, [], DEFAULT_MOTOR_TUNING);
  }
  assert.ok(body.x > 35, `Knockback should displace hero, got x=${body.x}`);
  assert.ok(body.kx < 90, `Knockback should decay rapidly over 200ms, got ${body.kx}`);
});

test('CharacterMotor: clampBodyToBounds zeros blocked velocity axis', () => {
  const body = { x: 90, y: 50, vx: -200, vy: -150, kx: -100, ky: 0, r: 20 };
  const hit = clampBodyToBounds(body, 108, 1372, 164, 956);
  assert.equal(hit.hitX, true);
  assert.equal(hit.hitY, true);
  assert.equal(body.x, 108);
  assert.equal(body.y, 164);
  assert.equal(body.vx, 0);
  assert.equal(body.vy, 0);
  assert.equal(body.kx, 0);
});

test('CharacterMotor: segmentHitsCollider blocks shots behind solid cover and ignores non-blocking props', () => {
  const solid = { x: 100, y: 0, r: 40, blocksShots: true };
  const bush = { x: 100, y: 0, r: 40, blocksShots: false };

  const blocked = segmentHitsCollider(0, 0, 220, 0, [solid], 5, true);
  assert.ok(blocked !== null, 'Shot through solid cover should be blocked');
  assert.ok(blocked.hitX < 100, 'Hit point should be on near edge of cover');

  const clear = segmentHitsCollider(0, 0, 220, 0, [bush], 5, true);
  assert.equal(clear, null, 'Non-blocking collider should not stop shots');
});

test('ActionBuffer: fires 6/6 early presses within 130 ms and expires presses > 130 ms', () => {
  const buf = new ActionBuffer();
  let fires = 0;
  for (let i = 0; i < 6; i++) {
    const base = i * 1000;
    buf.press('dash', base);
    // Cooldown still active at +60 ms
    assert.equal(
      buf.consume('dash', base + 60, () => false),
      false,
    );
    // Cooldown finishes at +120 ms (within 130 ms window)
    const fired = buf.consume('dash', base + 120, () => {
      fires++;
      return true;
    });
    assert.equal(fired, true);
  }
  assert.equal(fires, 6);

  // Press older than buffer window must expire
  buf.press('skill1', 10000);
  assert.equal(
    buf.consume('skill1', 10165, () => true),
    false,
  );

  // Clear on pause wipes pending actions
  buf.press('dash', 20000);
  buf.clear();
  assert.equal(
    buf.consume('dash', 20010, () => true),
    false,
  );
});

test('applyStickCurve: applies 8% deadzone and smooth t^0.85 response', () => {
  const inside = applyStickCurve(3, 0, 56);
  assert.equal(inside.mag, 0);
  const full = applyStickCurve(56, 0, 56);
  assert.ok(Math.abs(full.x - 1) < 1e-6);
  assert.ok(Math.abs(full.mag - 1) < 1e-6);
  const half = applyStickCurve(28, 0, 56);
  assert.ok(half.mag > 0.4 && half.mag < 0.7, `Unexpected half-tilt mag ${half.mag}`);
});
