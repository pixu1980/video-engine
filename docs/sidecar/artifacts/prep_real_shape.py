"""Fixture that mimics the real preprocessor module API: _ACCENTI + preprocess_italian."""
import re

_ACCENTI = {"se": "sé", "ne": "né", "unita": "unità", "perche": "perché", "cosi": "così"}
_ACCENTI_PATTERN = re.compile(r"\b(" + "|".join(_ACCENTI) + r")\b", re.IGNORECASE)


def preprocess_italian(text):
    return _ACCENTI_PATTERN.sub(lambda m: _ACCENTI.get(m.group(0).lower(), m.group(0)), text)
