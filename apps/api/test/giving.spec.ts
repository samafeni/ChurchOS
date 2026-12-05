import 'reflect-metadata';
import { BankGivingService, formatPostcode, hmrcRow } from '../src/modules/giving/bank-giving.service';
import { donationsFromXero } from '../src/modules/giving/xero.service';
import { formatFound } from '../src/modules/address/address.service';

describe('Gift Aid claim rows for HMRC', () => {
  it('match the HMRC schedule columns and formats', () => {
    expect(hmrcRow({ title: 'Mrs', firstName: 'Ada', lastName: 'Okafor', house: '12', postcode: 'ca12ue', date: new Date('2026-12-06T00:00:00Z'), amount: 50 })).toEqual([
      'Mrs', 'Ada', 'Okafor', '12', 'CA1 2UE', '', '', '06/12/26', '50.00',
    ]);
    expect(formatPostcode(' sw1a1aa ')).toBe('SW1A 1AA');
  });
});

describe('reporting a bank transfer', () => {
  const svc = (prisma: any) => new BankGivingService(prisma, { getActiveParishId: async () => 'p' } as any, { notifyPortal: jest.fn() } as any);
  const base = { firstName: 'Ada', lastName: 'Okafor', email: 'a@b.c', phone: '+447700900123', amount: 20, giftDate: '2026-12-01', category: 'TITHE' as const };

  it('refuses Gift Aid for someone who is not a UK taxpayer', async () => {
    await expect(svc({}).report({ ...base, ukResident: false, giftAid: true })).rejects.toThrow('UK taxpayers');
  });

  it('needs the house and postcode for Gift Aid', async () => {
    await expect(svc({}).report({ ...base, ukResident: true, giftAid: true })).rejects.toThrow('house name or number');
  });

  it('records the gift, unconfirmed, with a Gift Aid declaration', async () => {
    const prisma: any = {
      person: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), update: jest.fn() },
      giftAidDeclaration: { create: jest.fn(async () => ({ id: 'g1' })) },
      donation: { create: jest.fn(async ({ data }) => ({ id: 'd1', ...data })) },
    };
    await svc(prisma).report({ ...base, ukResident: true, giftAid: true, houseNameNumber: '12', postcode: 'ca12ue' });
    expect(prisma.giftAidDeclaration.create.mock.calls[0][0].data).toMatchObject({ postcode: 'CA1 2UE', houseNameNumber: '12', isUkTaxpayer: true });
    const d = prisma.donation.create.mock.calls[0][0].data;
    expect(d).toMatchObject({ source: 'MANUAL_BANK_TRANSFER', giftAid: true, giftAidDeclarationId: 'g1' });
    expect(d.confirmedAt).toBeUndefined();
  });
});

describe('Xero import', () => {
  it('counts money received into the giving accounts only, once per line', () => {
    const out = donationsFromXero([
      { BankTransactionID: 't1', Type: 'RECEIVE', Status: 'AUTHORISED', DateString: '2026-11-29T00:00:00', Contact: { Name: 'Stewardship' }, LineItems: [{ LineItemID: 'a', AccountCode: '4000', LineAmount: 500 }, { LineItemID: 'b', AccountCode: '4001', LineAmount: 120.5 }, { LineItemID: 'c', AccountCode: '4006', LineAmount: 80 }] },
      { BankTransactionID: 't2', Type: 'SPEND', Status: 'AUTHORISED', LineItems: [{ AccountCode: '4000', LineAmount: 5 }] },
      { BankTransactionID: 't3', Type: 'RECEIVE', Status: 'DELETED', LineItems: [{ AccountCode: '4000', LineAmount: 5 }] },
    ]);
    expect(out.map((o) => [o.xeroReference, o.category, o.amount])).toEqual([
      ['t1:a', 'TITHE', 500],
      ['t1:b', 'OFFERING', 120.5],
    ]);
  });
});

describe('postcode search', () => {
  it('turns getAddress results into a pick-list', () => {
    const list = formatFound({ addresses: [{ line_1: '12 Victoria Road', line_2: 'Botcherby', town_or_city: 'Carlisle' }] }, 'CA1 2UE');
    expect(list[0]).toEqual({ line1: '12 Victoria Road', line2: 'Botcherby', town: 'Carlisle', postcode: 'CA1 2UE', label: '12 Victoria Road, Botcherby, Carlisle' });
  });
});
