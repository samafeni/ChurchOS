import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { normalisePostcode } from '../families/family-match';

export interface FoundAddress {
  line1: string;
  line2: string;
  town: string;
  postcode: string;
  label: string;
}

interface IdealAddress {
  line_1?: string;
  line_2?: string;
  line_3?: string;
  post_town?: string;
  postcode?: string;
}

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/;

export function formatFound(list: IdealAddress[], postcode: string): FoundAddress[] {
  return list.map((a) => {
    const line1 = (a.line_1 ?? '').trim();
    const line2 = [a.line_2, a.line_3].map((s) => (s ?? '').trim()).filter(Boolean).join(', ');
    const town = (a.post_town ?? '').trim();
    return { line1, line2, town, postcode, label: [line1, line2, town].filter(Boolean).join(', ') };
  });
}

// Postcode search: type a postcode, pick your home from the list. Uses Ideal
// Postcodes (Royal Mail address file; IDEAL_POSTCODES_API_KEY, pay as you go,
// one credit per postcode searched). The key stays on the server, and each
// postcode is remembered for a day so repeat searches cost nothing. Without
// a key the lookup reports itself unavailable and forms fall back to typing.
@Injectable()
export class AddressService {
  private readonly logger = new Logger(AddressService.name);
  private readonly cache = new Map<string, { at: number; value: FoundAddress[] }>();

  get isConfigured() {
    return Boolean(process.env.IDEAL_POSTCODES_API_KEY);
  }

  async lookup(raw: string): Promise<{ postcode: string; addresses: FoundAddress[] }> {
    const compact = normalisePostcode(raw ?? '');
    if (!UK_POSTCODE.test(compact)) return { postcode: compact, addresses: [] };
    const postcode = `${compact.slice(0, -3)} ${compact.slice(-3)}`;
    if (!this.isConfigured) throw new ServiceUnavailableException('Address search is not switched on.');

    const hit = this.cache.get(compact);
    if (hit && Date.now() - hit.at < 24 * 3_600_000) return { postcode, addresses: hit.value };

    const res = await fetch(`https://api.ideal-postcodes.co.uk/v1/postcodes/${compact}?api_key=${encodeURIComponent(process.env.IDEAL_POSTCODES_API_KEY!)}`);
    if (res.status === 404 || res.status === 400) return { postcode, addresses: [] };
    if (!res.ok) {
      this.logger.warn(`Address search answered ${res.status}`);
      throw new ServiceUnavailableException('Address search is not available right now.');
    }
    const addresses = formatFound(((await res.json()) as { result?: IdealAddress[] }).result ?? [], postcode);
    this.cache.set(compact, { at: Date.now(), value: addresses });
    if (this.cache.size > 2000) this.cache.delete(this.cache.keys().next().value as string);
    return { postcode, addresses };
  }
}
