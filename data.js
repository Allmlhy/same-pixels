'use strict';
const Data = ((P) => {
  const MAX_BYTES = 8 * 1024 * 1024;
  function fail(code,row,col) {
    throw Object.assign(new Error(code),{row,col});
  }
  function decode(bytes) {
    if (bytes.byteLength > MAX_BYTES) fail('size');
    try {return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
    catch {fail('encoding');}
  }
  function delimiter(text) {
    let quoted = false;
    for (let i=0; i<text.length; i++) {
      if (text[i]==='"') quoted=!quoted;
      if (quoted) continue;
      if (',;\t'.includes(text[i])) return text[i];
      if ('\n\r'.includes(text[i])) break;
    }
    fail('columns');
  }

  // Strict CSV state machine. Quoted fields may contain literal line breaks.
  // Locations count logical records, including a header if present.
  function readCSV(text, separator='auto') {
    if (typeof text!=='string' || text.length > MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES)
      fail('size');
    if (text.includes('\0')) fail('encoding');
    text = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^(?:[ \t]*\n)+/,'');
    if (!text.trim()) fail('empty');
    const sep = separator==='auto' ? delimiter(text) : separator;
    if (![',',';','\t'].includes(sep)) fail('columns');
    const rows = [];
    let fields=[], field='', quoted=false, closed=false, total=0;
    for (let i=0; i<=text.length; i++) {
      const c = i===text.length ? '\n' : text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i+1] === '"') { field+='"'; i++; }
          else { quoted=false; closed=true; }
        } else field+=c;
      } else if (c===sep || c==='\n') {
        if (c==='\n' && !fields.length && !closed && !field.trim()) {
          field='';
          continue;
        }
        fields.push(field);
        field='';
        closed=false;
        if (fields.length>64 || ++total>1000000) fail('wide');
        if (c==='\n') {
          if (fields.length<2 || (rows.length && fields.length!==rows[0].length))
            fail('ragged',rows.length+1);
          rows.push(fields);
          fields=[];
          if (rows.length>P.MAX_N+1) fail('rows');
        }
      } else if (closed) {
        if (c!==' ' && c!=='\t') fail('quote',rows.length+1);
      } else if (c==='"') {
        if (field.length) fail('quote',rows.length+1);
        quoted=true;
      } else field+=c;
      if (field.length>4096) fail('field',rows.length+1);
    }
    if (quoted) fail('quote',rows.length+1);
    if (!rows.length) fail('empty');
    return rows;
  }

  // Suggest a header only. Users always see row one and control its inclusion.
  function guessHeader(rows) {
    return rows.length>1 && rows[0].every(s=>/^[\p{L}_]/u.test(s.trim()) &&
      !/^(?:nan|inf(?:inity)?|null|n\/a)$/i.test(s.trim()));
  }

  function fromRows(rows, xi, yi, header) {
    const start=header ? 1 : 0;
    if (rows.length-start<2) fail('empty');
    if (rows.length-start>P.MAX_N) fail('rows');
    if (xi===yi || [xi,yi].some(k=>!Number.isInteger(k) || k<0 || k>=rows[0].length)) fail('columns');
    const xs=new Map(), ys=new Map(), pairs=new Map();
    function read(i,col,axis) {
      let v;
      try {v=P.parse(rows[i][col]);}
      catch (error) {fail(error.message,i+1,col+1);}
      axis.set(v,(axis.get(v)||0)+1);
      if (axis.size>P.MAX_LEVELS) fail('levels',i+1,col+1);
      return v;
    }
    for (let i=start;i<rows.length;i++) {
      const key=read(i,xi,xs)+','+read(i,yi,ys);
      pairs.set(key,(pairs.get(key)||0)+1);
    }
    if (xs.size<2 || ys.size<2) fail('constant');
    const sorted = map => [...map.keys()].sort((a,b)=>BigInt(a)<BigInt(b)?-1:1);
    const x=sorted(xs), y=sorted(ys);
    const counts=x.map(a=>y.map(b=>pairs.get(a+','+b)||0));
    return {problem:{x,y,rows:x.map(a=>xs.get(a)),cols:y.map(b=>ys.get(b)),
      mask:counts.map(row=>row.map(Boolean))}, counts};
  }

  // Only canonical signed decimal numbers are exported, never raw cells or column names.
  function toCSV(p,counts) {
    const lines=['x,y\r\n'];
    counts.forEach((row,i)=>row.forEach((n,j)=>{
      if (n) lines.push((P.decimal(p.x[i])+','+P.decimal(p.y[j])+'\r\n').repeat(n));
    }));
    return lines.join('');
  }
  // Getters let a browser save one file without expanding the other witness.
  function artifacts(result){
    return {
      get 'minimum.csv'(){return toCSV(result.problem,result.min.counts);},
      get 'maximum.csv'(){return toCSV(result.problem,result.max.counts);},
      get 'proof.json'(){return JSON.stringify(result,null,2)+'\n';}
    };
  }
  return {readCSV, decode, guessHeader, fromRows, toCSV, artifacts, MAX_BYTES};
})(typeof module==='undefined' ? Pixels : require('./engine'));
if (typeof module!=='undefined') module.exports=Data;
