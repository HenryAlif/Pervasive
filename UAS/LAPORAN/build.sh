#!/usr/bin/env bash
# Build the final report: concatenate chapters in order, then convert to HTML.
# PDF needs a LaTeX engine (not installed here); HTML opens in a browser and
# can be printed to PDF from there.
set -euo pipefail
cd "$(dirname "$0")"
pandoc bab/00-sampul.md bab/01-pendahuluan.md bab/02-analisis-kebutuhan.md \
  bab/03-arsitektur.md bab/04-hmi.md bab/05-implementasi.md bab/06-monitoring.md \
  bab/07-pengujian.md bab/08-diskusi.md bab/09-kesimpulan.md bab/10-pustaka-kontribusi.md \
  -s --toc --toc-depth=2 --embed-resources --resource-path=. -o laporan.html
echo "built laporan.html"
