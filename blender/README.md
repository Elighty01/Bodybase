# How the 3D models were made

These are the scripts as they were run, kept for reference. You do not need them to run or edit the app. The paths at the top of `raw.py`, `enc.py` and `cover.py` point at the machine they were written on, and the source meshes are not included: download BodyParts3D and the Human Reference Atlas female organ set first (links in `LICENSES.md`).

They need Python 3.11 or newer with `bpy` (Blender as a module), `numpy`, `scipy`, `scikit-image`, `opencv-python` and `meshoptimizer`.

Order: `register.py`, `ear.py`, `detail.py`, `micro.py`, `analog.py`, then `all.sh`, which runs `geom.py`, `ao.py`, `skinfix.py`, `skin2.py`, `eyes2.py`, `fine.py`, `addon.py`, `props.py`, `export_all.py` and `depth.py`. Then `tools/content.py`, and `cover.py` for the course covers.

- `register.py` brings the source body sets into one pose and one scale.
- `geom.py`, `fibre.py` clean and simplify each part, and work out which way muscle fibres run.
- `sub.py` rounds coarse surfaces (Loop subdivision) and simplifies them again without losing painted detail.
- `ao.py`, `skinfix.py` bake soft shadowing in Blender Cycles.
- `skin2.py`, `eyes2.py`, `fine.py` make the skin, nails, hair, the fat layer and the irises.
- `props.py` models the medical objects in the real cases, such as a pacemaker or an artificial hip.
- `addon.py`, `ear.py`, `micro.py`, `analog.py`, `detail.py` model the nerves, ear, microscopic scenes, everyday objects and close-ups.
- `export_all.py`, `enc.py` pack everything into the small `.bin` files the app streams.
- `cover.py` path-traced the first course covers. Most of the present ones are pictures taken in the app itself.
