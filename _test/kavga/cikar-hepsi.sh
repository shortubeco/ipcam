#!/bin/bash
# Kullanım: cikar-hepsi.sh <liste: her satırda "ad url"> <çıktı.jsonl>  — 10'luk gruplar hâlinde iskelet çıkarır (çıktıya ekler)
cd "$(dirname "$0")"; LISTE=$1; CIKTI=$2
[ -n "$MODEL" ] || { echo "MODEL verilmedi"; exit 1; }
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
split -l 10 -d "$LISTE" grup-
for g in grup-*; do
  liste=$(awk '{printf "%s[\"%s\",\"%s\"]", (NR>1?",":""), $1, $2}' $g)
  sed "s#__KLIPLER__#[$liste]#; s#__MODEL__#${MODEL:-}#" cikar-sablon.js > cikar-grup.js
  PORT=9338 timeout 3600 node ../olcum/calistir.mjs "$CH" "$(pwd)/profil" "http://127.0.0.1:8123/" cikar-grup.js | grep '^{"ad"' >> "$CIKTI"
  echo "$g bitti: $(wc -l < "$CIKTI") klip"
done
rm -f grup-*
