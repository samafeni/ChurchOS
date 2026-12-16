#!/usr/bin/env bash
# Creates or updates the ChurchOS Azure resources. Safe to re-run.
#
# Run in Azure Cloud Shell (Bash), from the repo root:
#   git clone https://github.com/samafeni/ChurchOS.git && cd ChurchOS
#   bash infrastructure/azure/deploy.sh                    (church 1, Carlisle)
#   CHURCH=limelight bash infrastructure/azure/deploy.sh   (another church; see churches/)
#
# Secrets are generated on the first run and kept in Key Vault; later runs
# read them back, so nothing rotates by accident. No secret is ever printed.
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RESOURCE_GROUP="${RESOURCE_GROUP:-rg-churchos-prod}"
LOCATION="${LOCATION:-uksouth}"
CHURCH_ID="${CHURCH_ID:-carlisle}"
MAIL_FROM="${MAIL_FROM:-hello@rccgcarlisle.org}"
PASTORAL_ALERT_EMAIL="${PASTORAL_ALERT_EMAIL:-pastor@rccgcarlisle.org}"
WHATSAPP_COMMUNITY_LINK="${WHATSAPP_COMMUNITY_LINK-https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj}"
BUNNY_LIBRARY_ID="${BUNNY_LIBRARY_ID-707055}"
if [[ -z "${CHURCH:-}" || "${CHURCH}" == "carlisle" ]]; then
  MAIL_APP_ID="${MAIL_APP_ID:-58f60c61-3105-4df7-a0db-4aa0825d1c88}"
fi
FRONTEND_URL="${FRONTEND_URL:-}"
DB_ZONE="${DB_ZONE:-1}"
PLACEHOLDER_IMAGE="mcr.microsoft.com/k8se/quickstart:latest"
HERE="$(cd "$(dirname "$0")" && pwd)"

echo "==> Subscription"
az account set --subscription "$SUBSCRIPTION_ID"

echo "==> Registering resource providers (first run only takes a minute)"
for ns in Microsoft.App Microsoft.DBforPostgreSQL Microsoft.ContainerRegistry Microsoft.KeyVault \
          Microsoft.OperationalInsights Microsoft.Network Microsoft.ManagedIdentity; do
  az provider register --namespace "$ns" --wait >/dev/null
done

echo "==> Resource group $RESOURCE_GROUP ($LOCATION)"
az group create --name "$RESOURCE_GROUP" --location "$LOCATION" \
  --tags app=churchos church="$CHURCH_ID" environment=production --output none

DEPLOYER_ID="$(az ad signed-in-user show --query id -o tsv)"
TENANT_ID="$(az account show --query tenantId -o tsv)"

# The app the API uses to send email through Microsoft Graph (Mail.Send).
# Another church's tenant gets its own, created here once.
if [[ -z "${MAIL_APP_ID:-}" ]]; then
  MAIL_APP_ID="$(az ad app list --display-name "ChurchOS Mail" --query "[0].appId" -o tsv)"
  if [[ -z "$MAIL_APP_ID" ]]; then
    echo "==> Creating the 'ChurchOS Mail' app (sends email through Microsoft Graph)"
    MAIL_APP_ID="$(az ad app create --display-name "ChurchOS Mail" --sign-in-audience AzureADMyOrg --query appId -o tsv)"
    # Microsoft Graph → Mail.Send (application permission)
    az ad app permission add --id "$MAIL_APP_ID" --api 00000003-0000-0000-c000-000000000000 \
      --api-permissions b633e1c5-b582-4048-a93e-9f11b44c7e96=Role --output none
    az ad sp create --id "$MAIL_APP_ID" --output none
  fi
  echo "==> Mail app: $MAIL_APP_ID"
  # (The /adminconsent link fails with AADSTS500113 for an app with no reply
  # address, so point to the portal button instead.)
  echo "    A tenant admin must approve it once: open the link below, then click"
  echo "    'Grant admin consent for <tenant>' → Yes (Mail.Send shows a green tick):"
  echo "    https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationMenuBlade/~/CallAnAPI/appId/$MAIL_APP_ID"
fi
VAULT="$(az keyvault list -g "$RESOURCE_GROUP" --query "[0].name" -o tsv 2>/dev/null || true)"

