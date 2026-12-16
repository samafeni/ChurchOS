#!/usr/bin/env bash
# One-time: lets GitHub Actions deploy to Azure WITHOUT any stored password.
# GitHub proves its identity to Entra ID with a short-lived token (OIDC
# federation), and only for this church's deploy branch of samafeni/ChurchOS
# (main for church 1; DEPLOY_BRANCH in churches/<name>.env for the others).
#
# Run in Azure Cloud Shell (Bash) after deploy.sh:
#   bash infrastructure/azure/setup-github.sh
set -euo pipefail
source "$(dirname "$0")/_church.sh"

SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-13172b5c-74f4-4ce7-9083-8a1f6651196a}"
RESOURCE_GROUP="${RESOURCE_GROUP:-rg-churchos-prod}"
GITHUB_REPO="${GITHUB_REPO:-samafeni/ChurchOS}"
APP_NAME="ChurchOS GitHub Deploy"

az account set --subscription "$SUBSCRIPTION_ID"
TENANT_ID="$(az account show --query tenantId -o tsv)"
RG_ID="$(az group show -n "$RESOURCE_GROUP" --query id -o tsv)"
REGISTRY="$(az acr list -g "$RESOURCE_GROUP" --query "[0].name" -o tsv)"
REGISTRY_ID="$(az acr show -n "$REGISTRY" --query id -o tsv)"

APP_ID="$(az ad app list --display-name "$APP_NAME" --query "[0].appId" -o tsv)"
if [[ -z "$APP_ID" ]]; then
  echo "==> Creating app registration '$APP_NAME'"
  APP_ID="$(az ad app create --display-name "$APP_NAME" --query appId -o tsv)"
fi
SP_ID="$(az ad sp show --id "$APP_ID" --query id -o tsv 2>/dev/null || az ad sp create --id "$APP_ID" --query id -o tsv)"

# GitHub presents one of two subject formats depending on the repo's OIDC
# settings: the classic "repo:owner/name" and the newer immutable form that
# pins the owner and repo IDs. Trust both, for the main branch only.
# (IDs are fixed for samafeni/ChurchOS; they never change even if renamed.)
OWNER_ID="${GITHUB_OWNER_ID:-29017235}"
REPO_NUM_ID="${GITHUB_REPO_ID:-1304279953}"
OWNER="${GITHUB_REPO%%/*}"; NAME="${GITHUB_REPO##*/}"

add_trust() {
  local name="$1" subject="$2"
  if ! az ad app federated-credential list --id "$APP_ID" --query "[?name=='$name']" -o tsv | grep -q .; then
    echo "==> Trusting GitHub Actions: $subject"
    az ad app federated-credential create --id "$APP_ID" --parameters "{
      \"name\": \"$name\",
      \"issuer\": \"https://token.actions.githubusercontent.com\",
      \"subject\": \"$subject\",
      \"audiences\": [\"api://AzureADTokenExchange\"]
    }" --output none
  fi
}
BRANCH="${DEPLOY_BRANCH:-main}"
add_trust "github-$BRANCH" "repo:${GITHUB_REPO}:ref:refs/heads/$BRANCH"
add_trust "github-$BRANCH-immutable" "repo:${OWNER}@${OWNER_ID}/${NAME}@${REPO_NUM_ID}:ref:refs/heads/$BRANCH"

echo "==> Granting least-privilege access (push images + update ChurchOS apps only)"
az role assignment create --assignee-object-id "$SP_ID" --assignee-principal-type ServicePrincipal \
  --role AcrPush --scope "$REGISTRY_ID" --output none 2>/dev/null || true
az role assignment create --assignee-object-id "$SP_ID" --assignee-principal-type ServicePrincipal \
  --role "Contributor" --scope "$RG_ID" --output none 2>/dev/null || true

API_URL="$(az containerapp show -g "$RESOURCE_GROUP" -n "ca-$PREFIX-api" --query properties.configuration.ingress.fqdn -o tsv)"

cat <<EOF

==> Done. Add these as GitHub repository VARIABLES (Settings → Secrets and
    variables → Actions → Variables tab). None of them are secrets.

  ${GITHUB_VAR_PREFIX:-}AZURE_CLIENT_ID        $APP_ID
  ${GITHUB_VAR_PREFIX:-}AZURE_TENANT_ID        $TENANT_ID
  ${GITHUB_VAR_PREFIX:-}AZURE_SUBSCRIPTION_ID  $SUBSCRIPTION_ID
  ${GITHUB_VAR_PREFIX:-}AZURE_RESOURCE_GROUP   $RESOURCE_GROUP
  ${GITHUB_VAR_PREFIX:-}AZURE_REGISTRY         $REGISTRY
  ${GITHUB_VAR_PREFIX:-}PUBLIC_API_URL         https://$API_URL/api
EOF
