import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progress, readTrail, savedStage, stageAt, stages } from '../dist/campaign.js';
import { createWorld } from '../dist/world.js';

const world = createWorld();
const route = save => progress(save, world);

test('all eight destinations lead to a camp inside the selected stage', () => {
  assert.equal(stages.length, 8);
  stages.forEach(({ from, camp }, i) => {
    const point = world.checkpoints.find(cp => cp.id === camp);
    assert.ok(point, camp);
    assert.equal(stageAt(point.x), i);
    assert.equal(stageAt(from), i);
    assert.equal(savedStage({ checkpoint: camp }), i);
  });
});

test('each mission unlocks only the next destination, after both objectives', () => {
  const s = { version: 4, trail: {}, rescued: [] };
  const goals = [
    [() => s.trail.nara = true, () => s.trail.edge = true],
    [() => s.puzzles = ['sun-seal'], () => s.rescued.push('captive-bridgewright')],
    [() => s.trail.island = true, () => s.trail.gorge = true],
    [() => s.latches = ['bridge-lever'], () => s.rescued.push('captive-keeper')],
    [() => s.crates = [{ id: 'ash-weight', x: 5690, y: 446 }], () => s.plateLatches = ['ash-plate']],
    [() => s.trail.cliff = true, () => s.trail.summit = true],
    [() => s.trail.snared = true, () => s.bossDefeated = true],
    [() => s.rescued.push('captive-boy'), () => s.trail.finished = true]
  ];
  assert.equal(route(null).frontier, 0);
  goals.forEach(([one, two], i) => {
    one();
    assert.equal(route(s).first, i);
    assert.equal(route(s).frontier, i);
    assert.equal(route(s).levels[i].goals.filter(g => g.done).length, 1);
    two();
    assert.equal(route(s).complete, i + 1);
    assert.equal(route(s).frontier, Math.min(i + 1, 7));
  });
  assert.equal(route(s).first, -1);
  assert.equal(route(s).rescued, 3);
});

test('a late v3 save keeps its route after migration and backtracking without inventing rescues', () => {
  const old = { version: 3, checkpoint: 'camp-orgoli', puzzles: ['sun-seal'], rescued: ['captive-keeper'] };
  const migrated = { ...old, version: 4, trail: readTrail(old), checkpoint: 'camp-start' };
  for (const s of [old, migrated]) {
    const map = route(s);
    assert.equal(map.frontier, 6);
    assert.equal(map.first, 1);
    assert.equal(map.rescued, 1);
    assert.equal(map.levels[1].goals.find(g => g.key === 'master').done, false);
    assert.equal(map.levels[6].done, false);
  }
});

test('hearts and bonus currency do not count as map collectibles', () => {
  const all = route({ collected: world.collectibles.map(item => item.id), embers: 40 });
  assert.equal(all.sparks, world.chapterMeta.totalEmbers);
  assert.equal(all.pages, world.chapterMeta.totalPages);
  assert.ok(all.levels.every(l => l.sparks === l.total));
  const some = route({ collected: ['ember-01', 'ember-01', 'heart-01', 'page-03'] });
  assert.equal(some.sparks, 1);
  assert.equal(some.pages, 1);
  assert.equal(some.levels[5].pageFound, true);
});

test('the plate needs a grounded crate with enough contact or a permanent latch', () => {
  const weight = (x, y, latched = false) => route({
    version: 4, crates: [{ id: 'ash-weight', x, y }], plateLatches: latched ? ['ash-plate'] : []
  }).levels[4].goals.map(g => g.done);
  assert.deepEqual(weight(5650, 446), [false, false]);
  assert.deepEqual(weight(5690, 420), [false, false]);
  assert.deepEqual(weight(5690, 446), [true, false]);
  assert.deepEqual(weight(5595, 446, true), [true, true]);
});
