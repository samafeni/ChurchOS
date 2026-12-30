import { cleanTitle, parseTitleDate, seriesFor, youtubeIdFrom } from '../src/modules/sermons/youtube/youtube-title';
import { parseFeed } from '../src/modules/sermons/youtube/youtube-sync.service';
import { carlisleOnly } from './church-only';

describe('YouTube sermon titles', () => {
  carlisleOnly('cleans the church naming pattern', () => {
    const t = 'THE MYSTERY OF THE COVENANT HOME | 29TH NOV 2026 | RCCG CARLISLE PRAYER CHAPEL.';
    expect(seriesFor(t)).toBe('Sunday Services');
    expect(cleanTitle(t, 'Sunday Services')).toBe('The Mystery of the Covenant Home');
    expect(parseTitleDate(t)?.toISOString().slice(0, 10)).toBe('2026-11-29');
  });

  carlisleOnly('handles revival tent, prayer and old date formats', () => {
    const r = '3 HOURS PRAYING IN HOLY GHOST | 26TH SEPTEMBER 2026 | REVIVAL TENT | RCCG CARLISLE PRAYER CHAPEL';
    expect(seriesFor(r)).toBe('Revival Tent');
    expect(cleanTitle(r, 'Revival Tent')).toBe('Revival Tent: Praying in the Holy Spirit');
    expect(parseTitleDate('NO MORE DELAY! | Command the Morning | 30-03-2018 | Pastor Samuel Afeni')?.toISOString().slice(0, 10)).toBe('2018-03-30');
    expect(cleanTitle('SUNDAY SERVICE || WALKING ON WATER || 8TH MARCH 2026', 'Sunday Services')).toBe('Walking on Water');
  });

  it('reads links and the channel feed', () => {
    expect(youtubeIdFrom('https://www.youtube.com/watch?v=HFzMYAwqtDo&t=10')).toBe('HFzMYAwqtDo');
    expect(youtubeIdFrom('https://youtu.be/HFzMYAwqtDo')).toBe('HFzMYAwqtDo');
    expect(youtubeIdFrom('https://www.youtube.com/live/HFzMYAwqtDo')).toBe('HFzMYAwqtDo');
    expect(youtubeIdFrom('not a link')).toBeNull();
    const xml = '<feed><entry><yt:videoId>HFzMYAwqtDo</yt:videoId><title>A &amp; B</title><published>2026-11-29T12:00:00+00:00</published></entry></feed>';
    expect(parseFeed(xml)).toEqual([{ id: 'HFzMYAwqtDo', title: 'A & B', published: new Date('2026-11-29T12:00:00Z') }]);
  });
});
