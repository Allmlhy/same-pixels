/* Same Pixels | Integer transportation and its optimality certificates. */
'use strict';
const Pixels = (() => {
  const MAX_LEVELS = 40, MAX_N = 100000, SCALE = 9;
  const sum = values => values.reduce((a,b) => a+b, 0);
  function requireThat(ok, code) {
    if (!ok) throw new Error(code);
  }

  // A decimal coordinate is stored as a canonical string of integer nanounits.
  function parse(raw) {
    const s = String(raw).trim();
    requireThat(s.length <= 64, 'number');
    const m = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/.exec(s);
    requireThat(m, 'number');
    const fraction = m[3] ?? m[4] ?? '';
    const digits = BigInt((m[2] || '0') + fraction);
    const shift = SCALE + Number(m[5] || 0) - fraction.length;
    const power = 10n ** BigInt(Math.abs(shift));
    requireThat(shift >= 0 || digits % power === 0n, 'precision');
    const ticks = shift >= 0 ? digits * power : digits / power;
    requireThat(ticks < 10n ** 27n, 'magnitude');
    return String(m[1] === '-' ? -ticks : ticks);
  }

  function decimal(ticks) {
    const sign = ticks[0] === '-' ? '-' : '';
    const a = ticks.slice(sign.length).padStart(SCALE + 1, '0');
    return sign + (a.slice(0,-SCALE) + '.' + a.slice(-SCALE)).replace(/\.?0+$/, '');
  }

  function example(kind = 'full') {
    const axis = ['1','2','3','4','5'].map(parse);
    const mask = axis.map((_,i) => axis.map((_,j) =>
      kind === 'line' ? i === j : kind === 'full' || Math.abs(i-j) <= 2));
    if (kind==='corner') mask[0][4]=true;
    return {x:axis, y:axis.slice(), rows:Array(5).fill(25), cols:Array(5).fill(25), mask};
  }

  function validate({x,y,rows,cols,mask}) {
    for (const [axis, totals] of [[x,rows],[y,cols]]) {
      requireThat(Array.isArray(axis) && axis.length >= 2, 'constant');
      requireThat(axis.length <= MAX_LEVELS, 'levels');
      requireThat(axis.every((s,i) => typeof s === 'string' && /^-?\d{1,27}$/.test(s)
        && String(BigInt(s)) === s && (!i || BigInt(axis[i-1]) < BigInt(s))), 'axis');
      requireThat(Array.isArray(totals) && totals.length === axis.length &&
        totals.every(v => Number.isInteger(v) && v > 0 && v <= MAX_N), 'margins');
    }
    requireThat(sum(rows) === sum(cols) && sum(rows) <= MAX_N, 'margins');
    requireThat(Array.isArray(mask) && mask.length === x.length && mask.every(row =>
      Array.isArray(row) && row.length === y.length && row.every(v => typeof v === 'boolean')), 'mask');
  }

  // With fixed margins, only sum(x*y) can change. All moments use centered
  // integer products; no floating point subtraction of nearly equal numbers.
  function stats(p, counts) {
    const x = p.x.map(BigInt), y = p.y.map(BigInt);
    const n = BigInt(sum(p.rows));
    function moments(axis, totals) {
      let s = 0n, ss = 0n;
      axis.forEach((a,i) => {
        const weight = BigInt(totals[i]);
        s += weight*a;
        ss += weight*a*a;
      });
      return [s, n*ss - s*s];
    }
    const [sx, vx] = moments(x,p.rows), [sy, vy] = moments(y,p.cols);
    let cost = 0n;
    counts.forEach((row,i) => row.forEach((v,j) => { cost += BigInt(v)*x[i]*y[j]; }));
    const top = n*cost - sx*sy;
    const bottom = vx*vy;
    // Keep the exact pair above for verification. The convenience float carries
    // 15 significant decimal digits, including when r is very close to zero.
    const r = Number((Number(top)/Math.sqrt(Number(bottom))).toPrecision(15));
    return { cost:String(cost), numerator:String(top), radicand:String(bottom),
      r:Math.max(-1, Math.min(1, r)) };
  }

  // Successive shortest augmenting paths. Every occupied cell MUST keep one point.
  // Solve only for the remaining supply. A reverse arc permits undoing an earlier choice.
  function solve(p, sign) {
    const {x,y,rows,cols,mask} = p;
    const m = x.length, source = m + y.length, sink = source + 1, size = sink + 1;
    const edges = Array.from({length:size}, () => []);
    const price = Array(size).fill(0n);
    function connect(a, b, cap, cost) {
      const f = {to:b, cap, cost}, r = {to:a, cap:0, cost:-cost};
      f.back = r;
      r.back = f;
      edges[a].push(f);
      edges[b].push(r);
      return f;
    }

    const supply = rows.slice(), demand = cols.slice();
    const arcs = mask.map((row,i) => row.map((on,j) => {
      if (!on) return null;
      supply[i]--;
      demand[j]--;
      const cost = BigInt(sign) * BigInt(x[i]) * BigInt(y[j]);
      // Initial prices make every residual cost nonnegative, even for negative scores.
      if (cost < price[m+j]) price[m+j] = cost;
      if (cost < price[sink]) price[sink] = cost;
      return connect(i,m+j, MAX_N+1, cost);
    }));
    requireThat([...supply,...demand].every(n => n >= 0), 'infeasible');
    supply.forEach((n,i) => connect(source,i,n,0n));
    demand.forEach((n,j) => connect(m+j,sink,n,0n));

    let remaining = sum(supply);
    while (remaining > 0) {
      const dist = Array(size).fill(null);
      const used = new Uint8Array(size), parent = Array(size);
      dist[source] = 0n;
      // The graph is small and dense. Linear minimum selection avoids a heap.
      for (;;) {
        let a = -1;
        for (let i=0;i<size;i++) {
          if (!used[i] && dist[i] !== null && (a < 0 || dist[i] < dist[a])) a = i;
        }
        requireThat(a >= 0, 'infeasible');
        if (a === sink) break;
        used[a] = 1;
        for (const e of edges[a]) {
          if (!e.cap || used[e.to]) continue;
          const next = dist[a] + e.cost + price[a] - price[e.to];
          if (dist[e.to] === null || next < dist[e.to]) {
            dist[e.to] = next;
            parent[e.to] = e;
          }
        }
      }
      // Cap increments at the sink distance for unvisited AND disconnected vertices.
      for (let i=0;i<size;i++) price[i] += used[i] ? dist[i] : dist[sink];
      let volume = remaining;
      const path = [];
      for (let v=sink; v!==source; v=parent[v].back.to) {
        path.push(parent[v]);
        volume = Math.min(volume, parent[v].cap);
      }
      for (const e of path) {
        e.cap -= volume;
        e.back.cap += volume;
      }
      remaining -= volume;
    }
    const counts = arcs.map(row => row.map(e => e ? 1 + e.back.cap : 0));
    const u = x.map((_,i) => String(-price[i]));
    const v = y.map((_,j) => String(price[m+j]));
    return {counts, u, v, ...stats(p,counts)};
  }

  // Cost of the actual allocation minus its certified lower bound (signed objective).
  function dualGap(p,w,sign) {
    const costs=BigInt(sign);
    let bound=0n;
    const demand=p.cols.slice();
    for(let i=0;i<p.x.length;i++) {
      let left=p.rows[i];
      for(let j=0;j<p.y.length;j++) if(p.mask[i][j]){
        left--;
        demand[j]--;
        bound+=costs*BigInt(p.x[i])*BigInt(p.y[j]);
      }
      bound+=BigInt(left)*BigInt(w.u[i]);
    }
    demand.forEach((d,j)=>{bound+=BigInt(d)*BigInt(w.v[j]);});
    return costs*BigInt(w.cost)-bound;
  }

  // Verify a proof in O(rows * columns), without consulting a solver or the other bound.
  function certify(result) {
    const {problem:p, min, max} = result;
    const check = ok => requireThat(ok,'certificate');
    check(result.format === 'same-pixels/v1' && result.scale === SCALE);
    validate(p);
    for (const [w,sign] of [[min,1n],[max,-1n]]) {
      const {counts,u,v} = w;
      check(counts.length === p.x.length && u.length === p.x.length && v.length === p.y.length);
      check([...u,...v].every(a => typeof a === 'string' && /^-?(0|[1-9]\d{0,79})$/.test(a)));
      const columns = p.cols.map(() => 0);
      counts.forEach((row,i) => {
        check(Array.isArray(row) && row.length === p.y.length && sum(row) === p.rows[i]);
        row.forEach((k,j) => {
          check(Number.isInteger(k) && k>=0 && (k>0) === p.mask[i][j]);
          columns[j] += k;
          if (!k) return;
          const slack = sign*BigInt(p.x[i])*BigInt(p.y[j]) - BigInt(u[i]) - BigInt(v[j]);
          check(slack >= 0n && (k===1 || slack===0n));
        });
      });
      check(columns.every((k,j) => k === p.cols[j]));
      const s = stats(p, counts);
      check(Object.keys(s).every(k => s[k] === w[k]));
      check(dualGap(p,w,sign)===0n);
    }
    check(BigInt(min.numerator) <= BigInt(max.numerator));
    return true;
  }

  function analyze(problem) {
    validate(problem);
    const result = {format:'same-pixels/v1', scale:SCALE, problem,
      min:solve(problem,1), max:solve(problem,-1)};
    certify(result);
    return result;
  }

  function verdict({min,max}) {
    const low=BigInt(min.numerator), high=BigInt(max.numerator);
    if (low === high) return 'fixed';
    if (low < 0n && high > 0n) return 'flips';
    if (low > 0n) return 'positive';
    if (high < 0n) return 'negative';
    return 'touches';
  }

  return {parse, decimal, analyze, example, stats, certify, verdict, dualGap, MAX_LEVELS, MAX_N};
})();
if (typeof module !== 'undefined') module.exports = Pixels;
