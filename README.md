ENE EME LAB — interactive studio gallery

What this is

This is a small three.js-based viewer that arranges multiple 3D models in a studio-style circular composition with a centered title. It uses the EXR/HDR environment maps included in the project for realistic lighting.

Files changed/added

- `index.html` — HTML; adds a centered title overlay and includes three.js and loaders.
- `main.js` — Scene, model loader, circular layout, interactions and simple transitions.
- `style.css` — White studio background and centered title styling.

How to add your models

1. Create a `models/` folder next to `index.html` (optional). The viewer loads the file names listed in `main.js`.
2. Edit the `modelUrls` array near the top of `main.js` and add the filenames of your glTF/glb models, relative to the page (e.g. `models/myModel.glb`). Example:

   const modelUrls = [
     'models/object1.glb',
     'models/object2.glb',
     'models/object3.glb'
   ];

3. Supported formats: the current setup uses `GLTFLoader` (glTF / .glb / .gltf). You can extend it to support OBJ/FBX by adding the appropriate loaders.

Environment maps

Environment maps have been removed to simplify assets. Scenes now rely on configured lights only. The previous `university_workshop_4k.exr` and `the_sky_is_on_fire_2k.hdr` are no longer used.

Run locally

You can open `index.html` directly in a browser that allows loading local files, but it's best to run a local static server. From the project folder:

For Python 3:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

Notes & tips

- If models appear too big/small, tweak `container.scale.set(...)` in `main.js`.
- If your models need DRACO compression decoding, add `DRACOLoader` and set it on the `GLTFLoader`.
- To re-center the title or change typography, edit `style.css` (`.center-title`, `.center-subtitle`).

If you want, tell me the exact filenames of your model files (or drop them into the workspace) and I will prefill `modelUrls` for you and fine-tune positions and scales so the composition matches the provided image more closely.