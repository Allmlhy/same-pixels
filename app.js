'use strict';
const Lab = (() => {
  const get = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const node = (tag,text) => {
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const on = (id,fn) => get(id).addEventListener('click',fn);
  let chinese=new URLSearchParams(location.search).get('lang')==='zh';
  const tr = (en,zh) => chinese ? zh : en;
  const total = a => a.reduce((s,v)=>s+v,0);
  const plots = [get('maxPlot'),get('minPlot')];
  const state = {mode:'raw',kind:'full',source:'max',input:null,imported:null};
  let layouts=[], tween=0, probe=null;
  function formatted(r) {
    const mag=Math.abs(r);
    return (r<0?'−':r>0?'+':'')+(mag>0 && mag<.0005 ? mag.toExponential(2) : mag.toFixed(3));
  }
  function problem() {return state.result.problem;}
  function change(p,kind,input=null) {
    // Replace the last good analysis only after both checks succeed.
    const result=Pixels.analyze(p);
    const layer=Plotter.layers(result);
    if(layer.diff!==0)throw new Error('pixels');
    Object.assign(state,{result,layer,kind,input,source:input?'source':'max'});
    get('status').textContent='';
    get('tables').hidden=true;
    get('tablesBtn').setAttribute('aria-expanded','false');
    render();
  }

  const matches=get('matches');
  const clipDots=Array.from({length:20},()=>node('i'));
  get('clips').replaceChildren(...clipDots);
  let current;
  function refreshExperiment(){
    const n=matches.valueAsNumber;
    current=Experiment.frame(n);
    const {r,counts,difference}=current;
    const board=get('experiment');
    board.dataset.sign=r>0?'positive':r<0?'negative':'zero';
    get('liveR').textContent=(r>0?'+':r<0?'−':'')+Math.abs(r).toFixed(2);
    get('correlation').textContent=r>0?tr('Positive correlation','正相关'):
      r<0?tr('Negative correlation','负相关'):tr('Zero correlation','零相关');
    get('sameCount').textContent=tr(n+' match',n+' 段同分');
    get('otherCount').textContent=tr((20-n)+' differ',(20-n)+' 段异分');
    get('score').value=n+' / 20';
    matches.setAttribute('aria-valuetext',tr(n+' of 20 clips get the same score','20 段中有 '+n+' 段同分'));
    get('rail').style.setProperty('--position',(n-2)/16);
    get('noChange').textContent=tr(difference+' pixels changed',difference+' 个像素改变');
    get('flipText').textContent=tr(r===0?'Try ':'Flip to ',r===0?'试试 ':'翻转到 ')+(r>0?'−0.80':'+0.80');
    get('opaque').setAttribute('aria-label',tr('Four dots at (1,1), (1,5), (5,1) and (5,5).',
      '四个点分别位于 (1,1)、(1,5)、(5,1) 和 (5,5)。'));
    get('unfolded').setAttribute('aria-label',tr(
      'Number of clips for each matching pair, '+counts[0][0]+'. For each differing pair, '+counts[0][1]+'.',
      '都打 1 分和都打 5 分各有 '+counts[0][0]+' 段。两种不同分的组合各有 '+counts[0][1]+' 段。'));
    get('count11').textContent='×'+counts[0][0];
    get('count15').textContent='×'+counts[0][1];
    get('count51').textContent='×'+counts[1][0];
    get('count55').textContent='×'+counts[1][1];
    current.clips.forEach(({x,y,dx,dy},i)=>{
      const dot=clipDots[i];
      dot.className='clip '+(x===y?'match':'diff');
      dot.style.left=x?'75%':'25%';
      dot.style.top=y?'25%':'75%';
      dot.style.transform='translate(-50%, -50%) translate('+dx+'em,'+dy+'em)';
    });
  }
  matches.addEventListener('input',refreshExperiment);
  on('flip',()=>{
    matches.value=current.r>0?'2':'18';
    refreshExperiment();
  });

  function loadExperiment(){
    state.mode='split';
    change(current.problem,'clips',current.counts);
  }
  function openAnalysis(){
    if(location.hash!=='#analysis')location.hash='analysis';
    else window.scrollTo(0,0);
  }
  on('takeExample',()=>{
    loadExperiment();
    openAnalysis();
  });
  function route(){
    const analyzing=location.hash==='#analysis';
    get('experiment').hidden=analyzing;
    get('analyzer').hidden=!analyzing;
    get('analysisLink').setAttribute('aria-current',analyzing?'page':'false');
    get('demoLink').setAttribute('aria-current',analyzing?'false':'page');
    if(analyzing){
      if(!state.result || (state.kind==='clips' && state.input!==current.counts))loadExperiment();
      else view(state.mode);
    }
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',route);

  function translate() {
    document.documentElement.lang=chinese?'zh-CN':'en';
    all('[data-zh]').forEach(el=>{
      if(!el.hasAttribute('data-en'))el.dataset.en=el.textContent;
      el.textContent=tr(el.dataset.en,el.dataset.zh);
    });
    refreshExperiment();
    if(state.result)render();
  }
  on('language',()=>{chinese=!chinese;translate();});
  on('about',()=>get('how').showModal());
  all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

  function summary() {
    const {min,max,problem:p}=state.result;
    const verdict=Pixels.verdict(state.result);
    const fixed=verdict==='fixed';
    const n=total(p.rows);
    const occupied=p.mask.flat().filter(Boolean).length;
    const [start,end]=verdict==='flips' ?
      tr(['One plot, ','opposite correlations.'],['同一张散点图，','相反的相关性。']) :
      fixed ? tr(['One plot, ','one possible correlation.'],['同一张散点图，','唯一的相关系数。']) :
      tr(['One plot, ','how much can it hide?'],['同一张散点图，','能隐藏多大差异？']);
    get('headline').replaceChildren(start,node('em',end));
    const demo=['full','band','line','corner'].includes(state.kind);
    get('context').textContent=state.kind==='clips' ?
      tr('Your 20 clips · '+(state.input[0][0]+state.input[1][1])+' matching scores. A and B show the strongest possible correlations in each direction.',
        '刚才的 20 段音频中有 '+(state.input[0][0]+state.input[1][1])+' 段同分。A 和 B 是同一张图能达到的最高和最低相关系数。') : demo ?
      tr('Two listeners rate 125 audio clips. Both use each score from 1 to 5 exactly 25 times.',
        '两位听评员给 125 条音频打分。两人都把 1 到 5 分各用了 25 次。') :
      tr(n+' observations · '+p.x.length+' X values · '+p.y.length+' Y values · '+occupied+' distinct pairs',
        n+' 条记录 · X 轴 '+p.x.length+' 档 · Y 轴 '+p.y.length+' 档 · '+occupied+' 个不同坐标');
    get('rmax').value=formatted(max.r);
    get('rmin').value=formatted(min.r);
    get('pixels').textContent=tr('Original layers · '+state.layer.diff+' pixels differ','原始散点层相差 '+state.layer.diff+' 像素');
    const findings={
      flips:tr('The sign can reverse.','相关方向可以反转。'),
      positive:tr('Every feasible pairing is positive.','所有可行配对都呈正相关。'),
      negative:tr('Every feasible pairing is negative.','所有可行配对都呈负相关。'),
      touches:tr('Zero is possible, but the sign cannot flip.','可以达到零相关，但方向不能反转。'),
      fixed:tr('These constraints fix the correlation.','这些条件唯一确定了相关系数。')
    };
    get('finding').textContent=findings[verdict];
    const actual=get('actual');
    actual.hidden=!state.input;
    const shift=value=>((value+1)*50)+'%';
    if(state.input){
      const observed=Pixels.stats(p,state.input).r;
      actual.style.left=shift(observed);
      get('reason').textContent=tr('◆ Input r = '+formatted(observed)+' · Both alternatives preserve every X and Y frequency.',
        '◆ 原始相关系数 '+formatted(observed)+' · 两份数据都保留了 X 和 Y 的各档频数。');
    }else{
      get('reason').textContent=tr(n+' observations occupy '+occupied+' positions. Both score distributions stay fixed.',
        n+' 条记录占据 '+occupied+' 个位置。各档频数和可见坐标都保持不变。');
    }
    get('high').style.left=shift(max.r);
    get('low').style.left=shift(min.r);
    get('low').hidden=fixed;
    get('extent').style.left=shift(min.r);
    get('extent').style.width=(max.r-min.r)*50+'%';
    get('scale').setAttribute('aria-label','Pearson r · '+formatted(min.r)+' … '+formatted(max.r));
    get('math').textContent=tr('The two score distributions fix the means and variances. Only the sum of X × Y changes. Integer min-cost flow minimizes this sum for B and its negative for A.',
      '各档频数固定时，均值和方差不变。只需要改变所有配对的 X × Y 之和。我们用整数最小费用流求出 B 的最小值，以及 A 的最大值。');
    get('certs').replaceChildren(...[max,min].map((w,i)=>node('div',
      (i?'B':'A')+' · '+tr('Primal–dual gap','原始与对偶目标之差')+' = '+
      Pixels.dualGap(p,w,i ? 1 : -1)+' · r ≈ '+w.r)));
    get('custom').hidden=state.kind!=='custom';
    const challenge=get('challenge');
    challenge.hidden=!['full','band','corner','clips'].includes(state.kind);
    challenge.textContent=state.kind==='clips' ? tr('Try the 125-clip example →','试试 125 段音频的例子 →') :
      state.kind==='full' ? tr('Limit the score gap to 2 →','把评分差限制在 2 分以内 →') :
      state.kind==='band' ? tr('What if we add just (1, 5)? →','只补上 (1, 5) 会怎样？ →') :
      tr('Remove (1, 5) again →','再次移除 (1, 5) →');
    get('fileOption').hidden=!state.imported;
    get('sample').value=state.kind;
    get('sourceBtn').hidden=!state.input;
  }

  function describe() {
    const {mode,layer}=state;
    const p=problem();
    const axes=['full','band','line','corner','clips'].includes(state.kind)?
      tr('X = Listener 1 · Y = Listener 2','横轴为甲，纵轴为乙'):'X / Y';
    let text='';
    if(probe){
      const [i,j]=probe, {min,max}=state.result;
      text='X '+Pixels.decimal(p.x[i])+' · Y '+Pixels.decimal(p.y[j])+'　A × '+max.counts[i][j]+'　B × '+min.counts[i][j];
      if(state.input)text+='　'+tr('Input','输入')+' × '+state.input[i][j];
    } else if(mode==='raw'){
      text=axes+tr('  ·  Opaque dots, linear axes',' · 不透明散点，线性坐标');
    } else if(mode==='counts'){
      text=tr('Ordered levels · Brighter cells hold more observations. Blank = 0.',
        '按档位排列 · 颜色越亮，频数越高。空白为 0。');
    } else {
      text=tr('Ordered levels · ','按档位排列 · ')+(layer.dense?
        tr('Bubble area encodes frequency','圆面积代表频数'):
        tr('One dot per observation','每点代表一条记录'));
    }
    if(!probe && [p.x,p.y].some(a=>new Set(a.map(Plotter.short)).size!==a.length))
      text+=tr(' · # = level number',' · # 代表档位序号');
    get('plotKey').textContent=text;
  }
  function paint(amount=1,mode=state.mode){
    layouts=plots.map((canvas,i)=>Plotter.draw(canvas,{...state,mode},i,amount,probe));
  }
  function view(mode,animate=false){
    cancelAnimationFrame(tween);
    probe=null;
    const before=state.mode;
    state.mode=mode;
    all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    const description=get('modes').querySelector('[aria-pressed=true]').textContent.trim();
    plots.forEach((c,i)=>c.setAttribute('aria-label',description+' · '+(i?'B':'A')+' · r = '+
      formatted((i ? state.result.min : state.result.max).r)));
    describe();
    if(!animate || before==='counts' || mode==='counts' || before===mode ||
       matchMedia('(prefers-reduced-motion: reduce)').matches){paint();return;}
    const start=performance.now();
    const step=now=>{
      const fraction=Math.min(1,Math.max(0,(now-start)/560));
      const spread=.5-.5*Math.cos(fraction*Math.PI);
      if(fraction<1){
        paint(mode==='raw'?1-spread:spread,'split');
        tween=requestAnimationFrame(step);
      }else paint();
    };
    tween=requestAnimationFrame(step);
  }
  function render(){
    summary();
    view(state.mode);
    if(!get('tables').hidden)showTable();
  }
  all('[data-mode]').forEach(b=>b.onclick=()=>view(b.dataset.mode,true));
  on('challenge',()=>{
    const kind=state.kind==='clips'?'full':state.kind==='band'?'corner':'band';
    change(Pixels.example(kind),kind);
  });
  get('sample').onchange=e=>{
    const kind=e.target.value;
    if(kind==='clips')loadExperiment();
    else if(kind==='file')change(state.imported.problem,'file',state.imported.counts);
    else change(Pixels.example(kind),kind);
  };
  function pointAt(next){
    if(String(next)===String(probe))return;
    probe=next;describe();paint();
  }
  plots.forEach((c,i)=>{
    c.onpointermove=e=>pointAt(Plotter.locate(layouts[i],e.offsetX,e.offsetY));
    c.onpointerdown=c.onpointermove;
    c.onpointerleave=()=>pointAt(null);
  });

  function matrix(p, cells, toggle) {
    const table=node('table');
    const head=table.createTHead().insertRow();
    const axes=p.x.map(Pixels.decimal), vertical=p.y.map(Pixels.decimal);
    function heading(row,v,scope){
      const th=node('th',v);
      th.scope=scope;
      row.append(th);
    }
    heading(head,'Y ＼ X','col');
    for (const x of axes) heading(head,x,'col');
    heading(head,'Σ','col');
    const body=table.createTBody();
    for(let j=p.y.length-1; j>=0; j--){
      const row=body.insertRow();
      heading(row,vertical[j],'row');
      axes.forEach((x,i)=>{
        const td=row.insertCell();
        const value=cells[i][j];
        if(!toggle){
          td.textContent=value;
          if(value) td.style.background='rgba(117,166,255,'+(.11+.37*Math.sqrt(value/state.layer.peak))+')';
        }else{
          const b=node('button');
          b.setAttribute('aria-pressed',String(value));
          b.setAttribute('aria-label','X '+x+', Y '+vertical[j]);
          b.onclick=()=>{
            cells[i][j]=!cells[i][j];
            b.setAttribute('aria-pressed',String(cells[i][j]));
            toggle();
          };
          td.append(b);
        }
      });
      heading(row,p.cols[j],'row');
    }
    const last=table.createTFoot().insertRow();
    for(const v of ['Σ',...p.rows,total(p.rows)])heading(last,v,'col');
    return table;
  }
  function currentCounts(){return state.source==='source'?state.input:state.result[state.source].counts;}
  function showTable(){
    all('[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(state.source===b.dataset.source)));
    get('freq').replaceChildren(matrix(problem(),currentCounts()));
    get('tableNote').textContent=tr('Counts at exact coordinates · Σ gives the frequency of each score.',
      '每格对应精确坐标的频数 · Σ 表示每档的总次数。');
  }
  on('tablesBtn',()=>{
    const el=get('tables');
    el.hidden=!el.hidden;
    get('tablesBtn').setAttribute('aria-expanded',String(!el.hidden));
    if(!el.hidden){
      showTable();
      el.scrollIntoView({block:'nearest'});
    }
  });
  all('[data-source]').forEach(b=>b.onclick=()=>{state.source=b.dataset.source;showTable();});

  function download(name,blob){
    const url=URL.createObjectURL(blob);
    const link=node('a');
    link.href=url;link.download=name;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function save(name){
    const type=name.endsWith('csv')?'text/csv;charset=utf-8':'application/json';
    download(name,new Blob([Data.artifacts(state.result)[name]],{type}));
  }
  on('saveMax',()=>save('maximum.csv'));
  on('saveMin',()=>save('minimum.csv'));
  on('saveProof',()=>save('proof.json'));
  on('png',()=>{
    const counts=currentCounts(), p=problem();
    const source=state.source;
    const canvas=node('canvas');
    canvas.width=Math.max(1200,p.x.length*124);
    canvas.height=Math.max(840,p.y.length*70);
    const local={...state,mode:'counts',layer:{...state.layer,peak:Math.max(state.layer.peak,...counts.flat())},
      result:{...state.result,max:{counts}}};
    Plotter.draw(canvas,local,source==='min'?1:0,1,null,true);
    canvas.toBlob(blob=>{
      if(blob)download(source+'-counts.png',blob);
      else get('status').textContent=tr('Could not render PNG.','无法生成 PNG。');
    });
  });

  translate();
  route();
  new ResizeObserver(()=>{if(state.result)paint();}).observe(plots[0]);
  return {get, on, tr, node, formatted, change, matrix, problem, state, openAnalysis};
})();
