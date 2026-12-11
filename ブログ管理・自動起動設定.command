#!/bin/bash
set -e
cd "$(dirname "$0")"
bash ./scripts/install-blog-admin-autostart.sh
echo
read -r -p "Enterキーで閉じます..."
