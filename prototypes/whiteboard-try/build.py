"""One page from its three parts, ready to open or publish."""
from pathlib import Path
here = Path(__file__).parent
page = (here / "page.html").read_text()
page = page.replace("/*ENGINE*/", (here / "engine.js").read_text()).replace("/*BOARD*/", "\n" + (here / "board.js").read_text())
(here / "index.html").write_text(page)
