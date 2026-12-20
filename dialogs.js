'use strict';
(() => {
  const {get,on,tr,node,formatted,change,matrix,problem,state}=Lab;
  let pending=null;
  function previewMask(){
    const label=get('live');
    try{
      const {min,max}=Pixels.analyze(pending);
      label.textContent=tr('Feasible · ','有解 · ')+' A '+formatted(max.r)+'　B '+formatted(min.r);
      label.classList.remove('bad');
      get('apply').disabled=false;
    }catch(e){
      label.textContent=e.message==='infeasible' ?
        tr('Impossible with these totals. Try restoring a dot or clearing another one.',
          '这些频数无法同时满足。试着恢复一个点，或再去掉一个。'):
        tr('Unable to verify these constraints.','无法验证当前约束。');
      label.classList.add('bad');
      get('apply').disabled=true;
    }
  }
  function restore(){
    const p=problem();
    pending={...p,mask:p.mask.map(row=>row.slice())};
    get('dotGrid').replaceChildren(matrix(p,pending.mask,previewMask));
    previewMask();
  }
  on('edit',()=>{
    restore();
    get('editor').showModal();
  });
  on('restore',restore);
  on('apply',()=>{
    if(pending.mask.some((row,i)=>row.some((b,j)=>b!==problem().mask[i][j]))) change(pending,'custom');
    get('editor').close();
  });

  // Never interpolate input text into HTML. Preview the first record even when
  // it looks like a header so the user can override the suggestion.
  const paste=get('paste'), header=get('header'), xs=get('xcol'), ys=get('ycol');
  const file=get('file'), dialog=get('input');
  let rows=null, ticket=0, timer;
  function message(e){
    const descriptions={
      size:['File exceeds 8 MiB.','超过 8 MiB。'],
      encoding:['Use valid UTF-8 text without NUL bytes.','请使用不含空字符的 UTF-8 文本。'],
      field:['A field exceeds 4,096 characters.','单元格超过 4096 个字符。'],
      wide:['Limit of 64 columns or 1 million fields exceeded.','超过 64 列或 100 万个单元格。'],
      rows:['At most 100,000 observations are supported.','最多支持 10 万条记录。'],
      ragged:['Inconsistent column count.','列数不一致。'],
      quote:['Malformed quoted field.','引号格式错误。'],
      empty:['Use at least two observations.','请提供至少两条有效记录。'],
      columns:['Choose two distinct columns.','请选择不同的两列。'],
      levels:['More than 40 distinct values. Try a discrete variable.','取值超过 40 种，请选择离散变量。'],
      constant:['Correlation is undefined for a constant column.','列中所有数值相同，相关系数无定义。'],
      precision:['More than 9 decimal places. No rounding was applied.','超过 9 位小数，程序没有自动舍入。'],
      magnitude:['Use absolute values below 10¹⁸.','绝对值需小于 10¹⁸。'],
      number:['Expected a finite decimal number. Check empty fields and the header.','需要有限十进制数。请检查空值与首行设置。']
    };
    const where=(e.row ? tr('Record ','记录 ')+e.row+'  ' : '')+(e.col ? tr('Column ','列 ')+e.col+'  ' : '');
    return where+tr(...(descriptions[e.message]||['Cannot read or verify that file.','文件读取或校验失败。']));
  }
  function invalidate(){
    clearTimeout(timer);
    rows=null;
    get('columns').hidden=true;
    get('run').disabled=true;
    get('parseError').textContent='';
    return ++ticket;
  }
  function preview(){
    if(!rows)return;
    const n=rows.length-Number(header.checked);
    get('records').textContent=tr(n+' observations. First row · ',n+' 条记录。首行 · ')+
      rows[0].slice(0,4).map(s=>s.slice(0,36)).join(' | ')+(rows[0].length>4?' …':'');
    get('parseError').textContent='';
    get('run').disabled=xs.value===ys.value || n<2;
    if(get('run').disabled)get('parseError').textContent=message(new Error(n<2?'empty':'columns'));
  }
  function labels(){
    if(!rows)return;
    for(const select of [xs,ys]){
      rows[0].forEach((s,i)=>{
        const label=header.checked?s.trim():'';
        select.options[i].textContent=(i+1)+(label?' · '+label.slice(0,70):'');
      });
    }
    preview();
  }
  function parseText(){
    try{
      rows=Data.readCSV(paste.value);
      for(const select of [xs,ys]){
        select.replaceChildren(...rows[0].map((_,i)=>{
          const option=node('option');
          option.value=i;
          return option;
        }));
      }
      header.checked=Data.guessHeader(rows);
      xs.selectedIndex=0;ys.selectedIndex=1;
      labels();
      get('columns').hidden=false;
    }catch(e){
      get('parseError').textContent=message(e);
    }
  }
  const dropHint=()=>tr('or drop a CSV here','或将 CSV 拖到这里');
  function open(){
    invalidate();
    file.value='';paste.value='';header.checked=false;
    get('fileLabel').textContent=dropHint();
    dialog.showModal();
  }
  async function loadFile(f){
    if(!f)return;
    const id=invalidate();
    get('fileLabel').textContent=f.name;
    paste.value='';
    try{
      if(f.size>Data.MAX_BYTES)throw new Error('size');
      const raw=await f.arrayBuffer();
      if(id!==ticket)return;
      paste.value=Data.decode(raw);
      parseText();
    }catch(e){
      if(id===ticket)get('parseError').textContent=message(e);
    }
  }
  on('import',open);
  on('takeFile',open);
  on('choose',()=>{file.value='';file.click();});
  file.onchange=()=>loadFile(file.files[0]);
  dialog.onclose=()=>{invalidate();paste.value='';file.value='';};
  dialog.ondragover=e=>{
    e.preventDefault();
    get('drop').classList.add('over');
  };
  dialog.ondragleave=()=>get('drop').classList.remove('over');
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
  document.addEventListener('drop',e=>{
    if(!e.dataTransfer.files.length)return;
    e.preventDefault();
    if(!dialog.open){
      if(document.querySelector('dialog[open]'))return;
      open();
    }
    get('drop').classList.remove('over');
    loadFile(e.dataTransfer.files[0]);
  });
  paste.oninput=()=>{
    invalidate();
    get('fileLabel').textContent=dropHint();
    if(paste.value)timer=setTimeout(parseText,180);
  };
  on('tryCSV',()=>{
    invalidate();
    get('fileLabel').textContent=dropHint();
    paste.value='clarity,comfort\n1,1\n1,1\n1,1\n1,2\n1,4\n2,1\n2,2\n2,2\n2,2\n2,4\n4,1\n4,2\n4,4\n4,4\n4,4';
    parseText();
  });
  header.onchange=labels;
  xs.onchange=ys.onchange=preview;
  on('run',()=>{
    if(!rows)return;
    try{
      const uploaded=Data.fromRows(rows,Number(xs.value),Number(ys.value),header.checked);
      change(uploaded.problem,'file',uploaded.counts);
      state.imported=uploaded;
      get('fileOption').hidden=false;
      get('sample').value='file';
      dialog.close();
      Lab.openAnalysis();
    }catch(e){
      get('parseError').textContent=message(e);
    }
  });
})();
