'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {analyze,example,parse}=require('../engine');
const {raster,difference,positions}=require('../plot');

test('real dot layers match across extrema but detect a missing dot',()=>{
  for(const kind of ['full','band','line']){
    const {problem:p,min,max}=analyze(example(kind));
    const a=raster(p,max.counts), b=raster(p,min.counts);
    assert.ok(a.some(Boolean));
    assert.equal(difference(a,b),0);
    min.counts[0][0]=0;
    assert.ok(difference(a,raster(p,min.counts))>0);
  }
});

test('linear placement retains differences for tightly spaced large decimals',()=>{
  const x=['.000000001','.000000002','.000000004'].map(s=>parse('999999999999999999'+s));
  const [a,b,c]=positions(x);
  assert.ok(a<b && b<c);
  assert.ok(Math.abs((b-a)/(c-a)-1/3)<1e-12);
});

test('two coordinates at one screen pixel remain distinct mathematical constraints',()=>{
  const p={x:['0','0.000000001','10'].map(parse),y:['0','1'].map(parse),
    rows:[1,1,1],cols:[1,2]};
  const a=[[true,false],[false,true],[false,true]];
  const b=[a[1],a[0],a[2]];
  const first=analyze({...p,mask:a}).min, second=analyze({...p,mask:b}).min;
  assert.equal(difference(raster(p,first.counts),raster(p,second.counts)),0);
  assert.notEqual(first.numerator,second.numerator);
  assert.notDeepEqual(first.counts,second.counts);
});
