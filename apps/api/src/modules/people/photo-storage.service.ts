import { randomUUID } from 'crypto';
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { BlobSASPermissions, BlobServiceClient, ContainerClient } from '@azure/storage-blob';

// Members' profile photos. Kept in a private Azure storage container (the
// same account as testimony videos) and never public: each photo is shown
// through a short-lived read link, and only to people allowed to see it
// (see PhotoAccessInterceptor). The browser crops and shrinks the photo
// before it's sent, so files are small.
const CONTAINER = 'profile-photos';
export const PHOTO_PREFIX = 'photo:';
export const MAX_PHOTO_BYTES = 1024 * 1024;
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

@Injectable()
export class PhotoStorageService {
  private readonly logger = new Logger(PhotoStorageService.name);
  private container: ContainerClient | null = null;
  private ready = false;

  get enabled(): boolean {
    return !!process.env.AZURE_STORAGE_CONNECTION_STRING;
  }

  private client(): ContainerClient {
    if (this.container) return this.container;
    const cs = process.env.AZURE_STORAGE_CONNECTION_STRING;
    if (!cs) throw new ServiceUnavailableException('Photo upload is not switched on yet. Please try again later.');
    this.container = BlobServiceClient.fromConnectionString(cs).getContainerClient(CONTAINER);
    return this.container;
  }

  /** Saves a photo sent as a data URL; returns the value to keep on the person. */
  async save(personId: string, dataUrl: string): Promise<string> {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? '');
    if (!m) throw new BadRequestException('Please choose a JPG, PNG or WebP photo.');
    const type = m[1];
    const bytes = Buffer.from(m[2], 'base64');
    if (!bytes.length) throw new BadRequestException('That photo is empty. Please choose another.');
    if (bytes.length > MAX_PHOTO_BYTES) throw new BadRequestException('That photo is too large. Please choose a smaller one.');
    const magicOk =
      (type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8) ||
      (type === 'image/png' && bytes.subarray(0, 4).toString('hex') === '89504e47') ||
      (type === 'image/webp' && bytes.subarray(8, 12).toString('ascii') === 'WEBP');
    if (!magicOk) throw new BadRequestException('That file is not a photo. Please choose a JPG, PNG or WebP image.');
    const container = this.client();
    if (!this.ready) {
      await container.createIfNotExists();
      this.ready = true;
    }
    const blobName = `${personId}/${randomUUID()}.${TYPES[type]}`;
    await container.getBlockBlobClient(blobName).uploadData(bytes, {
      blobHTTPHeaders: { blobContentType: type, blobCacheControl: 'private, max-age=86400' },
    });
    return `${PHOTO_PREFIX}${blobName}`;
  }

  /** Removes a stored photo (ignores values that aren't ours). */
  async remove(value: string | null | undefined): Promise<void> {
    if (!value?.startsWith(PHOTO_PREFIX) || !this.enabled) return;
    try {
      await this.client().getBlockBlobClient(value.slice(PHOTO_PREFIX.length)).deleteIfExists();
    } catch (e) {
      this.logger.warn(`Couldn't delete photo ${value}: ${(e as Error).message}`);
    }
  }

  /**
   * A read link for a stored photo. It expires at the end of the next hour,
   * so one link is reused for an hour and browsers can cache the picture.
   */
  async readUrl(value: string): Promise<string | null> {
    if (!value.startsWith(PHOTO_PREFIX) || !this.enabled) return null;
    const hour = 60 * 60 * 1000;
    const expiresOn = new Date(Math.ceil(Date.now() / hour) * hour + hour);
    try {
      return await this.client()
        .getBlockBlobClient(value.slice(PHOTO_PREFIX.length))
        .generateSasUrl({ permissions: BlobSASPermissions.parse('r'), expiresOn, startsOn: new Date(Math.floor(Date.now() / hour) * hour - hour) });
    } catch (e) {
      this.logger.warn(`Couldn't make a link for ${value}: ${(e as Error).message}`);
      return null;
    }
  }
}
