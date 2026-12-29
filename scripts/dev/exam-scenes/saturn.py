"""Saturn's day half: the snowfield it is seen from. Run from the repository: python3 scripts/dev/exam-scenes/saturn.py"""
from pathlib import Path

from plates import cut

if __name__ == "__main__":
    cut("snowfield", "saturn", top=0.24, foot=0.70)
    # only the day half stands on it
    for name in ("night", "night-small"):
        Path(f"public/exam-scenes/saturn/{name}.webp").unlink()
