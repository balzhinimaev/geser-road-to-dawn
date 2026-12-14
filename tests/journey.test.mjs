import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../dist/game.js';
import { Atlas } from '../dist/atlas.js';
import { progress } from '../dist/campaign.js';

const step = 1 / 120;

// Keep the production simulation and persistence. Skip only browser wiring.
// Each visit starts with the player's feet at a known event or checkpoint.
function start(save = null) {
  const g = Object.create(Game.prototype);
  const pressed = new Set();
  Object.assign(g, {
    renderer: {}, sound: { init() {}, play() {} }, camera: {}, time: 0, hudTimer: 0,
    input: { pressed, down: () => false, take: key => pressed.delete(key), clear: () => pressed.clear() },
    saved: JSON.parse(JSON.stringify(save))
  });
  g.start(!!save);
  return g;
}

function visit(g, target, interact = false) {
  assert.equal(g.mode, 'playing');
  const at = typeof target === 'string'
    ? [...g.checkpoints, ...g.npcs, ...g.switches, ...g.bossPosts].find(q => q.id === target)
    : target;
  assert.ok(at, String(target));
  Object.assign(g.player, { x: at.x - 12, y: at.y - 43, vx: 0, vy: 0, onGround: true });
  if (interact) g.input.pressed.add('interact');
  g.update(step);
  if (interact) assert.equal(g.interaction?.id, target);
}

function talk(g, who) {
  visit(g, who, true);
  assert.equal(g.mode, 'dialogue');
  for (const _ of g.dialogueLines) g.nextDialogue();
  assert.equal(g.mode, 'playing');
}

const open = (g, id) => g.gates.find(q => q.id === id).open;
function check(g, i) {
  assert.equal(g.mission.frontier, i);
  assert.equal(progress(g.saved, g.world).frontier, i);
  assert.equal(g.saved.trail.known, i);
}

function travel(g, index) {
  g.setMode('map');
  const atlas = Object.assign(Object.create(Atlas.prototype), {
    game: g, state: progress(g.saved, g.world), index, live: false
  });
  atlas.enter();
}

function camp() {
  const g = start();
  check(g, 0);
  assert.equal(open(g, 'trail-camp'), false);
  travel(g, 1);
  assert.equal(g.mode, 'map');
  g.setMode('playing');
  talk(g, 'nara');
  assert.equal(open(g, 'trail-camp'), true);
  check(g, 0);
  Object.assign(g.player, { x: 930, y: 310, onGround: false });
  g.update(step);
  assert.equal(g.trail.edge, false);
  visit(g, 'camp-training');
  check(g, 1);
  return g;
}

function solve(g) {
  for (const id of ['rune-tree','rune-tree','rune-flame','rune-flame','rune-sun']) visit(g, id, true);
  assert.equal(g.puzzles[0].solved, true);
}

test('the seal cannot replace a rescue, including across reload', () => {
  let g = camp();
  solve(g);
  g = start(g.saved);
  check(g, 1);
  assert.equal(open(g, 'gate-seal'), false);
  talk(g, 'captive-bridgewright');
  assert.equal(open(g, 'gate-seal'), true);
  check(g, 2);
});

test('eight stages, rescue first, latches, map travel and completion', () => {
  let g = camp();
  talk(g, 'captive-bridgewright');
  assert.equal(open(g, 'gate-seal'), false);
  check(g, 1);
  solve(g);
  assert.equal(open(g, 'gate-seal'), true);
  check(g, 2);
  travel(g, 2);
  assert.equal(g.checkpoint.id, 'camp-ravine-entry');
  visit(g, 'camp-ravine');
  g = start(g.saved);
  assert.equal(g.trail.island, false);
  visit(g, 'beacon-island', true);
  check(g, 2);
  visit(g, 'camp-bridge');
  check(g, 3);

  visit(g, 'bridge-lever', true);
  g.hitBell(g.switches.find(q => q.id === 'bridge-bell'));
  assert.equal(g.switches.find(q => q.id === 'bridge-lever').mode, 1);
  visit(g, 'bridge-lock', true);
  assert.equal(open(g, 'trail-bridge'), false);
  assert.equal(open(g, 'gate-travelers'), false);
  talk(g, 'captive-keeper');
  check(g, 4);
  assert.equal(open(g, 'trail-bridge'), true);
  assert.equal(open(g, 'gate-travelers'), true);

  visit(g, 'camp-vents');
  g.moveCrate(g.crates[0], 95);
  g.update(step);
  assert.equal(g.plates[0].weight, 'crate');
  assert.equal(open(g, 'gate-ash'), true);
  assert.equal(open(g, 'trail-grate'), false);
  visit(g, 'ash-latch', true);
  check(g, 5);
  g.moveCrate(g.crates[0], -95);
  g.saveProgress();
  g = start(g.saved);
  assert.equal(g.plates[0].pressed, false);
  for (const id of ['trail-bridge','gate-ash','trail-grate']) assert.equal(open(g, id), true, id);
  travel(g, 0);
  assert.equal(g.checkpoint.id, 'camp-start');
  check(g, 5);
  travel(g, 5);
  assert.equal(g.checkpoint.id, 'camp-roots');

  visit(g, 'camp-last-climb');
  g = start(g.saved);
  assert.equal(g.trail.cliff, false);
  visit(g, 'beacon-cliff', true);
  visit(g, 'camp-orgoli');
  check(g, 6);
  for (const id of ['post-left', 'post-right', 'post-left', 'post-right']) {
    visit(g, id, true);
    for (let frame = 0; frame < 600 && g.boss.phase !== 'stunned'; frame++) g.update(step);
    assert.equal(g.boss.phase, 'stunned', id);
    assert.equal(g.saved.trail.snared, true);
    check(g, 6);
    for (let hit = 0; hit < 3 && !g.boss.defeated; hit++) {
      g.hitBoss(2);
      g.updateBoss(.23);
    }
  }
  assert.equal(g.boss.defeated, true);
  check(g, 7);
  travel(g, 7);
  assert.equal(g.checkpoint.id, 'camp-pass');
  visit(g, g.world.exit);
  assert.equal(g.mode, 'playing');
  talk(g, 'captive-boy');
  visit(g, g.world.exit);
  assert.equal(g.mode, 'won');
  const restored = start(g.saved);
  assert.equal(restored.mission.complete, 8);
  assert.equal(restored.trail.finished, true);
  assert.equal(restored.rescued, 3);
});
