// @ts-check
// Picks this deployment's church. See index.d.ts for what each value means.
const carlisle = require('./churches/carlisle');
const limelight = require('./churches/limelight');

/** @type {Record<string, import('./index').ChurchConfig>} */
const churches = { carlisle, limelight };

/** @param {string | null | undefined} [id] */
function getChurch(id) {
  const key = (id || 'carlisle').trim().toLowerCase();
  const found = churches[key];
  if (!found) throw new Error(`Unknown church "${key}". Known: ${Object.keys(churches).join(', ')}`);
  return found;
}

/** @param {unknown} value @param {string} path @param {string[]} out */
function walk(value, path, out) {
  if (typeof value === 'string') {
    if (/\bTODO\b/.test(value)) out.push(path);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k, out);
  }
}

/** @param {import('./index').ChurchConfig} config */
function missingValues(config) {
  /** @type {string[]} */
  const out = [];
  walk(config, '', out);
  return out;
}

// NEXT_PUBLIC_CHURCH_ID is baked into the website at build time;
// CHURCH_ID is read by the API when it starts.
const church = getChurch(process.env.NEXT_PUBLIC_CHURCH_ID || process.env.CHURCH_ID);

module.exports = { church, churches, getChurch, missingValues };
