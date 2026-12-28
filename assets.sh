#!/bin/bash
# The scans, all CC0. Bigger ones for what stands near the eye.
set -e
python dev/places/assets.py 2k japanese_zelkova_bark mossy_rock leafy_grass grass_medium_01 grass_medium_02 grass_bermuda_01 \
  flower_ursinia dandelion_01 tree_small_02 kloppenheim_06_puresky red_laterite_soil_stones red_dirt_mud_01 \
  island_tree_01 island_tree_02 namaqualand_boulder_03 namaqualand_boulder_05
if [ ! -d assets/LeafSet014 ]; then
  mkdir -p assets/LeafSet014 && curl -sSL --retry 6 --retry-all-errors --connect-timeout 30 -o l.zip "https://ambientcg.com/get?file=LeafSet014_2K-JPG.zip" && unzip -oq l.zip -d assets/LeafSet014 && rm l.zip
fi
