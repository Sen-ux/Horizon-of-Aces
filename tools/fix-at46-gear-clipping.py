#!/usr/bin/env python3
"""Use actual AT-46 rig extents for the deployed lower clipping clearance.

The common 2.4 m allowance hid 86% of each main-gear assembly's vertices,
including its tyres below 1.034 m. Measured minima of cb.distanceToPoint are
-3.841221 m for the complete main assemblies and -2.709499 m for the nose.
Rounded allowances retain at least 25 mm clearance at the lowest point.
The closed clipping planes, pivot locations, doors and rig remain unchanged.
"""
from pathlib import Path
from packed_model import PackedModel

model = PackedModel(Path(__file__).resolve().parents[1]/'assets/models/at-46/model.bin.gz')
for name, allowance in [('gear_L',3.87),('gear_R',3.87),('gear_nose',2.74)]:
    model.node(name)['extras']['cbOpen'] = allowance
model.write()
print('AT-46 deployed lower-plane offsets: main 3.87 m, nose 2.74 m; closed planes and rig preserved')
