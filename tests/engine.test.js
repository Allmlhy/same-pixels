'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { analyze, example, parse, decimal, certify } = require('../engine');

test('fully occupied and restricted ratings have known, attained endpoints', () => {
  const result = analyze(example('full'));
  assert.equal(result.min.r,-0.8);
  assert.equal(result.max.r,0.8);
  assert.equal(result.max.counts[4][4],21);
  const band = analyze(example('band'));
  assert.equal(band.min.r,0.28);
  assert.equal(band.max.r,0.936);
});

test('fixed point normalizes decimal spellings, exponents and signs', () => {
  for (const s of ['+0.25', '.25000', '25E-2', ' 0.250000000000 ']) assert.equal(parse(s),'250000000');
  assert.equal(decimal(parse('-.000000001')),'-0.000000001');
  assert.equal(decimal(parse('-0')), '0');
  assert.equal(decimal(parse('1.99e12')), '1990000000000');
  for(const s of ['0x10','1.0.1','', '1e-10','NaN','Infinity','999e100','1/2','1_000','4f','1e999999999'])
    assert.throws(()=>parse(s));
});

test('exact moments survive large common offsets and tiny increments', () => {
  const base='999999999999999999.';
  const x=[parse(base+'000000001'),parse(base+'000000002')];
  const p={x,y:x,rows:[2,2],cols:[2,2],mask:[[false,true],[true,false]]};
  const {min,max}=analyze(p);
  assert.equal(min.r,-1);
  assert.equal(max.r,-1);
  assert.equal(max.numerator,'-4');
});

test('invalid margins, unsorted axis, impossible support and constant inputs fail explicitly', () => {
  const p=example('full');
  for (const update of [{rows:[1,24,25,25,50]}, {cols:[1,2,3,4,5]}, {x:p.x.slice().reverse()},
    {mask:[[false]]}, {rows:[1.5,23.5,25,25,50]}, {x:[parse('1')]}])
    assert.throws(()=>analyze({...p,...update}));
  const x=[parse('1'),parse('2'),parse('3')];
  // All rows have enough observations for their own occupied cells. The bottleneck is global.
  assert.throws(()=>analyze({x,y:x,rows:[6,6,3],cols:[5,5,5],
    mask:[[true,true,false],[true,true,false],[false,false,true]]}),/infeasible/i);
});

// Enumerate EVERY assignment of 7 observations to a 2 x 3 grid. Group by exactly
// the information visible to the optimizer. No optimization logic in this oracle.
test('exhaustive comparison on asymmetric, signed, nonuniform tables', () => {
  const groups=new Map(), x=[-5,7], y=[-9,2,4];
  function visit(a,left) {
    if(a.length<5){
      for(let k=0;k<=left;k++)visit([...a,k],left-k);
      return;
    }
    a.push(left);
    const rows=[a[0]+a[1]+a[2],a[3]+a[4]+a[5]];
    const cols=y.map((_,j)=>a[j]+a[j+3]);
    if([...rows,...cols].includes(0))return;
    const mask=[a.slice(0,3).map(Boolean),a.slice(3).map(Boolean)];
    const key=JSON.stringify([rows,cols,mask]);
    const score=a.reduce((s,n,i)=>s+n*x[Math.floor(i/3)]*y[i%3],0);
    if(!groups.has(key))groups.set(key,{rows,cols,mask,scores:[]});
    groups.get(key).scores.push(score);
  }
  visit([],7);
  assert.ok(groups.size>100);
  for (const {rows,cols,mask,scores} of groups.values()){
    const out=analyze({x:x.map(String),y:y.map(String),rows,cols,mask});
    for(const [witness,expected] of [[out.min,Math.min(...scores)],[out.max,Math.max(...scores)]]){
      assert.equal(Number(witness.cost),expected);
      assert.equal(witness.counts.flat().reduce((s,n)=>s+n),7);
    }
  }
});

test('certificate checks cover dual labels, counts and exact signed moments',()=>{
  for (const change of [w=>w.u[0]='99999999999999999999999', w=>w.counts[0][0]++, w=>w.numerator='42']){
    const a=analyze(example('full'));
    assert.equal(certify(a),true);
    change(a.min);
    assert.throws(()=>certify(a));
  }
});

test('all 512 patterns on a 3 by 3 grid agree with a multiset permutation oracle',()=>{
  // Enumerate pairings of actual observations. No graph or flow operations here.
  const rows=[4,3,2], cols=[2,4,3], x=[-3,0,7], y=[-5,2,11];
  const left=rows.flatMap((n,i)=>Array(n).fill(i));
  const remaining=cols.slice(), solutions=new Map();
  function pair(index,bits,cost){
    if(index===left.length){
      const [low,high]=solutions.get(bits)??[Infinity,-Infinity];
      solutions.set(bits,[Math.min(cost,low),Math.max(cost,high)]);
      return;
    }
    const i=left[index];
    for(let j=0;j<3;j++){
      if(!remaining[j])continue;
      remaining[j]--;
      pair(index+1,bits|(1<<(3*i+j)),cost+x[i]*y[j]);
      remaining[j]++;
    }
  }
  pair(0,0,0);
  assert.ok(solutions.size>0 && solutions.size<512);
  for(let bits=0;bits<512;bits++){
    const mask=x.map((_,i)=>y.map((_,j)=>Boolean(bits & (1<<(3*i+j)))));
    const p={x:x.map(String),y:y.map(String),rows,cols,mask};
    if(!solutions.has(bits)){
      assert.throws(()=>analyze(p),/infeasible/,'pattern '+bits);
      continue;
    }
    const {min,max}=analyze(p);
    assert.deepEqual([Number(min.cost),Number(max.cost)],solutions.get(bits),'pattern '+bits);
  }
});
