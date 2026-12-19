'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const P=require('../engine'),D=require('../data');

test('headless export creates the exact browser files and equal binary dot layers',t=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'same-pixels-audit-'));
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const folder=path.join(tmp,'audit');
  const cli=(...args)=>spawnSync(process.execPath,[path.join(__dirname,'..','audit.js'),...args],{encoding:'utf8'});
  const read=name=>fs.readFileSync(path.join(folder,name));
  const run=cli('--corner',folder);
  assert.equal(run.status,0,run.stderr);
  assert.match(run.stdout,/min=-0.416 max=0.896/);
  assert.deepEqual(read('minimum.pgm'),read('maximum.pgm'));
  const p=P.example('band');
  p.mask[0][4]=true;
  const expected=D.artifacts(P.analyze(p));
  for(const name of Object.keys(expected))assert.equal(read(name).toString(),expected[name]);
  assert.equal(cli('--band',folder).status,1); // never clobber existing files
  const csv=path.join(__dirname,'..','examples','ratings.csv');
  const second=cli(csv,path.join(tmp,'other'),'--header','2','1');
  assert.equal(second.status,0,second.stderr);
  assert.match(second.stdout,/input=0.4/);
  assert.equal(cli(csv,path.join(tmp,'bad')).status,1);
});
