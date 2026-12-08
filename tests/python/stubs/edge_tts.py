"""A stub that proves an import happened, then refuses to be a stub (privacy F3.4).

A module on `PYTHONPATH` that raises on import proves the import never happens. The sentinel matters more than the
raise: a failing run must be able to say *"the module was imported"* instead of *"the child exited nonzero"*, which
is a message that names the cause.
"""
import os
from pathlib import Path

sentinel = os.environ.get("JSV_STUB_SENTINEL")

if sentinel:
    Path(sentinel).write_text("edge_tts was imported\n", encoding="utf-8")

raise ImportError("edge_tts stub: this module must not be imported when --offline is set")
