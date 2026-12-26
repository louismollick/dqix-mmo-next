#!/bin/bash
# Inside the offline reference container, in its private /tmp.
set -euo pipefail
echo "3ab34ba6cc009566245025c1dd94bf449b6a1b416d24387cb42e183c78e38896  /source.tar.gz" | sha256sum -c
echo "c7c3014c237900c8281289b8bc76a781969b6278  /rom.nds" | sha1sum -c
tar xzf /source.tar.gz --strip-components=1 desmume-0.9.11/src
# C++11 treats the adjacent macro name as a literal suffix.
sed -i "s/\"__VA_ARGS__/\" __VA_ARGS__/g" src/wifi.cpp
mkdir build
make -s -j4 -C build -f /reference/Makefile
