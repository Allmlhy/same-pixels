'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../engine'), D=require('../data'), Plot=require('../plot');

test('one extra visible pair changes the verdict without changing the margins',()=>{
  const p=P.example('band');
  assert.equal(P.verdict(P.analyze(p)),'positive');
  p.mask[0][4]=true;
  const a=P.analyze(p);
  assert.equal(P.verdict(a),'flips');
  assert.deepEqual([a.min.r,a.max.r],[-.416,.896]);
  assert.ok(a.min.counts[0][4]>0);
  assert.ok(a.max.counts[0][4]>0);
});

test('deterministic stress against attained interior points, transposition and reflection',()=>{
  let seed=62777;
  const next=k=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%k);
  for(let trial=0;trial<200;trial++){
    const nx=2+next(8),ny=2+next(8);
    const sample=Array.from({length:45},(_,i)=>[
      String((i<nx?i:next(nx))**2-23),String((i<ny?i:next(ny))**3-11)
    ]);
    const {problem:p,counts}=D.fromRows(sample,0,1,false);
    const a=P.analyze(p), s=P.stats(p,counts);
    assert.ok(BigInt(a.min.numerator)<=BigInt(s.numerator));
    assert.ok(BigInt(s.numerator)<=BigInt(a.max.numerator));
    const b=P.analyze(D.fromRows(sample.map(([x,y])=>[y,String(-x)]),0,1,false).problem);
    assert.ok(BigInt(a.min.numerator)===-BigInt(b.max.numerator));
    assert.ok(BigInt(a.max.numerator)===-BigInt(b.min.numerator));
    assert.equal(a.max.radicand,b.min.radicand);
    assert.equal(P.dualGap(p,a.min,1),0n);
    assert.equal(P.dualGap(p,a.max,-1),0n);
  }
});
test('a large input at both limits survives analysis, proof and witness export',()=>{
  const rows=Array.from({length:P.MAX_N},(_,i)=>[String(i%40),String(Math.floor(i/40)%40)]);
  const {problem:p}=D.fromRows(rows,0,1,false);
  const a=P.analyze(p);
  assert.equal(P.certify(a),true);
  const data=D.artifacts(a);
  assert.equal(P.certify(JSON.parse(data['proof.json'])),true);
  const {counts}=D.fromRows(D.readCSV(data['minimum.csv']),0,1,true);
  assert.deepEqual(counts,a.min.counts);
  assert.equal(Plot.difference(Plot.raster(p,counts),Plot.raster(p,a.max.counts)),0);
  assert.throws(()=>D.fromRows([...rows,['1','1']],0,1,false),/rows/);
});
test('zero endpoint, negative-only, fixed-zero and perfect correlation are distinguished',()=>{
  const classify=counts=>{
    const rs=counts.map(row=>row.reduce((a,b)=>a+b));
    const cs=counts[0].map((_,j)=>counts.reduce((s,row)=>s+row[j],0));
    const p={x:rs.map((_,i)=>String(i)),y:cs.map((_,j)=>String(j)),rows:rs,cols:cs,
      mask:counts.map(row=>row.map(Boolean))};
    return P.verdict(P.analyze(p));
  };
  assert.equal(classify([[1,1],[1,1]]),'fixed');
  assert.equal(classify([[2,2],[2,2]]),'flips');
  assert.equal(classify([[1,2],[2,4]]),'touches');
  const p=P.example('band');
  p.mask.reverse();
  assert.equal(P.verdict(P.analyze(p)),'negative');
  assert.equal(P.analyze(P.example('line')).max.r,1);
});
