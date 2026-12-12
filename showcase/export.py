"""Run from the repository root: .venv/bin/python showcase/export.py"""
import sys
from pathlib import Path
import numpy as np
import pandas as pd

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
import core

out = here / 'public'
# Observe the original loop without changing its RNG, equations or return value.
fn = core.lagrangian_accumulation_field.__wrapped__
lines = Path(core.__file__).read_text().splitlines()
checkpoint = next(i for i, s in enumerate(lines, 1) if 'iy = np.clip(np.round(py)' in s)
finish = next(i for i, s in enumerate(lines, 1) if 'density = np.zeros' in s)
frames = []


def capture(frame, event, arg):
    if frame.f_code is not fn.__code__:
        return None
    if event == 'line' and frame.f_lineno in (checkpoint, finish):
        state = frame.f_locals
        if frame.f_lineno == finish or state['_'] % 5 == 0:
            lon = (state['px'] + .5) % 360 / 360
            lat = (state['py'] + .5) / 180
            frames.append(np.rint(np.column_stack((lon, lat)) * 65535).astype('<u2'))
    return capture


sys.settrace(capture)
try:
    data = core.load_data()
finally:
    sys.settrace(None)
assert np.shape(frames) == (74, 80000, 2)
np.array(frames).tofile(out / 'tracks.bin')
pred = core.out_of_fold(data, core.repeated_folds(data, repeats=1)[0], core.predict_baseline)
data['estimate'] = np.maximum(0, 10**pred - core.OFFSET_C)
data['date'] = data.date.dt.strftime('%Y-%m-%d')
cols = ['lon', 'lat', 'date', 'ocean', 'method', 'mesh', 'depth', 'conc', 'estimate', 'organization']
data[cols].to_json(out / 'samples.json', orient='values', double_precision=7)
pd.read_csv(core.DRIFTER_DATA)[['lon','lat','u','v']].to_json(here / 'flow.json', orient='values')
print(data[cols].head(), data.shape, data[cols].isna().sum())
