/* The small example uses the same import, statistics and raster code as a CSV. */
'use strict';
const Experiment = ((P, D, Plot) => {
  const baseline = D.fromRows([['1','1'],['1','5'],['5','1'],['5','5']],0,1,false);
  const original = Plot.raster(baseline.problem, baseline.counts);

  // Offsets in dot diameters. At most nine clips can occupy the same location.
  function offset(index, size) {
    if (size === 1 || (size >= 7 && index === 0)) return {dx:0, dy:0};
    const ring = size >= 7 ? size - 1 : size;
    const radius = 0.62 / Math.sin(Math.PI / ring);
    const angle = 2*Math.PI*index/ring - Math.PI/2;
    return {dx:radius*Math.cos(angle), dy:radius*Math.sin(angle)};
  }

  function frame(matches) {
    if (!Number.isInteger(matches) || matches < 2 || matches > 18 || matches % 2)
      throw new RangeError('matches');
    // Keep the first listener's scores in order. Each step swaps two scores
    // from the second listener, preserving the two sets of ten 1s and ten 5s.
    const clips = Array.from({length:20}, (_,id) => {
      const x = id < 10 ? 0 : 1;
      const y = id % 10 < matches/2 ? x : 1-x;
      return {x,y};
    });
    const rows = clips.map(({x,y}) => [x ? '5' : '1',y ? '5' : '1']);
    const {problem,counts} = D.fromRows(rows,0,1,false);
    const used = [[0,0],[0,0]];
    for (const clip of clips) {
      const {x,y} = clip;
      Object.assign(clip,offset(used[x][y]++,counts[x][y]));
    }
    const r = P.stats(problem,counts).r;
    const difference = Plot.difference(original,Plot.raster(problem,counts));
    return {problem,counts,clips,r,difference};
  }

  return {frame};
})(typeof module === 'undefined' ? Pixels : require('./engine'),
   typeof module === 'undefined' ? Data : require('./data'),
   typeof module === 'undefined' ? Plotter : require('./plot'));
if (typeof module !== 'undefined') module.exports = Experiment;
