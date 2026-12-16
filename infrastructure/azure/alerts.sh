#!/usr/bin/env bash
# Azure Monitor alerts for ChurchOS. Emails the Super Admins when the
# platform itself has a problem (the API's own alerts cover errors inside
# the app). Safe to re-run: existing alerts are updated, not duplicated.
#
# Run in Azure Cloud Shell (Bash), from the repo root:
#   bash infrastructure/azure/alerts.sh
#
# What it sets up:
#   - API returning server errors (more than 5 in 15 minutes)
#   - API or website container restarting repeatedly
#   - Database not responding
#   - Database storage over 80% full
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RG="${RESOURCE_GROUP:-rg-churchos-prod}"
ALERT_EMAILS="${ALERT_EMAILS:-samuel.afeni@rccgcarlisle.org,christabel.afeni@rccgcarlisle.org,samuel.ejeh@rccgcarlisle.org}"
GROUP="ag-$PREFIX-alerts"

az account set --subscription "$SUBSCRIPTION_ID"

echo "==> Who gets the emails"
ACTIONS=()
i=0
IFS=',' read -ra EMAILS <<< "$ALERT_EMAILS"
for e in "${EMAILS[@]}"; do
  i=$((i + 1))
  ACTIONS+=(--action email "person$i" "$e")
done
az monitor action-group create -g "$RG" -n "$GROUP" --short-name "${PREFIX:0:12}" "${ACTIONS[@]}" --output none
GROUP_ID=$(az monitor action-group show -g "$RG" -n "$GROUP" --query id -o tsv)

API_ID=$(az containerapp show -g "$RG" -n "ca-$PREFIX-api" --query id -o tsv)
WEB_ID=$(az containerapp show -g "$RG" -n "ca-$PREFIX-web" --query id -o tsv)
PG_ID=$(az postgres flexible-server list -g "$RG" --query "[0].id" -o tsv)

alert() { # name, scope, condition, window, description
  az monitor metrics alert create -g "$RG" -n "$1" --scopes "$2" --condition "$3" \
    --window-size "$4" --evaluation-frequency 5m --severity 2 \
    --description "$5" --action "$GROUP_ID" --output none
  echo "    $1"
}

echo "==> Alerts"
alert "ChurchOS API server errors" "$API_ID" "total Requests > 5 where statusCodeCategory includes 5xx" 15m \
  "The API returned more than 5 server errors in 15 minutes. See docs/runbooks: Something is broken."
alert "ChurchOS API restarting" "$API_ID" "total RestartCount > 2" 15m \
  "The API container restarted more than twice in 15 minutes."
alert "ChurchOS website restarting" "$WEB_ID" "total RestartCount > 2" 15m \
  "The website container restarted more than twice in 15 minutes."
alert "ChurchOS database down" "$PG_ID" "max is_db_alive < 1" 5m \
  "The database is not responding. See docs/runbooks: Something is broken."
alert "ChurchOS database storage" "$PG_ID" "max storage_percent > 80" 30m \
  "Database storage is over 80% full. It grows automatically, but check why."

echo "Done. Alerts go to: $ALERT_EMAILS"
