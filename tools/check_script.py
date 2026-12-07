"""
Controllo di un copione (script.txt della skill js-video) prima di generare l'audio.

Usa la stessa catena di tts_edge.py: divide il testo sui segnaposto [pausa N]
e, se c'e' un preprocessore di pronuncia (--preprocessor o variabile JSV_TTS_PREPROCESSOR,
lo stesso di tts_edge.py), passa ogni pezzo nel preprocessore.
Le sigle si confrontano con il dizionario del preprocessore (_ACRONIMI_PAROLA e, se il modulo
lo indica, il JSON in _PRONUNCE_CUSTOM_PATH); senza dizionario diventano avvisi.
Scrive accanto al copione:
  - testo-letto.txt : il testo esattamente come lo leggera' la voce
  - controllo.md    : errori (bloccanti) e avvisi, con il numero di riga

Uso:
    python tools/controlla_copione.py videos/mio-video/script.txt [--formato short] [--preprocessor mio_prep.py]

Esce con codice 1 se c'e' almeno un errore: il copione non va mandato al TTS.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import re
import sys
import warnings
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
PAROLE_AL_MINUTO = 125           # misurato su lezioni in italiano con Edge TTS a velocita' -8%
DURATE = {"lezione": (15, 25), "short": (0.5, 1.5)}  # minuti: lezione YouTube, short 9:16
FRASE_LUNGA = 35                 # parole
PAUSA = re.compile(r"\[pausa\s+(\d+(?:[.,]\d+)?)\s*s?\]", re.IGNORECASE)
# [en]...[/en]: lo legge la voce inglese di tts_edge.py, senza preprocessore: fuori dal controllo
INGLESE = re.compile(r"\[en\].*?\[/en\]", re.IGNORECASE | re.DOTALL)

VOCALI = "aeiouàèéìòù"
# articoli e preposizioni maschili -> forma elisa davanti a una sigla che si legge con vocale iniziale
ELISIONE = {"il": "l'", "del": "dell'", "al": "all'", "dal": "dall'", "nel": "nell'", "sul": "sull'"}
FEMMINILI = {"la", "della", "alla", "dalla", "nella", "sulla"}

SIGLA = re.compile(r"\b[A-Z][A-Za-z]*[A-Z][A-Za-z]*\b")  # almeno due maiuscole: ANAC, NASpI, AdE
ABBREVIAZIONE = re.compile(
    r"\b(?:art|artt|c|co|lett|cfr|ecc|ss|nn?|pag|pagg|sez|cost|cass|par|cap|cpv|sent|ord|"
    r"L|D|DL|DM|Lgs|cod|reg|dir|all|tab)\.(?=\s|$|\d)", re.IGNORECASE)
SIGLA_PUNTATA = re.compile(r"\b(?:[A-Za-z]{1,3}\.){2,}")      # D.P.R., P.A., D.Lgs.
NUMERO_ANNO = re.compile(r"\b\d{1,4}\s*/\s*\d{2,4}\b")
DECIMALE = re.compile(r"\b\d+[.,]\d+\b")
SIMBOLO = re.compile(r"[§%°º€&/=<>+*#_\[\]{}|~^@]")


def carica_preprocessore(scelto: str | None):
    """(funzione di pronuncia o None, dizionario sigla -> forma parlata o None, percorso o None)."""
    sys.path.insert(0, str(SCRIPTS))
    warnings.filterwarnings("ignore", category=SyntaxWarning)
    import tts_edge
    path = scelto if scelto is not None else tts_edge.DEFAULT_PREPROCESSOR
    if not path:
        return None, None, None
    path = Path(path)
    if not path.is_file():
        sys.exit(f"preprocessore non trovato: {path}")
    pre = tts_edge.load_preprocessor(path)
    spec = importlib.util.spec_from_file_location("controllo_preprocessor", str(path))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    if not hasattr(m, "_ACRONIMI_PAROLA"):
        return pre, None, path
    pronunce = {k.upper(): v for k, v in m._ACRONIMI_PAROLA.items()}
    custom = getattr(m, "_PRONUNCE_CUSTOM_PATH", None)
    if custom and Path(custom).exists():
        pronunce.update({k.upper(): v for k, v in json.loads(Path(custom).read_text(encoding="utf-8")).items()})
    return pre, pronunce, path


class Report:
    def __init__(self):
        self.errori: list[str] = []
        self.avvisi: list[str] = []

    def errore(self, riga, msg):
        self.errori.append(f"riga {riga}: {msg}" if riga else msg)

    def avviso(self, riga, msg):
        self.avvisi.append(f"riga {riga}: {msg}" if riga else msg)


def controlla_sorgente(righe: list[str], pronunce: dict | None, rep: Report):
    for n, riga in enumerate(righe, 1):
        s = PAUSA.sub(" ", riga).strip()
        if not s:
            continue
        if re.match(r"^(#|[-*+]\s|\d+[.)]\s|\||>|```)", s):
            rep.errore(n, "sintassi Markdown (titolo, elenco, tabella, citazione o codice): il copione e' testo semplice, verrebbe letta")
        if re.search(r"\*\*|__|\[[^\]]+\]\(", s):
            rep.errore(n, "grassetto, corsivo o link Markdown: i simboli verrebbero letti")

        for m in SIGLA_PUNTATA.finditer(s):
            rep.errore(n, f"\"{m.group(0)}\": sigla con i punti, scrivila per esteso (es. \"decreto legislativo\")")
        for m in ABBREVIAZIONE.finditer(s):
            rep.errore(n, f"\"{m.group(0)}\": abbreviazione, scrivila per esteso (articolo, comma, lettera, legge...)")
        for m in NUMERO_ANNO.finditer(s):
            rep.errore(n, f"\"{m.group(0)}\": scrivi \"numero del anno\" (es. \"241 del 1990\")")
        for m in DECIMALE.finditer(s):
            rep.errore(n, f"\"{m.group(0)}\": numero con decimali o separatore, scrivilo a parole")
        for m in re.finditer(r"\b\d{6,}\b", s):
            rep.errore(n, f"\"{m.group(0)}\": numero troppo grande per il preprocessore, scrivilo a parole")
        for m in re.finditer(r"\b\d+[A-Za-z]+\b|\b[A-Za-z]+\d+\b", s):
            rep.errore(n, f"\"{m.group(0)}\": cifre attaccate a lettere, separale o scrivile a parole")
        for m in SIMBOLO.finditer(s):
            rep.errore(n, f"simbolo \"{m.group(0)}\": scrivilo a parole")
        if "(" in s or ")" in s:
            rep.avviso(n, "parentesi: la voce non fa pausa, meglio una frase con le virgole")

        for m in SIGLA.finditer(s):
            sigla = m.group(0)
            if pronunce is None:
                rep.avviso(n, f"sigla \"{sigla}\": senza dizionario di pronuncia, ascolta come la legge la voce")
                continue
            if sigla.upper() not in pronunce:
                rep.errore(n, f"sigla \"{sigla}\" senza pronuncia nel dizionario del preprocessore")
                continue
            detta = pronunce[sigla.upper()].strip()
            vocale = detta[:1].lower() in VOCALI
            prima = s[:m.start()]
            art = re.search(r"(\b\w+)\s+$", prima)
            elisa = re.search(r"\b(\w+)['’]$", prima)
            if art and vocale and art.group(1).lower() in ELISIONE:
                a = art.group(1)
                rep.errore(n, f"\"{a} {sigla}\": si legge \"{a} {detta}\", scrivi \"{ELISIONE[a.lower()]}{sigla}\"")
            elif art and vocale and art.group(1).lower() in FEMMINILI:
                rep.avviso(n, f"\"{art.group(1)} {sigla}\": si legge \"{art.group(1)} {detta}\", valuta l'elisione")
            elif elisa and not vocale:
                rep.errore(n, f"\"{elisa.group(0)}{sigla}\": si legge \"{detta}\", qui l'elisione non va")

        for frase in re.split(r"(?<=[.!?])\s+", s):
            parole = len(frase.split())
            if parole > FRASE_LUNGA:
                rep.avviso(n, f"frase di {parole} parole: spezzala, la voce non respira (\"{frase[:60]}…\")")


def controlla_letto(pezzi: list[str], rep: Report):
    for i, testo in enumerate(pezzi, 1):
        dove = f"testo letto, pezzo {i}"
        def ctx(m):
            return testo[max(0, m.start() - 30): m.end() + 30]
        for m in re.finditer(r"\d+", testo):
            rep.errore(None, f"{dove}: cifre rimaste: \"…{ctx(m)}…\"")
        for m in re.finditer(r"\b[A-Z]{2,}\b", testo):
            rep.errore(None, f"{dove}: maiuscole rimaste (sigla non gestita?): \"…{ctx(m)}…\"")
        for m in re.finditer(r"\b[A-Za-z]{1,4}\.\s+[a-z]", testo):
            rep.errore(None, f"{dove}: abbreviazione rimasta: \"…{ctx(m)}…\"")
        for m in re.finditer(r"[§%°º€&/=<>+*#_\[\]{}|~^@()]", testo):
            rep.errore(None, f"{dove}: simbolo rimasto \"{m.group(0)}\": \"…{ctx(m)}…\"")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("copione", type=Path, help="script.txt del progetto")
    ap.add_argument("--formato", choices=DURATE, default="lezione", help="lezione (15-25 min) o short (30-90 s)")
    ap.add_argument("--preprocessor", help="modulo di pronuncia (default: variabile JSV_TTS_PREPROCESSOR, se c'e')")
    args = ap.parse_args()

    pre, pronunce, prep_path = carica_preprocessore(args.preprocessor)
    testo = args.copione.read_text(encoding="utf-8")
    testo = INGLESE.sub("", testo)
    righe = testo.splitlines()
    rep = Report()

    controlla_sorgente(righe, pronunce, rep)
    # stessa divisione di tts_edge.py: i pezzi tra un [pausa N] e l'altro
    pezzi = [p.strip() for i, p in enumerate(PAUSA.split(testo)) if i % 2 == 0 and p.strip()]
    if pre:
        letti = [pre(p) for p in pezzi]
        controlla_letto(letti, rep)  # cifre e sigle rimaste = il preprocessore non le ha gestite
    else:
        letti = pezzi  # senza preprocessore la voce legge il testo cosi' com'e'

    parole = len(PAUSA.sub(" ", testo).split())
    minuti = parole / PAROLE_AL_MINUTO
    lo, hi = DURATE[args.formato]
    if not lo <= minuti <= hi:
        rep.avviso(None, f"durata stimata {minuti * 60:.0f} s, fuori dai {lo * 60:.0f}-{hi * 60:.0f} s del formato {args.formato}")

    cartella = args.copione.parent
    (cartella / "testo-letto.txt").write_text("\n\n[pausa]\n\n".join(letti) + "\n", encoding="utf-8")

    sigle = sorted({m.group(0) for r in righe for m in SIGLA.finditer(r)})
    esito = "DA CORREGGERE" if rep.errori else "PRONTO PER L'AUDIO"
    out = [f"# Controllo copione · {args.copione}", "",
           f"**Esito: {esito}** · {len(rep.errori)} errori · {len(rep.avvisi)} avvisi", "",
           f"- parole: {parole} · durata stimata: {minuti:.0f} min (a {PAROLE_AL_MINUTO} parole al minuto)",
           f"- pezzi separati da [pausa]: {len(pezzi)}",
           f"- sigle: {', '.join(f'{s} → {(pronunce or {}).get(s.upper(), '???')}' for s in sigle) or 'nessuna'}",
           f"- preprocessore: {prep_path or 'nessuno'}",
           "- testo come lo leggerà la voce: testo-letto.txt", ""]
    out += ["## Errori (bloccanti)", ""] + ([f"- {e}" for e in rep.errori] or ["nessuno"]) + [""]
    out += ["## Avvisi", ""] + ([f"- {a}" for a in rep.avvisi] or ["nessuno"]) + [""]
    (cartella / "controllo.md").write_text("\n".join(out), encoding="utf-8")

    print("\n".join(out))
    return 1 if rep.errori else 0


if __name__ == "__main__":
    raise SystemExit(main())
