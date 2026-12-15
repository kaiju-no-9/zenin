#!/bin/sh
set -eu
cd "$(dirname "$0")/../native/ZeninHelper"
swift build -c release
printf 'Built native helper at %s\n' "$(pwd)/.build/release/zenin-helper"
