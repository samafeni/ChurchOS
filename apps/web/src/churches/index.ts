import { church } from '@churchos/church-config';
import type { ChurchContent } from './types';
import { carlisle } from './carlisle';
import { limelight } from './limelight';

// This build's church: facts from @churchos/church-config, website copy
// from this folder. NEXT_PUBLIC_CHURCH_ID picks both (Carlisle if unset).
const SITES: Record<string, ChurchContent> = { carlisle, limelight };

export { church };
export const site: ChurchContent = SITES[church.id];
if (!site) throw new Error(`No website content for church "${church.id}"`);
