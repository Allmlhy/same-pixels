'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {analyze,example,stats,parse} = require('../engine');
const {readCSV,fromRows,toCSV,guessHeader,decode} = require('../data');

test('UTF-8, escaped quotes, embedded delimiters, newlines and CRLF',()=>{
  assert.deepEqual(readCSV('1,2'),[['1','2']]);
  const rows=readCSV('\ufefflabel,X,Y\r\n"a,b""c\nd",+1.0,4\r\n"f",0,2\r\n');
  assert.deepEqual(rows,[['label','X','Y'],['a,b"c\nd','+1.0','4'],['f','0','2']]);
  assert.equal(guessHeader(rows),true);
  assert.deepEqual(fromRows(rows,1,2,true).counts,[[1,0],[0,1]]);
  assert.deepEqual(readCSV('1;2\r3;4'),readCSV('1\t2\n3\t4'));
  assert.equal(guessHeader(readCSV('1,2\n3,4')),false);
});

test('wrong UTF-8, zero byte, unbalanced quotes and ragged rows never leak through',()=>{
  assert.throws(()=>decode(new Uint8Array([255,255])));
  for(const input of ['','  \n\n','1,2\n3','a,b\n3,"4','a,b\n3,x"','"a"x,b','\0,2','a,b,\r\n1,2',
    'z'.repeat(4097)+',1', 'x'.repeat(4194305), Array(66).fill('x').join(',')]) {
    assert.throws(()=>readCSV(input));
  }
});

test('no coercion of missing or formula-like fields and no implicit dropping of bad rows',()=>{
  for(const x of ['', ' ', '1.0000000001', 'NaN', '=1+1', '3%', '2/3', '17e100','3_000']){
    const rows=readCSV('x,y\n1,1\n2,2\n'+x+',3');
    assert.throws(()=>fromRows(rows,0,1,true), e=>e.row===4 && e.col===1);
  }
  assert.throws(()=>fromRows([['1','2'],['2','4']],0,0,false), /columns/);
  assert.throws(()=>fromRows([['1','2'],['1','4']],0,1,false), /constant/);
  assert.throws(()=>fromRows(Array.from({length:41},(_,i)=>[String(i),String(i)]),0,1,false),/levels/);
});

test('specific columns, duplicate normalization and signed sorting',()=>{
  const r=fromRows(readCSV('a,b,c\n1,10,2\n2,+1e1,2.000\n3,-5,1'),1,2,true);
  assert.deepEqual(r.problem.x,[parse('-5'),parse('10')]);
  assert.deepEqual(r.problem.rows,[1,2]);
  assert.equal(stats(r.problem,r.counts).r,1);
});

test('both witnesses round-trip without changing any margin, level or hidden count',()=>{
  const raw=readCSV('x,y\n-.01,0\n-1,0\n-.01,2.3\n-1,2.3\n-1,0\n-.01,2.3');
  for(const p of [example(),example('band'),fromRows(raw,0,1,true).problem]){
    const result=analyze(p);
    for (const w of [result.min,result.max]) {
      const copy=fromRows(readCSV(toCSV(p,w.counts)),0,1,true);
      assert.deepEqual(copy,{problem:p,counts:w.counts});
    }
  }
});

test('byte cap counts UTF-8 bytes, including when character count is much smaller',()=>{
  const limit=8*1024*1024;
  const bytes=new Uint8Array(limit+1).fill(65);
  assert.equal(decode(bytes.subarray(0,limit)).length,limit);
  assert.throws(()=>decode(bytes),/size/);
  assert.throws(()=>readCSV('汉'.repeat(Math.ceil(limit/3))),/size/);
  assert.throws(()=>readCSV('a'.repeat(limit+1)),/size/);
});

test('column, field length and total cell limits include their exact upper boundary',()=>{
  const row=Array(64).fill('1').join(',')+'\n';
  const block=row.repeat(15625);
  assert.equal(readCSV(block).length,15625);
  assert.throws(()=>readCSV(block+row),/wide/);
  assert.throws(()=>readCSV('1,'+row),/wide/);
  assert.equal(readCSV('a'.repeat(4096)+',2')[0][0].length,4096);
  assert.throws(()=>readCSV('a'.repeat(4097)+',2'),/field/);
});
