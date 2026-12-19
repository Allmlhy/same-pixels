#!/usr/bin/env node
/* Reproducible, headless route through the same analysis and file encoders. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const P=require('./engine');
const D=require('./data');
const Plot=require('./plot');

const usage='node audit.js <CSV|--demo|--band|--corner> <new-folder> [--header] [X-column Y-column]';
function getCase(input,args){
  if(input.startsWith('--')){
    if(args.length || !['--demo','--band','--corner'].includes(input)) throw Error(usage);
    const p=P.example(input==='--demo'?'full':'band');
    if(input==='--corner')p.mask[0][4]=true;
    return {problem:p};
  }
  const header=args[0]==='--header';
  if(header)args.shift();
  if(args.length && (args.length!==2 || !args.every(s=>/^[1-9]\d?$/.test(s))))throw Error(usage);
  const [x,y]=args.length ? args.map(Number) : [1,2];
  const info=fs.statSync(input);
  if(!info.isFile() || info.size>D.MAX_BYTES)throw Error('Expected a regular file up to 8 MiB');
  const records=D.readCSV(D.decode(fs.readFileSync(input)));
  return D.fromRows(records,x-1,y-1,header);
}

function report(input,folder,args){
  if(!input||!folder)throw Error(usage);
  const {problem:p,counts}=getCase(input,args);
  const a=P.analyze(p);
  const files=D.artifacts(a);
  const masks=['minimum','maximum'].map(name=>{
    const side=name==='minimum'?a.min:a.max;
    const layer=Plot.raster(p,side.counts);
    // Binary Netpbm. Each observation is white on black. No time or data labels.
    files[name+'.pgm']=Buffer.concat([Buffer.from('P5\n'+Plot.WIDTH+' '+Plot.HEIGHT+'\n255\n'),
      Buffer.from(layer.map(pixel=>pixel*255))]);
    return layer;
  });
  const diff=Plot.difference(...masks);
  if(diff!==0)throw Error('Distinct dot layers');
  fs.mkdirSync(folder);
  for(const [name,content] of Object.entries(files))fs.writeFileSync(path.join(folder,name),content,{flag:'wx'});
  const inputR=counts?' input='+P.stats(p,counts).r:'';
  console.log('min='+a.min.r+' max='+a.max.r+inputR+' differing_pixels='+diff);
}

try { report(process.argv[2],process.argv[3],process.argv.slice(4)); }
catch(e) {
  const at=e.row?' at record '+e.row+(e.col?', column '+e.col:''):'';
  console.error('ERROR '+e.message+at);
  process.exitCode=1;
}
