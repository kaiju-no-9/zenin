#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
package="$root/native/ZeninHelper"
output="$root/dist/helper-release"
cd "$package"
swift build -c release --arch arm64 --arch x86_64
bin=$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)
lipo -verify_arch arm64 x86_64 "$bin/zenin-helper"
mkdir -p "$output"
cp "$bin/zenin-helper" "$output/zenin-helper-macos-universal"
(cd "$output" && shasum -a 256 zenin-helper-macos-universal > SHA256SUMS)
{
  printf 'Source commit: '
  git -C "$root" rev-parse HEAD
  swift --version
  xcodebuild -version
} > "$output/BUILD-INFO.txt"
printf 'Release files written to %s\n' "$output"
