"""From repository root: .venv/bin/python showcase/export.py"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
import core

out = here / 'public'


def tree(node):
    if 'leaf_value' in node:
        return node['leaf_value']
    assert node['decision_type'] == '<='
    return [node['split_feature'], node['threshold'], tree(node['left_child']), tree(node['right_child'])]


def forest(model):
    return [tree(t['tree_structure']) for t in model.booster_.dump_model()['tree_info']]


def fit(train, test):
    # experiments_v2.censored_fold: the classifier sees all rows; the level model sees positives.
    x, xt, names = core.design_matrices(train, test, core.PROTOCOL_FEATURES)
    classifier = LGBMClassifier(n_estimators=150, max_depth=3, num_leaves=7, min_child_samples=30,
                                learning_rate=.05, random_state=core.SEED, n_jobs=4, verbose=-1)
    classifier.fit(x, (train.conc > 0).astype(int))
    detected = train[train.conc > 0].assign(y=lambda t: np.log10(t.conc))
    beta = core.within_study_slope(detected)
    x, xp, level_names = core.design_matrices(detected, test, core.PROTOCOL_FEATURES)
    assert level_names == names
    reg = LGBMRegressor(**core.SHALLOW, learning_rate=.05, random_state=core.SEED, n_jobs=4,
                         verbose=-1, objective='huber', monotone_constraints=[-1 if n == 'log_mesh' else 0 for n in names])
    reg.fit(x, detected.y.to_numpy() - core.transport_offset(detected, beta))
    log_level = reg.predict(xp) + core.transport_offset(test, beta)
    np.testing.assert_allclose(log_level, core.predict_within_between_physics(detected, test), atol=1e-9)
    return classifier.predict_proba(xt)[:, 1], log_level, dict(beta=beta, names=names,
                                                              detector=forest(classifier), level=forest(reg))


data = core.load_data()
folds = core.repeated_folds(data, repeats=1)[0]
data['estimate'] = np.maximum(0, 10**core.out_of_fold(data, folds, core.predict_baseline) - core.OFFSET_C)
for tr, te in folds:
    p, level, _ = fit(data.iloc[tr], data.iloc[te])
    data.loc[te, 'probability'] = p
    data.loc[te, 'conditional'] = 10**level

test = data.dropna(subset=['depth', 'mesh']).groupby('method_family').sample(8, random_state=0)
p, level, model = fit(data, test)
model['fixtures'] = [[r.method_family, r.mesh, r.depth, r.lag_acc, prob, log]
                     for r, prob, log in zip(test.itertuples(), p, level)]
(out / 'physics.json').write_text(json.dumps(model, separators=(',', ':')))
data['date'] = data.date.dt.strftime('%Y-%m-%d')
data['fix'] = data.doi.isin(core.UNIT_FIXES)
cols = ['lon', 'lat', 'date', 'ocean', 'method', 'mesh', 'depth', 'conc', 'estimate', 'organization',
        'method_family', 'lag_acc', 'probability', 'conditional', 'fix']
data[cols].to_json(out / 'samples.json', orient='values', double_precision=12)
flow = pd.read_csv(core.DRIFTER_DATA)[['lon', 'lat', 'u', 'v']]
flow.to_json(here / 'flow.json', orient='values')
y, x, density, _ = core.lagrangian_accumulation_field()
grid = np.zeros((180, 360, 4), dtype='<f4')
grid[y, x, 3] = 1
grid[:, :, 2] = density
grid[np.rint(flow.lat + 89.5).astype(int), np.rint(flow.lon + 179.5).astype(int) % 360, :2] = flow[['u', 'v']]
grid.tofile(out / 'ocean.bin')
print(model['names'], model['beta'], data['fix'].sum(), len(data))
