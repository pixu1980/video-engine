"""Estrae la colonna "Voce" dalla tabella delle battute di copione.md e scrive script.txt per tts_edge.py.

Uso: python -I tools/copione_a_script.py <cartella-progetto> [--pausa-quiz 10] [--domande 26,28,30,32,34]
Una battuta = un paragrafo (riga vuota = pausa più lunga). Dopo le battute-domanda aggiunge [pausa N] (countdown).
"""
import argparse
import re
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("progetto")
ap.add_argument("--pausa-quiz", type=int, default=10)
ap.add_argument("--domande", default="")
a = ap.parse_args()

proj = Path(a.progetto)
domande = {int(x) for x in a.domande.split(",") if x.strip()}
righe = (proj / "copione.md").read_text(encoding="utf-8").splitlines()
battute = []
for r in righe:
    m = re.match(r"^\|\s*(\d+)\s*\|(.+?)\|", r)
    if m:
        n, voce = int(m.group(1)), m.group(2).strip()
        battute.append((n, voce))

out = []
for n, voce in battute:
    out.append(voce)
    if n in domande:
        out.append(f"[pausa {a.pausa_quiz}]")
(proj / "script.txt").write_text("\n\n".join(out) + "\n", encoding="utf-8")
print(f"{len(battute)} battute -> {proj / 'script.txt'} ({sum(len(v.split()) for _, v in battute)} parole, {len(domande)} pause quiz)")
