#!/bin/sh
# Đóng gói game thành BatGa.exe cho Windows (chạy được trên Linux/macOS có cài Go).
# Kết quả được chép vào bat-ga/tai-ve/ để tải về từ trang web.
set -e
cd "$(dirname "$0")"
rm -rf game && mkdir game
cp ../../bat-ga/index.html ../../bat-ga/style.css ../../bat-ga/manifest.json ../../bat-ga/*.png game/
for f in sprites scene audio game; do cp ../../bat-ga/$f.js game/; done
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o BatGa.exe .
rm -rf game
mkdir -p ../../bat-ga/tai-ve
mv BatGa.exe ../../bat-ga/tai-ve/BatGa.exe
ls -la ../../bat-ga/tai-ve/BatGa.exe
