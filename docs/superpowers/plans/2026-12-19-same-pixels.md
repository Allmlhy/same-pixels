# Same Pixels Implementation Plan

Goal • Make the approved comparison work for unseen data, including adversarial cases.
Architecture • Plain browser scripts with a pure solver, CSV adapter, plot renderer and DOM controller. An independent proof checker needs no solver.
Stack • BigInt, Canvas, Node 20+ built-ins, optional Python 3 standard library.
[Design](../specs/2026-12-19-same-pixels-design.md)

## Global constraints

No remote service or key. Node 20+ for tests. A modern browser runs the app from disk.

## 1. Prove both extremes

- [ ] Exercise `analyze(problem)` in `tests/engine.test.js` with one witness per side. Require `assert.equal(result.min.r,-0.8)` for the 5 by 5 mask.
- [ ] Run `node --test tests/engine.test.js` before writing `engine.js`. Subtract one per allowed cell, solve residual flows for costs ±xy and reconstruct witnesses. Keep potentials and exact moments.
- [ ] Exhaust tiny integer tables, test forbidden and infeasible cells, require 0.28 and 0.936 for a band of width two. Run again and commit.

## 2. Accept real data

- [ ] In `tests/data.test.js` require `readCSV('1,2')` to yield one pair and assert malformed quotes throw. Run the suite.
- [ ] Implement `data.js` to parse bounded UTF-8 rows, select columns, aggregate counts and expand a witness into CSV. Round-trip both ends, including decimal data. Run `node --test` and commit.

## 3. Verify independently

- [ ] Feed altered certificates to `verify.py` from `tests/proof.test.js`. Require nonzero status on changed counts, dual labels or moments.
- [ ] Check the two tables without running the optimizer. Verify each allowed edge, tightness, totals and Pearson components. Run valid and invalid fixtures. Commit.

## 4. Demonstrate

- [ ] Use `tests/raster.test.js` to require equal dot masks for different multiplicities and different masks for visibly different locations.
- [ ] Build `index.html`, `style.css`, `plot.js` and `app.js`. Bind examples, mask edits, import, plot modes, proof and exports. Verify both languages, narrow layout, keyboard controls and invalid input in a browser.
- [ ] Package standalone HTML with `node build.js`. Add run commands and AI disclosure to `README.md`. Check a fresh clone with `node --test`, check the offline build and commit the release sources.
