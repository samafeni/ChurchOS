#!/usr/bin/env bash
# Switches on an outside service for the ChurchOS API by storing its key in
# Key Vault and pointing the API at it. You type the secret yourself; it is
# never shown or saved anywhere else. Safe to re-run (e.g. a new key).
#
# Run in Azure Cloud Shell (Bash), from the repo root:
#   bash infrastructure/azure/connect-service.sh twilio    # text messages
#   bash infrastructure/azure/connect-service.sh sms-sender  # texts from the church's name (SMS_SENDER_ID)
#   bash infrastructure/azure/connect-service.sh address   # postcode search (Ideal Postcodes)
#   bash infrastructure/azure/connect-service.sh xero      # Xero giving import
#   bash infrastructure/azure/connect-service.sh assistant # Pastor's Assistant: Claude key + WhatsApp sender
#   bash infrastructure/azure/connect-service.sh storage   # private storage for testimony videos (nothing to type)
#
# If infrastructure/azure/deploy.sh is ever run again, run this again after
# it for each service, as deploy.sh resets the API's settings.
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RG="${RESOURCE_GROUP:-rg-churchos-prod}"
APP="ca-$PREFIX-api"
SERVICE="${1:-}"
SITE_DOMAIN="${DOMAIN:-rccgcarlisle.org}"
SMS_SENDER_ID="${SMS_SENDER_ID:-RCCGCPC}"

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
  sms-sender)
    # One-way texts from the church's name, e.g. RCCGCPC or RCCGTLC (no number
    # needed; people can't reply). Set SMS_SENDER_ID in churches/<name>.env.
    # Uses the Twilio account already connected for the Pastor's Assistant.
    HAS=$(az containerapp show -g "$RG" -n "$APP" --query "length(properties.template.containers[0].env[?name=='TWILIO_ACCOUNT_SID' || name=='TWILIO_AUTH_TOKEN'])" -o tsv)
    if [ "$HAS" != "2" ]; then echo "Twilio isn't connected yet: run 'bash infrastructure/azure/connect-service.sh twilio' first."; exit 1; fi
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars "TWILIO_SENDER_ID=$SMS_SENDER_ID"
    echo "Done. Texts now send from $SMS_SENDER_ID. The API restarts in about a minute."
    ;;
  sms-number)
    # After Twilio approves the UK number: replies and two-way texts use it.
    read -rp "The church's Twilio number (+44...): " NUM
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars "TWILIO_PHONE_NUMBER=$NUM"
    echo "Done. The API restarts in about a minute."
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
    echo "  https://$SITE_DOMAIN/api/assistant/whatsapp   (HTTP POST)"
    ;;
  storage)
    # Private storage for testimony videos and members' profile photos. Videos
    # upload straight from the phone with a short-lived link and only admins
    # can play them. No public access; UK South; nothing for you to type.
    LOCATION="$(az group show -n "$RG" --query location -o tsv)"
    SA="$(az storage account list -g "$RG" --query "[?starts_with(name, 'stchurchos')].name | [0]" -o tsv)"
    if [ -z "$SA" ]; then
      SA="stchurchos$(echo -n "$SUBSCRIPTION_ID$RG" | sha1sum | cut -c1-8)"
      echo "Creating storage account $SA in $LOCATION (about a minute)..."
      az storage account create -g "$RG" -n "$SA" -l "$LOCATION" --sku Standard_LRS --kind StorageV2 \
        --min-tls-version TLS1_2 --allow-blob-public-access false --https-only true -o none
    fi
    KEY="$(az storage account keys list -g "$RG" -n "$SA" --query "[0].value" -o tsv)"
    az storage container create --account-name "$SA" --account-key "$KEY" -n testimony-videos --public-access off -o none
    # Members' profile photos (private too; shown through short-lived links).
    az storage container create --account-name "$SA" --account-key "$KEY" -n profile-photos --public-access off -o none
    # Let the website (and only the website) upload from people's browsers.
    az storage cors clear --services b --account-name "$SA" --account-key "$KEY" -o none
    az storage cors add --services b --methods GET HEAD PUT OPTIONS \
      --origins "https://$SITE_DOMAIN" "https://www.$SITE_DOMAIN" \
      --allowed-headers "*" --exposed-headers "*" --max-age 3600 \
      --account-name "$SA" --account-key "$KEY" -o none
    CS="$(az storage account show-connection-string -g "$RG" -n "$SA" --query connectionString -o tsv)"
    store testimony-storage-connection "$CS"
    az containerapp update -g "$RG" -n "$APP" -o none --set-env-vars "AZURE_STORAGE_CONNECTION_STRING=secretref:testimony-storage-connection"
    ;;
  *)
    echo "Usage: bash infrastructure/azure/connect-service.sh twilio|sms-sender|sms-number|address|xero|assistant|storage"; exit 1 ;;
esac

echo "Done. The API restarts with $SERVICE switched on in about a minute."
