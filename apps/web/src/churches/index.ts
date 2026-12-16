import { church } from '@churchos/church-config';
import type { ChurchContent } from './types';

// This build's church: facts from @churchos/church-config, website copy
// from this folder. NEXT_PUBLIC_CHURCH_ID picks both (Carlisle if unset).
// Written as a build-time branch so only the chosen church's content and
// photos end up in the website; the other church's are left out entirely.
/* eslint-disable @typescript-eslint/no-var-requires */
const site: ChurchContent =
  process.env.NEXT_PUBLIC_CHURCH_ID === 'limelight'
    ? require('./limelight').limelight
    : require('./carlisle').carlisle;

if (church.id !== (process.env.NEXT_PUBLIC_CHURCH_ID || 'carlisle')) {
  throw new Error(`Website content and church-config disagree about the church ("${church.id}")`);
}

export { church, site };
