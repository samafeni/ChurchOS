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
export const MAX_PHOTO_BYTES = 80 * 1024; // a 320x320 JPEG is usually 20-50 KB
const MAX_SIDE = 1024;

/** Width and height of a baseline or progressive JPEG, or null if it isn't one. */
export function jpegSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    if (marker === 0xd9 || marker === 0xda) return null; // end, or image data before a size
    const len = buf.readUInt16BE(i + 2);
    // SOF0-SOF15, except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }
    i += 2 + len;
  }
  return null;
}

/** "data:image/jpeg;base64,..." -> a checked JPEG: JPEG only, 80 KB at most, largest side 1024px. */
export function decodePhoto(image: unknown): Buffer {
  if (typeof image !== 'string' || !image) throw new BadRequestException('Please choose a photo.');
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image.trim());
  if (!m) throw new BadRequestException('Please upload the photo as a JPEG.');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length) throw new BadRequestException('Please choose a photo.');
  if (buf.length > MAX_PHOTO_BYTES) throw new BadRequestException('That photo is too large. Please try again.');
  const size = jpegSize(buf);
  if (!size || !size.width || !size.height || size.width > MAX_SIDE || size.height > MAX_SIDE) {
    throw new BadRequestException('That file is not a photo we can use. Please try another.');
  }
  return buf;
}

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

  /** Saves a checked JPEG (see decodePhoto); returns the value to keep on the person. */
  async save(personId: string, dataUrl: string): Promise<string> {
    const bytes = decodePhoto(dataUrl);
    const container = this.client();
    if (!this.ready) {
      await container.createIfNotExists();
      this.ready = true;
    }
    const blobName = `${personId}/${randomUUID()}.jpg`;
    await container.getBlockBlobClient(blobName).uploadData(bytes, {
      blobHTTPHeaders: { blobContentType: 'image/jpeg', blobCacheControl: 'private, max-age=86400' },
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
