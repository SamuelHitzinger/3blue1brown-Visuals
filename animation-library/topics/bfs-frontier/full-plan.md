# Full BFS lesson plan — written before scene.js

Accepted proof: d386b11848dba5e1d238ab998900acc96205e2ec9f3826fc6d877a62bf435264; parent independent gate reviews/bfs-proof-v7-r0-accepted.json read in full. Original proof and its receipts remain unchanged. Exact v7 skill hashes rechecked; same unchanged native animlib compiler/runtime and canonical host. Full candidate requires fresh checks, current-source captures, personal all-image receipt and independent full gate.

Length78 seconds, silent native live scene. Entry is empty dark canvas with explicit height8 camera at origin. Reuse the accepted fixed six-node/seven-edge geometry and stable node/edge identities. No graph resets. Thin gray undirected graph; blue seen rings and saved parent arrows; violet frontier; orange candidate edge traversals and rejection; teal recovered shortest route. Earlier visual concern about column membership is addressed by teaching blue seen versus gray unseen before any layer2 label appears. Parenthood is introduced on the actual a→S arrow and its local equation; blue arrows are saved-parent pointers, not directions on the underlying graph.

## Causal timing

| Time | Visible operation and local meaning |
|---|---|
|0–1|Empty entry then establish same graph.|
|1–6|Compare the short a-c and longer b-c drawings: both are single highlighted edges, each locally marked1. Explain unweighted edge count, not drawing length. No pulse time is called a cost.|
|6–10|Mark S seen and current frontier, each with a local label/leader. Gray vertices are not yet seen. Zero-edge layer contains only S.|
|10–11.4|Scan S-a, record a seen and parent(a)=S.|
|12.4–13.8|Scan S-b, record b seen. All outgoing edges of S now scanned; hold the complete result.|
|15–22|Move frontier role to the same a,b pair. Both are all possible one-edge endpoints. t remains gray and explicitly not reached; local lower bound says at least2. This bound follows from the visibly exhausted zero-edge expansion, not an unsupported shortest-path slogan.|
|22–24|Scan a-S and reject old seen S.|
|24–26|Scan a-c, record c once, parent c=a, distance2.|
|26–29|Hold first c discovery and saved parent.|
|29–31|Scan b-S and reject old S.|
|31–33|Scan b-c, then reject duplicate; same c and parent a persist.|
|33–37|Hold duplicate/c parent operation. Orange note and blue parent equation co-visible with same referent.|
|37–39|Remove duplicate operation and scan b-t. Discover t only after shorter layers and earlier offers; record parent t=b.|
|39–43|All a,b adjacency entries have been examined. Their newly seen neighbors are c,t; frontier advances only after completing the whole prior layer.|
|43–45|c,t become next frontier. d remains gray, hence cannot be reached in0,1,2 edges: local lower bound3.|
|45–47|Traverse c-d. Record d with parent c and distance3. This supplies the matching three-edge construction to the lower bound.|
|48–51|Traverse t-d, reject duplicate without changing d parent. This reinforcing duplicate does not invent new nodes.|
|51–53|Clear frontier/rejection role and locally introduce following saved parents.|
|53–55|Trace t→b along its actual saved parent link.|
|55.5–57.5|Trace b→S. Earn the two-edge expression from the two retained links.|
|57.5–60|Hold the completed teal path.|
|60–67.5|Trace the alternative S-a-c-d-t edge by edge with local counts1,2,3,4. Same graph/parent identity; candidate traversal never changes discovery parents.|
|67.5–78|Retain both finite routes, explicit four-edge alternative and two-edge recovered path. Local fewest-edges cue belongs to teal route. No uniqueness, weighted-cost, or complexity claim.|

## Independent expectations and visible semantics

Use the original task edge set, not source literals, to enumerate exact-k-edge reachable sets and obtain first-arrival distances S0,a1,b1,c2,t2,d3. Valid parent sets: a:S,b:S,c:a or b,t:b,d:c or t. Chosen first discoveries: a at11.4 fromS; b13.8 fromS; c26 froma; t39 fromb; d47 fromc. At33–37 there is one c and its parent remainsa; at50–51 d keepsc. Subject checks must identify actual edge/arrow endpoints from native finite geometry, reject extra vertices/edges, and prove c/t/d discovery ordering against independent distance classes.

Exhaustion event expectations: both S adjacency entries scanned before the at-least2 claim at18; a:[S,c] and b:[S,c,t] all scanned before frontier2 at43 and the at-least3 claim. At any lower-bound assertion, independently computed reached set of smaller lengths excludes the indicated target. There must be no fractional edge-count claim during pulses: final numeric statements are created only when scans settle. Counter labels on the alternative are integers after completed individual edges; no equation changes through overlaid glyph layers.

Exit: same fixed graph with all six seen, discovery parents a←S,b←S,c←a,t←b,d←c. Teal path S-b-t has two real edges. Orange alternative S-a-c-d-t has four real edges; local per-edge ordinals and final path expression agree. All text stays outside native controls. Closest glyph/stroke and interlabel approaches will be measured at intermediate native states, but those checks do not constitute visual acceptance.
