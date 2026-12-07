"""Check the dependencies of the js-video skill and print the commands for the missing ones.

usage: python -I check_deps.py
"""
import importlib.util
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
SKILL = Path(__file__).resolve().parent.parent
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")


def ok(name, good, hint=""):
    print(f"  [{'OK' if good else '!!'}] {name}" + ("" if good else f"   ->  {hint}"))
    return good


def main():
    allok = True
    print("js-video dependencies:")
    node = shutil.which("node")
    allok &= ok("node", bool(node), "install Node.js LTS (winget install OpenJS.NodeJS.LTS)")
    try:
        from jsv_common import find_bin
        ff = find_bin("ffmpeg")
        find_bin("ffprobe")
        allok &= ok(f"ffmpeg ({ff})", True)
    except SystemExit:
        allok &= ok("ffmpeg/ffprobe", False, "winget install Gyan.FFmpeg  (then reopen the terminal)")
    pw = (SKILL / "node_modules" / "playwright").exists()
    allok &= ok("playwright (npm)", pw, f'cd "{SKILL}" && npm install')
    if pw and node:
        r = subprocess.run([node, "-e", "import('playwright').then(p=>{const e=p.chromium.executablePath();console.log(require('fs').existsSync(e)?'yes':'no')})"],
                           cwd=str(SKILL), capture_output=True, text=True)
        if "yes" in r.stdout:
            ok("chromium for playwright", True)
        else:
            edge = any(Path(p).exists() for p in (r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                                                  r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
                                                  r"C:\Program Files\Google\Chrome\Application\chrome.exe"))
            allok &= ok("browser for rendering" + (" (Edge/Chrome installed: used as fallback)" if edge else ""), edge,
                        f'cd "{SKILL}" && npx playwright install chromium')
    allok &= ok("edge-tts (free TTS voice)", importlib.util.find_spec("edge_tts") is not None, "python -m pip install edge-tts")
    allok &= ok("faster-whisper (audio transcription)", importlib.util.find_spec("faster_whisper") is not None, "python -m pip install faster-whisper")
    print("Everything is ready." if allok else "Install the entries marked [!!].")
    sys.exit(0 if allok else 1)


if __name__ == "__main__":
    main()
