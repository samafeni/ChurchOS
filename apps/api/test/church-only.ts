import { church } from '@churchos/church-config';

/** Tests written around one church's own details (names, codes, web address) run only for that church. */
export const carlisleOnly: jest.It = church.id === 'carlisle' ? it : it.skip;
export const limelightOnly: jest.It = church.id === 'limelight' ? it : it.skip;
