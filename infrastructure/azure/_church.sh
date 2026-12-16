# Sourced by the scripts in this folder. With CHURCH unset (or carlisle) every
# value stays church 1's, exactly as before. With CHURCH=limelight (etc.) the
# settings in churches/<name>.env are loaded first: subscription, resource
# group, name prefix, mail sender, domain.
#   CHURCH=limelight bash infrastructure/azure/deploy.sh
_CHURCH_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -n "${CHURCH:-}" && "${CHURCH}" != "carlisle" ]]; then
  _f="$_CHURCH_DIR/churches/${CHURCH}.env"
  [[ -f "$_f" ]] || { echo "No settings for church '${CHURCH}' (expected $_f)"; exit 1; }
  set -a; source "$_f"; set +a
  [[ -n "${SUBSCRIPTION_ID:-}" ]] || { echo "Put church '${CHURCH}''s subscription ID in $_f (SUBSCRIPTION_ID=…) first."; exit 1; }
  echo "==> Church: ${CHURCH}"
fi
PREFIX="${PREFIX:-churchos}"
