# 3D anatomy models

`anatomy-female-v1.glb` and `anatomy-male-v1.glb` are adapted from human-muscle-rig v1.2.0
(https://github.com/robin38n/human-muscle-rig).

human-muscle-rig © 2026 Robin Neubauer, licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Adapted from BodyParts3D,
© The Database Center for Life Science licensed under CC Attribution 4.0 International
(https://dbarchive.biosciencedbc.jp/en/bodyparts3d/).

## Changes made

Split into one mesh per FitWizard muscle (the rectus abdominis cut into three segments),
removed the skeleton, animations and colour texture, and quantized the vertices.
Rebuild with `scripts/build-anatomy-models.mjs`.

## Source files

| File | SHA-256 |
|---|---|
| human-muscle-rig.female.glb | `379bb168beef3d7d92a5a319f691c2b7c2d728c1cbce115a403fcd7ec4b1ccd5` |
| human-muscle-rig.male.glb | `153b1d1e01ecb675864fc382cf38f29dafea8d8239dea33c9a94ce5280373dff` |
