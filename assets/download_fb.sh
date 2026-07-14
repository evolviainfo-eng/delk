#!/bin/bash
# DELK Detailing — FB timeline photos (apify/facebook-photos-scraper, run yYQ8vVV61gzppIiN2, 2026-07-14)
mkdir -p img/raw
i=1
while IFS= read -r url; do
  curl -sL "$url" -o "img/raw/fb_$(printf %02d $i).jpg" &
  i=$((i+1))
done < fb_urls.txt
wait
