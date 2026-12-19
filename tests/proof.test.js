'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {join} = require('node:path');
const {tmpdir} = require('node:os');
const {mkdtempSync, rmSync, writeFileSync} = require('node:fs');
const {analyze, example} = require('../engine');
const {toCSV} = require('../data');
const python=['python3','python'].find(command=>spawnSync(command,['--version']).status===0);
const opts={skip:python ? false : 'Python 3 required for independent verification'};
function check(proof,args=[]) {
  return spawnSync(python,[join(__dirname,'..','verify.py'),'-',...args],
    {input:JSON.stringify(proof),encoding:'utf8'});
}
test('the independent verifier accepts both examples and a sparse mask',opts,()=>{
  for(const name of ['full','band','line']) {
    const r=check(analyze(example(name)));
    assert.equal(r.status,0,r.stderr);
    assert.match(r.stdout,/PASS/);
  }
});
test('reject malformed or suboptimal proofs with an actionable error',opts,()=>{
  for (const change of [w=>w.min.u[0]='999999999999999999999', w=>w.min.counts[0][4]=true,
    w=>w.max.numerator='0',w=>w.max.r=0,w=>w.min.v.length=3,w=>w.min=w.max,
    w=>w.problem.rows[0]++,w=>w.problem.mask[0][1]=false,w=>w.scale=0,w=>w.min.cost='0']){
    const proof=analyze(example());
    change(proof);
    const r=check(proof);
    assert.equal(r.status,1);
    assert.match(r.stderr,/FAIL/);
    assert.doesNotMatch(r.stderr,/Traceback/);
  }
});
test('an individually downloaded CSV must match the claimed endpoint',opts,()=>{
  const proof=analyze(example('band'));
  const dir=mkdtempSync(join(tmpdir(),'pixel-proof-'));
  const path=join(dir,'a.csv');
  try {
    writeFileSync(path,toCSV(proof.problem,proof.max.counts));
    const r=check(proof,['--max-csv',path]);
    assert.equal(r.status,0,r.stderr);
    assert.equal(check(proof,['--min-csv',path]).status,1);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
