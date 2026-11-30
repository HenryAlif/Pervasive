#!/usr/bin/env bash
# Build the final report.
#   laporan.html  - HTML with embedded images (open in a browser, print to PDF)
#   laporan.docx  - Word document, copy-ready (pandoc)
#   laporan.pdf   - made from the HTML with Chrome headless (see render-pdf.mjs)
set -euo pipefail
cd "$(dirname "$0")"
CHAPTERS=(
  bab/00-sampul.md
  bab/00a-abstrak.md
  bab/01-pendahuluan.md
  bab/02-analisis-kebutuhan.md
  bab/03-arsitektur.md
  bab/04-hmi.md
  bab/05-implementasi.md
  bab/06-monitoring.md
  bab/07-pengujian.md
  bab/08-diskusi.md
  bab/09-kesimpulan.md
  bab/10-pustaka-kontribusi.md
)
pandoc "${CHAPTERS[@]}" -s --toc --toc-depth=2 --embed-resources --resource-path=. --css=report-style.css -o laporan.html
pandoc "${CHAPTERS[@]}" --toc --toc-depth=2 --resource-path=. -o laporan.docx
echo "built laporan.html and laporan.docx"
