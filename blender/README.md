# How the 3D models were made

These are the scripts as they were run, kept for reference. You do not need them to run or edit the app. The paths at the top of `raw.py`, `enc.py` and `cover.py` point at the machine they were written on, and the source meshes are not included: download BodyParts3D and the Human Reference Atlas female organ set first (links in `LICENSES.md`).

They need Python 3.11 or newer with `bpy` (Blender as a module), `numpy`, `scipy`, `scikit-image`, `opencv-python` and `meshoptimizer`.

Order: `register.py`, `geom.py`, `ao.py`, `skinfix.py`, `addon.py`, `ear.py`, `detail.py`, `micro.py`, `analog.py`, `export_all.py`, `depth.py`. Then `tools/content.py`, and `cover.py` for the course covers.

- `register.py` brings the source body sets into one pose and one scale.
- `geom.py`, `fibre.py` clean and simplify each part, and work out which way muscle fibres run.
- `ao.py`, `skinfix.py` bake soft shadowing in Blender Cycles.
- `addon.py`, `ear.py`, `micro.py`, `analog.py`, `detail.py` model the nerves, ear, microscopic scenes, everyday objects and close-ups.
- `export_all.py`, `enc.py` pack everything into the small `.bin` files the app streams.
- `cover.py` path-traces the course covers.
