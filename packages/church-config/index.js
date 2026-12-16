// @ts-check
// Picks this deployment's church. See index.d.ts for what each value means.
// A website build names its church (NEXT_PUBLIC_CHURCH_ID), and Next.js
// turns that into a fixed value, so only that church's file is bundled into
// the site. The API (and tests) set no NEXT_PUBLIC_CHURCH_ID and load all.
/** @type {Record<string, import('./index').ChurchConfig>} */
const churches =
  process.env.NEXT_PUBLIC_CHURCH_ID === 'limelight'
    ? { limelight: require('./churches/limelight') }
    : process.env.NEXT_PUBLIC_CHURCH_ID === 'carlisle'
      ? { carlisle: require('./churches/carlisle') }
      : { carlisle: require('./churches/carlisle'), limelight: require('./churches/limelight') };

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
