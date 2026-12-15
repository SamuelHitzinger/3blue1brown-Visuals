# Algorithm sources

- Princeton Algorithms, Sedgewick and Wayne, [Merge class](https://algs4.cs.princeton.edu/code/javadoc/edu/princeton/cs/algs4/Merge.html): top-down recursive mergesort is stable.
- Princeton COS 226, [Mergesort lecture](https://www.cs.princeton.edu/courses/archive/fall24/cos226/lectures/22Mergesort.pdf): merge chooses from the left subarray when keys are equal, preserving relative order. Search-index text inspected 2026-10-10; direct PDF fetch returned 403.
- Princeton [Mergesort study guide](https://www.cs.princeton.edu/courses/archive/fall20/cos226/lectures/study/22Mergesort.html): recursively sort left half, sort right half, merge. Search-index text inspected.

Authored correctness argument: because each remaining run is sorted, its head is a lower bound for every buried item in that run. The smaller head is therefore a minimum over all remaining items. Appending it preserves a sorted output prefix. For a contiguous split, every left-run identity originally preceded every right-run identity; choosing the left head on equality preserves this cross-run order. The proof uses p2 before p5 for equal key 5. This is a concrete trace plus stated invariant, not a claim that a few samples constitute a universal algorithm proof. Complexity intentionally omitted.
