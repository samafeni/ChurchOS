#!/usr/bin/env bash
# Puts the website on rccgcarlisle.org (and www.rccgcarlisle.org), or another
# church's domain with CHURCH=<name>, with free
# Azure-managed HTTPS certificates.
#
# Run in Azure Cloud Shell (Bash), from the repo root, in two steps:
#   bash infrastructure/azure/custom-domain.sh records   # prints the DNS records to add at Namecheap
#   bash infrastructure/azure/custom-domain.sh connect   # after the records are live: connects the domain
#
# Email (Microsoft 365 MX, SPF, DKIM) is not touched.
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RG="${RESOURCE_GROUP:-rg-churchos-prod}"
WEB="ca-$PREFIX-web"
API="ca-$PREFIX-api"
DOMAIN="${DOMAIN:-rccgcarlisle.org}"
STEP="${1:-}"

az account set --subscription "$SUBSCRIPTION_ID"
ENV_ID="$(az containerapp show -g "$RG" -n "$WEB" --query properties.managedEnvironmentId -o tsv)"
ENV_NAME="${ENV_ID##*/}"
IP="$(az containerapp env show --ids "$ENV_ID" --query properties.staticIp -o tsv)"
VERIFY="$(az containerapp show -g "$RG" -n "$WEB" --query properties.customDomainVerificationId -o tsv)"
FQDN="$(az containerapp show -g "$RG" -n "$WEB" --query properties.configuration.ingress.fqdn -o tsv)"

case "$STEP" in
  records)
    cat <<RECORDS

Namecheap → Domain List → $DOMAIN → Manage → Advanced DNS.
Change or add these 4 records (leave every other record, especially MX and TXT for email, as it is):

  Type          Host        Value                                   TTL
  A Record      @           $IP                          Automatic   (replaces 46.225.102.85)
  CNAME Record  www         $FQDN.   Automatic
  TXT Record    asuid       $VERIFY   Automatic
  TXT Record    asuid.www   $VERIFY   Automatic

If there is a URL Redirect record for @ or www, delete it.
Then run:  bash infrastructure/azure/custom-domain.sh connect
RECORDS
    ;;
  connect)
    for h in "$DOMAIN" "www.$DOMAIN"; do
      method=CNAME; [ "$h" = "$DOMAIN" ] && method=HTTP
      echo "Connecting $h ..."
      az containerapp hostname add -g "$RG" -n "$WEB" --hostname "$h" -o none 2>/dev/null || true
      az containerapp hostname bind -g "$RG" -n "$WEB" --hostname "$h" --environment "$ENV_NAME" --validation-method "$method" -o none
    done
    # Links in emails, the Xero return address and CORS now use the new address.
    az containerapp update -g "$RG" -n "$API" --set-env-vars "FRONTEND_URL=https://$DOMAIN" -o none
    echo
    echo "Done. https://$DOMAIN is live (certificates can take up to 20 minutes)."
    echo "Last step: in Xero (developer.xero.com → My Apps → ChurchOS → Configuration) add the redirect URI:"
    echo "  https://$DOMAIN/api/giving/xero/callback"
    ;;
  *)
    echo "Usage: $0 records | connect"; exit 1 ;;
esac