read_secret() { az keyvault secret show --vault-name "$VAULT" --name "$1" --query value -o tsv 2>/dev/null || true; }

DB_PASSWORD=""; JWT_ACCESS=""; JWT_REFRESH=""; GRAPH_SECRET=""
if [[ -n "$VAULT" ]]; then
  echo "==> Re-using existing secrets from Key Vault $VAULT"
  DB_PASSWORD="$(read_secret db-admin-password)"
  JWT_ACCESS="$(read_secret jwt-access-secret)"
  JWT_REFRESH="$(read_secret jwt-refresh-secret)"
  GRAPH_SECRET="$(read_secret graph-client-secret)"
fi
[[ -n "$DB_PASSWORD" ]] || DB_PASSWORD="$(openssl rand -base64 36 | tr -dc 'A-Za-z0-9' | head -c 32)Aa1"
[[ -n "$JWT_ACCESS"  ]] || JWT_ACCESS="$(openssl rand -hex 32)"
[[ -n "$JWT_REFRESH" ]] || JWT_REFRESH="$(openssl rand -hex 32)"
if [[ -z "$GRAPH_SECRET" ]]; then
  echo "==> Creating a client secret for the ChurchOS Mail app (straight into Key Vault, never shown)"
  GRAPH_SECRET="$(az ad app credential reset --id "$MAIL_APP_ID" --append \
    --display-name "churchos-api $(date +%Y-%m)" --years 1 --query password -o tsv)"
fi

current_image() {
  local img
  img="$(az containerapp show -g "$RESOURCE_GROUP" -n "$1" --query "properties.template.containers[0].image" -o tsv 2>/dev/null || true)"
  echo "${img:-$PLACEHOLDER_IMAGE}"
}
API_IMAGE="$(current_image "ca-$PREFIX-api")"
WEB_IMAGE="$(current_image "ca-$PREFIX-web")"

# Secret parameters go through a private temp file, not the command line.
PARAMS="$(mktemp)"; chmod 600 "$PARAMS"; trap 'rm -f "$PARAMS"' EXIT
cat > "$PARAMS" <<JSON
{
  "\$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "deployerPrincipalId": { "value": "$DEPLOYER_ID" },
    "dbAdminPassword":     { "value": "$DB_PASSWORD" },
    "jwtAccessSecret":     { "value": "$JWT_ACCESS" },
    "jwtRefreshSecret":    { "value": "$JWT_REFRESH" },
    "graphClientSecret":   { "value": "$GRAPH_SECRET" },
    "apiImage":            { "value": "$API_IMAGE" },
    "webImage":            { "value": "$WEB_IMAGE" },
    "frontendUrl":         { "value": "$FRONTEND_URL" },
    "dbZone":              { "value": "$DB_ZONE" },
    "prefix":              { "value": "$PREFIX" },
    "churchId":            { "value": "$CHURCH_ID" },
    "mailFrom":            { "value": "$MAIL_FROM" },
    "pastoralAlertEmail":  { "value": "$PASTORAL_ALERT_EMAIL" },
    "graphClientId":       { "value": "$MAIL_APP_ID" },
    "whatsappCommunityLink": { "value": "$WHATSAPP_COMMUNITY_LINK" },
    "bunnyLibraryId":      { "value": "$BUNNY_LIBRARY_ID" }
  }
}
JSON

echo "==> Deploying (first run takes ~10-15 minutes, mostly the database)"
az deployment group create \
  --resource-group "$RESOURCE_GROUP" \
  --name "$PREFIX-$(date +%Y%m%d-%H%M%S)" \
  --template-file "$HERE/main.bicep" \
  --parameters "@$PARAMS" \
  --query "properties.outputs" -o json | tee "$HERE/.last-deploy-outputs.json" >/dev/null

echo
echo "==> Done. Key values (none of these are secrets):"
python3 - "$HERE/.last-deploy-outputs.json" <<'PY'
import json, sys
o = json.load(open(sys.argv[1]))
for k in ("resourceGroup", "keyVaultName", "registryName", "registryLoginServer",
          "apiAppName", "webAppName", "migrateJobName", "apiUrl", "webUrl"):
    print(f"  {k:22} {o[k]['value']}")
PY
