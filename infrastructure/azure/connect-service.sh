#!/usr/bin/env bash
# Switches on an outside service for the ChurchOS API by storing its key in
# Key Vault and pointing the API at it. You type the secret yourself; it is
# never shown or saved anywhere else. Safe to re-run (e.g. a new key).
#
# Run in Azure Cloud Shell (Bash), from the repo root:
#   bash infrastructure/azure/connect-service.sh twilio    # text messages
#   bash infrastructure/azure/connect-service.sh address   # postcode search (Ideal Postcodes)
#   bash infrastructure/azure/connect-service.sh xero      # Xero giving import
#   bash infrastructure/azure/connect-service.sh assistant # Pastor's Assistant: Claude key + WhatsApp sender
#
# If infrastructure/azure/deploy.sh is ever run again, run this again after
# it for each service, as deploy.sh resets the API's settings.
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RG="${RESOURCE_GROUP:-rg-churchos-prod}"
APP="ca-$PREFIX-api"
SERVICE="${1:-}"

az account set --subscription "$SUBSCRIPTION_ID"
VAULT="$(az keyvault list -g "$RG" --query "[0].name" -o tsv)"
IDENTITY="$(az identity list -g "$RG" --query "[?contains(name, '$PREFIX')].id | [0]" -o tsv)"

store() { # name, value: Key Vault, then a Key Vault reference on the API
  az keyvault secret set --vault-name "$VAULT" -n "$1" --value "$2" -o none
  az containerapp secret set -g "$RG" -n "$APP" \
    --secrets "$1=keyvaultref:https://${VAULT}.vault.azure.net/secrets/$1,identityref:${IDENTITY}" -o none
}

case "$SERVICE" in
  twilio)
    echo "Text messages (Twilio). Find these on the Twilio console home page."
    read -rp "Account SID (starts AC): " SID
    read -rsp "Auth token (hidden as you type): " TOKEN; echo
    read -rp "Sender: your Twilio number (+44...) or an approved sender name: " FROM
    store twilio-auth-token "$TOKEN"
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars \
      "TWILIO_ACCOUNT_SID=$SID" "TWILIO_PHONE_NUMBER=$FROM" "TWILIO_AUTH_TOKEN=secretref:twilio-auth-token"
    ;;
  address)
    echo "Postcode search (Ideal Postcodes). Find the API key (starts ak_) in your Ideal Postcodes dashboard."
    read -rsp "API key (hidden as you type): " KEY; echo
    store ideal-postcodes-api-key "$KEY"
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars "IDEAL_POSTCODES_API_KEY=secretref:ideal-postcodes-api-key"
    ;;
  xero)
    echo "Xero. Find these on your app's Configuration page at developer.xero.com."
    read -rp "Client id: " CLIENT_ID
    read -rsp "Client secret (hidden as you type): " CLIENT_SECRET; echo
    store xero-client-secret "$CLIENT_SECRET"
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars \
      "XERO_CLIENT_ID=$CLIENT_ID" "XERO_CLIENT_SECRET=secretref:xero-client-secret"
    ;;
  assistant)
    echo "Pastor's Assistant (WhatsApp). Needs Twilio switched on first (connect-service.sh twilio)."
    echo "Claude API key: console.anthropic.com > API keys (starts sk-ant-)."
    read -rsp "Claude API key (hidden as you type): " KEY; echo
    read -rp "WhatsApp sender, e.g. +447000000000 (sandbox while testing: +14155238886): " WA
    store anthropic-api-key "$KEY"
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars \
      "ANTHROPIC_API_KEY=secretref:anthropic-api-key" "TWILIO_WHATSAPP_FROM=whatsapp:${WA#whatsapp:}"
    echo "In Twilio, set the WhatsApp sender's 'When a message comes in' webhook to:"
    echo "  https://${DOMAIN:-rccgcarlisle.org}/api/assistant/whatsapp   (HTTP POST)"
    ;;
  *)
    echo "Usage: bash infrastructure/azure/connect-service.sh twilio|address|xero|assistant"; exit 1 ;;
esac

echo "Done. The API restarts with $SERVICE switched on in about a minute."
