/* Canonical opaque dot masks and the three views. All layers are local. */
'use strict';
const Plotter = ((P) => {
  const WIDTH=720, HEIGHT=420;
  const ink='#e7edf8', muted='#9baabe', grid='#303744';
  const centers=n=>Array.from({length:n},(_,i)=>(i+.5)/n);

  function positions(axis) {
    const lo=BigInt(axis[0]), span=BigInt(axis.at(-1))-lo;
    const pad=.5/axis.length;
    return axis.map(value=>pad+(1-2*pad)*Number(BigInt(value)-lo)/Number(span));
  }
  function raster(problem, counts) {
    const mask=new Uint8Array(WIDTH*HEIGHT);
    const x=positions(problem.x), y=positions(problem.y);
    const radius=Math.max(3,Math.min(10,Math.floor(68/Math.max(x.length,y.length))));
    counts.forEach((row,i)=>row.forEach((k,j)=>{
      if (!k) return; // All repetitions write the same opaque pixels.
      const a=Math.round(x[i]*(WIDTH-1)), b=Math.round((1-y[j])*(HEIGHT-1));
      for(let v=-radius;v<=radius;v++) {
        const r=Math.floor(Math.sqrt(radius**2-v**2));
        mask.fill(1,(b+v)*WIDTH+a-r,(b+v)*WIDTH+a+r+1);
      }
    }));
    return mask;
  }
  function difference(a,b) {
    if (a.length!==b.length) throw new Error('size');
    let n=0;
    for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++;
    return n;
  }
  function bitmap(mask) {
    const c=document.createElement('canvas');
    c.width=WIDTH; c.height=HEIGHT;
    const ctx=c.getContext('2d');
    const im=ctx.createImageData(WIDTH,HEIGHT);
    for(let i=0;i<mask.length;i++) if(mask[i]) im.data.set([231,237,248,255],i*4);
    ctx.putImageData(im,0,0);
    return c;
  }
  function layers(result) {
    const p=result.problem;
    const a=raster(p,result.max.counts), b=raster(p,result.min.counts);
    const peak=Math.max(...result.max.counts.flat(),...result.min.counts.flat());
    return {images:[bitmap(a),bitmap(b)],diff:difference(a,b),peak,
      dense:peak>45 || Math.max(p.x.length,p.y.length)>9};
  }
  function short(tick) {
    const exact=P.decimal(tick);
    return exact.length<=8 ? exact : Number(exact).toPrecision(3);
  }
  function dot(ctx,x,y,r) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }
  function cluster(ctx,a,b,cell,n,t) {
    // Equally spaced concentric rings. Jitter represents multiplicity only.
    const rings=n>23 ? [7,14,n-22] : n>8 ? [Math.round((n-1)/3),n-1-Math.round((n-1)/3)] : [n-1];
    const size=cell*(n>23 ? .036 : .05);
    dot(ctx,a,b,Math.min(6,cell*.115)*(1-t)+Math.min(4,size)*t);
    let remaining=n-1;
    for(let i=0; i<rings.length && remaining; i++){
      const count=rings[i], radius=cell*(rings.length===3?.127:.177)*(i+1)*t;
      for(let k=0;k<count;k++){
        const angle=2*Math.PI*k/count + i*.21;
        dot(ctx,a+radius*Math.cos(angle),b+radius*Math.sin(angle),Math.min(4,size)*t);
      }
      remaining-=count;
    }
  }
  // Axis text lives outside the canonical binary mask. On dense scales label
  // a subset only. The table and pointer inspection always give exact numbers.
  function labels(ctx,axis,coords,horizontal,w,h,left) {
    const strings=axis.map(short);
    const repeat=new Set(strings).size!==strings.length;
    let last=-Infinity;
    axis.forEach((v,i)=>{
      const s=repeat ? '#'+(i+1) : strings[i];
      const width=ctx.measureText(s).width;
      const place=horizontal ? coords[i] : -coords[i];
      const margin=horizontal ? width/2 : 7;
      if(place-margin < last+5) return;
      if(horizontal) {
        const at=Math.min(w-1-width/2,Math.max(width/2,place));
        ctx.textAlign='center';
        ctx.fillText(s,at,h+15);
        last=at+margin;
      } else {
        ctx.textAlign='right';
        ctx.fillText(s,left-9,coords[i],left-10);
        last=place+margin;
      }
    });
  }

  function draw(canvas,state,side,amount=1,probe=null,print=false) {
    const {result,layer,mode}=state;
    const {problem:p}=result;
    const counts=side===0?result.max.counts:result.min.counts;
    const color=side===0?'#7faaff':'#ff9779';
    const width=print?canvas.width:canvas.clientWidth, height=print?canvas.height:canvas.clientHeight;
    if(!width || !height) return;
    const dpr=print?1:Math.max(1,Math.min(3,window.devicePixelRatio||1));
    if(!print) {
      const px=Math.round(width*dpr), py=Math.round(height*dpr);
      if(canvas.width!==px)canvas.width=px;
      if(canvas.height!==py)canvas.height=py;
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    if(print){ctx.fillStyle='#181e28';ctx.fillRect(0,0,width,height);}
    const s=print?2:1;
    ctx.font=(print?24:12)+'px "Segoe UI", sans-serif';
    ctx.textBaseline='middle';
    const left=Math.min(width*.23,Math.max(...p.y.map(v=>ctx.measureText(short(v)).width))+13*s);
    const w=width-left-4*s, h=height-25*s;
    const px=positions(p.x), py=positions(p.y);
    const cx=centers(px.length),cy=centers(py.length);
    const t=mode==='raw' ? 0 : amount;
    const xs=px.map((u,i)=>left+(u*(1-t)+cx[i]*t)*w);
    const ys=py.map((u,i)=>(1-u*(1-t)-cy[i]*t)*h);
    const dx=w/px.length,dy=h/py.length,cell=Math.min(dx,dy);
    ctx.fillStyle=muted;
    if(print){
      ctx.save();ctx.scale(s,s);
      labels(ctx,p.x,xs.map(v=>v/s),true,width/s,h/s,left/s);
      labels(ctx,p.y,ys.map(v=>v/s),false,width/s,h/s,left/s);
      ctx.restore();
    }else{
      labels(ctx,p.x,xs,true,width,h,left);
      labels(ctx,p.y,ys,false,width,h,left);
    }
    if(mode!=='counts'){
      ctx.strokeStyle=grid;
      ctx.lineWidth=s*.85;
      ctx.beginPath();
      for(const x of xs){ctx.moveTo(x,ys[0]);ctx.lineTo(x,ys.at(-1));}
      for(const y of ys){ctx.moveTo(xs[0],y);ctx.lineTo(xs.at(-1),y);}
      ctx.stroke();
    }
    if(mode==='raw') ctx.drawImage(layer.images[side],left,0,w,h);
    else counts.forEach((row,i)=>row.forEach((n,j)=>{
      if(!n)return;
      const a=xs[i],b=ys[j];
      ctx.fillStyle=color;
      if(mode==='counts'){
        ctx.globalAlpha=.06+.53*Math.sqrt(n/layer.peak);
        ctx.fillRect(a-dx*.47,b-dy*.46,dx*.94,dy*.92);
        ctx.globalAlpha=1;
        if(cell>15*s && dx>String(n).length*7*s+3*s){
          ctx.font='600 '+Math.max(10*s,Math.min(17*s,cell*.36,dx*1.35/String(n).length))+'px "Segoe UI",sans-serif';
          ctx.textAlign='center';
          ctx.fillStyle=ink;
          ctx.fillText(n,a,b);
        }
      }else if(layer.dense){
        const radius=Math.sqrt(n/layer.peak)*.42*cell;
        dot(ctx,a,b,radius*t+cell*.1*(1-t));
      }else cluster(ctx,a,b,Math.min(cell,85*s),n,t);
    }));
    if(probe){
      const [i,j]=probe;
      ctx.strokeStyle=ink;
      ctx.lineWidth=1.3;
      ctx.strokeRect(xs[i]-dx*.48,ys[j]-dy*.48,dx*.96,dy*.96);
    }
    return {xs,ys,dx,dy};
  }
  function locate(layout,x,y){
    if(!layout)return null;
    const nearest=(a,b)=>a.reduce((k,t,i)=>Math.abs(t-b)<Math.abs(a[k]-b)?i:k,0);
    const {xs,ys,dx,dy}=layout;
    const i=nearest(xs,x),j=nearest(ys,y);
    return Math.abs(xs[i]-x)<=dx/2 && Math.abs(ys[j]-y)<=dy/2 ? [i,j]:null;
  }
  return {raster,difference,positions,layers,draw,locate,bitmap,WIDTH,HEIGHT,short};
})(typeof module==='undefined' ? Pixels : require('./engine'));
if (typeof module!=='undefined') module.exports=Plotter;
