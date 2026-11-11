#!/usr/bin/env bash
# Practice metal order path — mint must fail with 403.
# Live Hostinger path (session cookie): set COOKIE + BASE=https://aurixapp.de
# Node mock API path: set TOKEN + BASE=http://localhost:4000 and MODE=node
set -euo pipefail

BASE="${BASE:-https://aurixapp.de}"
MODE="${MODE:-php}"

echo "BASE=$BASE MODE=$MODE"

if [[ "$MODE" == "php" ]]; then
  COOKIE="${COOKIE:?set session cookie from browser (e.g. PHPSESSID=…)}"
  HDR=(-H "Cookie: $COOKIE" -H "Content-Type: application/json")

  echo "== create (quoted) =="
  CREATE=$(curl -sS -X POST "$BASE/auth/practice-orders.php" "${HDR[@]}" \
    -d '{"metal":"gold","fiatAmount":10,"fiatCurrency":"EUR"}')
  echo "$CREATE"
  OID=$(python3 -c "import json,sys; print(json.load(sys.stdin)['order']['id'])" <<<"$CREATE")

  echo "== pay =="
  curl -sS -X POST "$BASE/auth/practice-orders.php?action=pay&id=$OID" "${HDR[@]}" -d '{}'
  echo

  echo "== allocate (mock) =="
  curl -sS -X POST "$BASE/auth/practice-orders.php?action=allocate&id=$OID" "${HDR[@]}" -d '{}'
  echo

  echo "== mint (expect 403) =="
  CODE=$(curl -sS -o /tmp/aurix-mint.json -w "%{http_code}" \
    -X POST "$BASE/auth/practice-orders.php?action=mint&id=$OID" "${HDR[@]}" -d '{}')
  echo "HTTP $CODE"
  cat /tmp/aurix-mint.json; echo
  test "$CODE" = "403"
else
  TOKEN="${TOKEN:?set JWT}"
  AUTH="Authorization: Bearer $TOKEN"
  HDR=(-H "$AUTH" -H "Content-Type: application/json")

  echo "== create (quoted) =="
  CREATE=$(curl -sS -X POST "$BASE/orders" "${HDR[@]}" \
    -d '{"metal":"gold","fiatAmount":10,"fiatCurrency":"EUR"}')
  echo "$CREATE"
  OID=$(python3 -c "import json,sys; print(json.load(sys.stdin)['order']['id'])" <<<"$CREATE")

  echo "== pay =="
  curl -sS -X POST "$BASE/orders/$OID/pay" "${HDR[@]}"
  echo

  echo "== allocate (mock) =="
  curl -sS -X POST "$BASE/orders/$OID/allocate" "${HDR[@]}"
  echo

  echo "== mint (expect 403) =="
  CODE=$(curl -sS -o /tmp/aurix-mint.json -w "%{http_code}" \
    -X POST "$BASE/orders/$OID/mint" "${HDR[@]}")
  echo "HTTP $CODE"
  cat /tmp/aurix-mint.json; echo
  test "$CODE" = "403"

  echo "== verify price provider honesty =="
  PRICES=$(curl -sS "$BASE/market-data/prices?currency=EUR")
  echo "$PRICES"
  python3 -c "import json,sys; p=json.load(sys.stdin); assert p['liveCustody'] is False; assert p['kind'] in ['practice_indicative', 'indicative_spot']; print('Price honesty verified: kind=' + p['kind'])" <<<"$PRICES"
fi

echo "OK — practice path + mint gated"
