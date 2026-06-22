"""Run Hermes CLI via Python when hermes.exe is blocked by Windows App Control."""
from __future__ import annotations

import sys

from hermes_cli.main import main


if __name__ == "__main__":
    sys.argv = ["hermes", *sys.argv[1:]]
    main()
