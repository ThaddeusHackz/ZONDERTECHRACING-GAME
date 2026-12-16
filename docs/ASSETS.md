# Car models and licensing

zondatec.com sells physical car products; it does not publish downloadable 3D models, and its designs/brands are their property. Real-brand cars need a licence from the manufacturer.

Legit sources:
- Sketchfab (filter: downloadable, CC-BY / CC0)
- Poly Haven (CC0 HDRIs, textures)
- Quaternius / Kenney (CC0 vehicles)
- Commission original designs (fictional brands avoid licensing entirely) - see `prompts/` for AI concept prompts

Pipeline: Blender -> glTF 2.0 -> `gltf-transform optimize --compress draco --texture-compress ktx2`.
