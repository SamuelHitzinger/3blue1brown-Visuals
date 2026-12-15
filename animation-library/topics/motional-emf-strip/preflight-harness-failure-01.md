# Retained preflight harness failure

First execution of verify-proof.mjs aborted at the independent cross-product sanity check. JavaScript cross product returned [-0,.5,0]; strict deep equality against [0,.5,0] distinguishes signed zero. This is a verifier assertion issue, not a scene sign failure. Correction compares vector components with numerical tolerance. No perceptual defect discovery or gate acceptance is claimed.

Second execution reached the exact3.2s phase boundary and found the correctly created freeze label. The test incorrectly classified exact3.2s as pre-freeze due its one-sided tolerance. Changed its boundary to t>=3.2-1e-7. Scene was unchanged.
