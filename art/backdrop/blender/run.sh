#!/bin/bash
# run.sh script.py [args]: Blender without a window, without its chatter
D="$(dirname "$0")"; f="$1"; shift; "$D/blender-4.5.9-windows-x64/blender.exe" -b --factory-startup -P "$D/$f" -- "$@" 2>&1 | grep -vE '^Fra:|^$|^Blender |Time: 00|^Read |^Info: Saved' | tail -${LINES_MAX:-60}
