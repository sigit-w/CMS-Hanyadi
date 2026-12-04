#!/usr/bin/env python3
"""Parse OpenAPI YAML and verify every bimbelRouter route+method exists."""
import pathlib
import re
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
SPEC = ROOT / "backend-agent" / "openapi" / "openapi.yaml"
ROUTES = ROOT / "backend-agent" / "src" / "bimbelRoutes.js"


def main() -> int:
    spec = yaml.safe_load(SPEC.read_text())
    paths = spec.get("paths", {})
    source = ROUTES.read_text()
    routes = re.findall(
        r"bimbelRouter\.(get|post|put|patch|delete)\('([^']+)'", source
    )
    missing = []
    for method, path in routes:
        openapi_path = "/api/v1" + re.sub(r":([A-Za-z0-9_]+)", r"{\1}", path)
        if openapi_path not in paths or method not in paths[openapi_path]:
            missing.append((method.upper(), openapi_path))

    print(f"OpenAPI parse PASS; paths {len(paths)}")
    print(f"Bimbel route+method inspected: {len(routes)}")
    if missing:
        print("MISSING:")
        for method, path in missing:
            print(f"  {method} {path}")
        return 1
    print("Bimbel route parity PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
