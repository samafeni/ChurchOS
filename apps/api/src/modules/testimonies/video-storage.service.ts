import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { BlobSASPermissions, BlobServiceClient, ContainerClient } from '@azure/storage-blob';

// Testimony videos recorded or uploaded on the website. They go straight
// from the person's phone into a private Azure storage container (UK
// South) using a short-lived write link, and only admins can play them,
// through a short-lived read link. Nothing is public.
const CONTAINER = 'testimony-videos';
export const MAX_VIDEO_BYTES = 300 * 1024 * 1024;
const TYPES: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/3gpp': '3gp',
};

@Injectable()
export class VideoStorageService {
  private readonly logger = new Logger(VideoStorageService.name);
  private container: ContainerClient | null = null;

  private client(): ContainerClient {
    if (this.container) return this.container;
    const cs = process.env.AZURE_STORAGE_CONNECTION_STRING;
    if (!cs) throw new ServiceUnavailableException('Video upload is not switched on yet. Please write your testimony instead, or try again later.');
    this.container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
    return this.container;
  }

  get enabled(): boolean {
    return !!process.env.AZURE_STORAGE_CONNECTION_STRING;
  }

  /** A 1-hour link the browser uses to upload one video, and its name. */
  async createUploadUrl(mimeType: string) {
    const base = (mimeType || '').split(';')[0].trim().toLowerCase();
    const ext = TYPES[base];
    if (!ext) throw new BadRequestException('Please use an MP4, MOV or WebM video.');
    const blobName = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
    const blob = this.client().getBlockBlobClient(blobName);
    const uploadUrl = await blob.generateSasUrl({
      permissions: BlobSASPermissions.parse('cw'),
      expiresOn: new Date(Date.now() + 60 * 60 * 1000),
      contentType: base,
    });
    return { uploadUrl, blobName, mimeType: base, maxBytes: MAX_VIDEO_BYTES };
  }

  /** Confirms the upload arrived and isn't too big (removes it if it is). */
  async verify(blobName: string): Promise<string> {
    if (!/^\d{4}-\d{2}\/[0-9a-f-]{36}\.(mp4|webm|mov|m4v|3gp)$/.test(blobName)) throw new BadRequestException('That video could not be found. Please record or upload it again.');
    const blob = this.client().getBlockBlobClient(blobName);
    try {
      const props = await blob.getProperties();
      if ((props.contentLength ?? 0) > MAX_VIDEO_BYTES) {
        await blob.deleteIfExists();
        throw new BadRequestException('That video is too large. Please keep it under 3 minutes.');
      }
      if (!props.contentLength) throw new BadRequestException('The video did not upload. Please try again.');
      return props.contentType ?? 'video/mp4';
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      this.logger.warn(`Testimony video check failed for ${blobName}: ${(err as Error).message}`);
      throw new BadRequestException('The video did not finish uploading. Please try again.');
    }
  }

  /** A 2-hour link for an admin to watch it. */
  async readUrl(blobName: string): Promise<string> {
    return this.client()
      .getBlockBlobClient(blobName)
      .generateSasUrl({ permissions: BlobSASPermissions.parse('r'), expiresOn: new Date(Date.now() + 2 * 60 * 60 * 1000) });
  }
}
