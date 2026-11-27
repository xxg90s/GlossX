#!/bin/bash
# 双击此文件打包 DMG（结束后会暂停，避免终端一闪而过）。
cd "$(dirname "$0")/.." || exit 1
exec ./scripts/make-dmg.sh
