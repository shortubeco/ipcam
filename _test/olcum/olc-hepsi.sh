#!/bin/bash
# Kullanım: olc-hepsi.sh cikti.jsonl [oynatma hızı, ör. 0.25] [klip listesi]  — tüm klipleri 10.luk gruplar hâlinde ölçer
cd "$(dirname "$0")"; CIKTI=$1; HIZ=${2:-1}; LISTE=${3:-klipler.txt}; : > $CIKTI
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
[ -s $LISTE ] || { echo "$LISTE yok"; exit 1; }
split -l 10 -d $LISTE grup-
for g in grup-*; do
  liste=$(sed "s/.*/'&'/" $g | paste -sd,)
  sed "s#__ADLAR__#[$liste]#; s#__HIZ__#$HIZ#" olc-sablon.js > olc-grup.js
  PORT=9337 timeout 2400 node calistir.mjs "$CH" "$(pwd)/profil-olc" "http://127.0.0.1:8123/" olc-grup.js >> $CIKTI
  echo "$g bitti: $(grep -c '^{' $CIKTI) klip"
done
rm -f grup-*
