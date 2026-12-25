# Car models and licensing

> **Licensing warning (real-brand vehicles).** The fleet uses real manufacturer and brand names, including Chery, Haval, GWM, Dongfeng, Sinotruk, Foton, Forland, Yutong, LiuGong, Shantui and iCAUR. The current meshes are procedural placeholders that loosely resemble these vehicle types. They are not licensed reproductions and must not be presented as official product models. Before any public release, either obtain written licences for the brands and designs, or rename the vehicles to fictional names and use original models. This is a project risk to review. It is not legal advice.

zondatec.com sells physical car products; it does not publish downloadable 3D models, and its designs and brands are its property. Real-brand cars need a licence from the manufacturer. Do not scrape or extract 3D models from dealership, manufacturer or retailer pages.

Legit sources:
- Sketchfab (filter: downloadable, CC-BY / CC0)
- Poly Haven (CC0 HDRIs, textures)
- Quaternius / Kenney (CC0 vehicles)
- Commission original designs (fictional brands avoid licensing entirely) - see `prompts/` for AI concept prompts

Pipeline: Blender -> glTF 2.0 -> `gltf-transform optimize --compress draco --texture-compress ktx2`.

Every vehicle's `model` is `null` until a licensed asset is supplied. Record the model's source, licence, attribution requirements and approval alongside it.
