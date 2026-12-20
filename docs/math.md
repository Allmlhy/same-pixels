# A certificate for an apparently ambiguous scatterplot

## The exact question

Let the sorted distinct coordinates be xᵢ and yⱼ, with multiplicities Rᵢ and Cⱼ. Let Mᵢⱼ be one for each visible pair and zero otherwise. We consider integer count tables W with the specified row and column sums and exactly that support.

Write n for the total, Sₓ and Sᵧ for the two weighted sums and Qₓ and Qᵧ for the corresponding weighted sums of squares. Define

```text
T = Σ Wᵢⱼ xᵢ yⱼ
N = nT − Sₓ Sᵧ
D = (nQₓ − Sₓ²)(nQᵧ − Sᵧ²)
r = N / √D
```

D is positive for two nonconstant variables. Since only T changes, the optimum of T is also the optimum of r. We multiply both axes by 10⁹ before the calculation. This cancels out of r. All discrete comparisons use exact integers. The proof records N and D in scaled units.

## Reduce multiplicities to flows

Reserve one item per visible pair and let F = W − M. The remaining supplies are aᵢ = Rᵢ − Σⱼ Mᵢⱼ and demands are bⱼ = Cⱼ − Σᵢ Mᵢⱼ. Negative remainders are immediately impossible. Nonnegative remainders alone do not guarantee feasibility.

Connect a source to row i with capacity aᵢ and column j to the sink with capacity bⱼ. Only visible cells have a row-to-column edge. Give each such edge capacity 100,001, strictly larger than the total possible mass. Its cost is cᵢⱼ = s xᵢ yⱼ for s = +1 at the minimum and s = −1 at the maximum. Every feasible table corresponds to a saturating flow, and conversely.

The solver augments along shortest residual paths. Reverse arcs can undo previous choices. Integer capacities and bottlenecks keep all counts integral. If supply remains and the sink is unreachable, no table exists.

## Shortest paths with negative costs

Use reduced cost c(a,b) + π(a) − π(b). Initially row prices are zero. Each column price is at most every entering cost and the sink price is the smallest of these prices. All residual arcs have nonnegative reduced cost.

After Dijkstra reaches the sink, add min(distance(v), distance(sink)) to each price. An unreachable vertex receives the same increment as the sink. The triangle inequality preserves nonnegative reduced costs. Reversed path edges have zero reduced cost. The row and column certificate labels are uᵢ = −π(row i) and vⱼ = π(column j).

## Independent optimality check

The verifier checks W, its margins and its support. On each allowed cell, it checks uᵢ + vⱼ ≤ cᵢⱼ. It requires equality where Wᵢⱼ > 1. For every feasible alternative F′,

```text
Σ cᵢⱼ F′ᵢⱼ  ≥  Σ (uᵢ + vⱼ) F′ᵢⱼ  =  Σ aᵢ uᵢ + Σ bⱼ vⱼ.
```

Our residual allocation attains equality. Adding the mandatory cost Σ cᵢⱼ Mᵢⱼ gives the full signed optimum. No alternative can improve it. A small, self-contained certificate thus suffices even if the solver is untrusted.

The JSON format `same-pixels/v1` stores the decimal scale, sorted integer tick strings, integer margins, a Boolean mask, and two witnesses. The first matrix index denotes X and the second Y. Each witness holds counts, label strings u and v, the original objective `cost = T` for both sides, `numerator = N`, `radicand = D`, and an approximate r. The approximate field is checked with relative tolerance 10⁻¹⁴ in Python. Every proof inequality and objective equality is checked exactly.

## The opening example

Each listener gives ten 1s and ten 5s. If k clips have the pair (1,1), both row and column totals force the table below.

```text
          y=1    y=5
x=1        k     10−k
x=5       10−k    k
```

All four locations must remain occupied, so k runs from 1 through 9. There are 2k matching clips. After centering the scores at 3, a match contributes 4 to the cross-product sum and a mismatch contributes −4. Both centered sums of squares are 80. Therefore r = (2k − 10)/10. This explains all nine slider positions. The app computes r from the 20 observations using the general statistics routine.

## The 125-clip example

All 25 pairs appear once, leaving 20 units at every level. The 25 mandatory pairs contribute zero centered cross-product. The extra 100 observations on the diagonal contribute 20 × (4 + 1 + 0 + 1 + 4) = 200. Reversing that diagonal gives −200. Each centered sum of squares is 250, so r reaches ±0.8.

For the band excluding differences above two, the 19 mandatory points contribute 32 to the sum of squared differences. The maximum correlation puts all extra points on the diagonal, giving 1 − 32/500 = 0.936. The minimum reaches 1 − 360/500 = 0.280. Its lower-bound certificate verifies that no smaller value is possible. Allowing one more occupied corner (1, 5) changes the support and gives [−0.416, +0.896]. The two sides of every comparison still share their support.

## Resource bounds

For V vertices, E residual arcs and A augmentations, time is O(A(V² + E)) arithmetic operations, with A at most the residual observation count. Memory for the solver is O(V + E + rows × columns). The checker scans the rectangular table and its labels once per endpoint. Parsing and exporting observations are linear in their representations. The JavaScript engine caps each axis at 40 levels, so the network has at most 82 vertices.
