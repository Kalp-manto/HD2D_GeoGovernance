"""Shared output-path helpers (no project-specific absolute paths)."""
from __future__ import annotations

import os

CATEGORY_DIR = {
    'tex': 'tex',
    'sprite': 'sprite',
    'scene': 'scene',
    'ui': 'ui',
    'observe': 'observe',
    'data': 'data',
    'idle': os.path.join('sprite', 'idle'),
}


def asset_path(root, category, name, ext='png'):
    sub = CATEGORY_DIR.get(category, category)
    return os.path.join(root, sub, name + '.' + ext)
