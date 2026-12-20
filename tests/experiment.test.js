'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../data');
const P = require('../engine');
const Plot = require('../plot');
const Experiment = require('../experiment');

test('the downloadable example reproduces all twenty initial score pairs in order', () => {
  const path = require('node:path').join(__dirname,'../examples/20-clips.csv');
  const rows = D.readCSV(require('node:fs').readFileSync(path,'utf8'));
  const initial = Experiment.frame(18);
  assert.deepEqual(rows.slice(1),initial.clips.map(({x,y})=>[x,y].map(v=>v?'5':'1')));
  assert.deepEqual(D.fromRows(rows,0,1,true), {problem:initial.problem,counts:initial.counts});
});

test('all nine slider settings preserve the actual image, scores and exact bounds', () => {
  let opaque;
  for (let matches = 2; matches <= 18; matches += 2) {
    const {problem, counts, clips, r, difference} = Experiment.frame(matches);
    assert.deepEqual(problem.x, ['1','5'].map(P.parse));
    assert.deepEqual(problem.y, problem.x);
    assert.deepEqual(problem.rows, [10,10]);
    assert.deepEqual(problem.cols, [10,10]);
    assert.deepEqual(problem.mask, [[true,true],[true,true]]);
    assert.equal(clips.length, 20);
    assert.equal(clips.filter(c => c.x === c.y).length, matches);
    const n = matches / 2;
    assert.deepEqual(counts, [[n,10-n],[10-n,n]]);
    assert.equal(r, (matches - 10) / 10);
    const result = P.analyze(problem);
    assert.deepEqual([result.min.r, result.max.r], [-0.8, 0.8]);
    const layer = Plot.raster(problem,counts);
    opaque ??= layer;
    assert.ok(opaque.some(Boolean));
    assert.deepEqual(layer, opaque);
    assert.equal(difference, 0);
    const exported = D.toCSV(problem,counts);
    assert.deepEqual(D.fromRows(D.readCSV(exported),0,1,true), {problem,counts});
  }
});

test('each visible dot in the expanded view represents one actual clip', () => {
  const initial = Experiment.frame(18);
  for (let n = 2; n <= 18; n += 2) {
    const frame = Experiment.frame(n);
    const locations = new Set();
    frame.clips.forEach(({x,y,dx,dy}, id) => {
      assert.equal(x,initial.clips[id].x);
      assert.ok(Number.isFinite(dx) && Number.isFinite(dy));
      locations.add([x,y,dx,dy].join(','));
    });
    assert.equal(locations.size,20);
    const rows = frame.clips.map(({x,y}) => [x,y].map(i => i ? '5' : '1'));
    assert.deepEqual(D.fromRows(rows,0,1,false).counts,frame.counts);
  }
  assert.deepEqual(initial.counts, P.analyze(initial.problem).max.counts);
  assert.deepEqual(Experiment.frame(2).counts, P.analyze(initial.problem).min.counts);
});

test('settings that remove a location or break the margins are rejected', () => {
  for (const n of [0, 1, 3, 19, 20, -2, '8', 4.5, NaN, Infinity])
    assert.throws(() => Experiment.frame(n), /matches/);
});
