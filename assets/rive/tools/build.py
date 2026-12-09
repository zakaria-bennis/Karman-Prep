"""python3 assets/rive/tools/build.py <option folder> [...]: see rivekit.py."""

import runpy
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

for folder in sys.argv[1:]:
    runpy.run_path(str(Path(folder) / "motion.py"), init_globals={"FOLDER": folder})
