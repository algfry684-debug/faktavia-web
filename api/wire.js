// Wire berita: hanya judul + tautan + sumber dari RSS publik media. Isi berita tidak disalin.
import { getText, parseRss, send } from './_lib.js';

const FEEDS = [
  {
    "src": "ANTARA",
    "url": "https://www.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "VOI",
    "url": "https://voi.id/rss"
  },
  {
    "src": "SINDO",
    "url": "https://www.sindonews.com/rss"
  },
  {
    "src": "CNN INDONESIA",
    "url": "https://www.cnnindonesia.com/rss"
  },
  {
    "src": "DETIK",
    "url": "https://news.detik.com/rss"
  },
  {
    "src": "TEMPO",
    "url": "https://rss.tempo.co/"
  },
  {
    "src": "LIPUTAN6",
    "url": "https://feed.liputan6.com/rss/news"
  },
  {
    "src": "REPUBLIKA",
    "url": "https://www.republika.co.id/rss"
  },
  {
    "src": "BBC INDONESIA",
    "url": "https://feeds.bbci.co.uk/indonesia/rss.xml"
  },
  {
    "src": "DW INDONESIA",
    "url": "https://rss.dw.com/rdf/rss-ind-all"
  },
  {
    "src": "CNA INDONESIA",
    "url": "https://www.cna.id/api/v1/rss-outbound-feed?_format=xml"
  },
  {
    "src": "TRIBUN",
    "url": "https://www.tribunnews.com/rss"
  },
  {
    "src": "CNBC ID",
    "url": "https://www.cnbcindonesia.com/news/rss"
  },
  {
    "src": "JPNN",
    "url": "https://www.jpnn.com/rss"
  },
  {
    "src": "DETIK JABAR",
    "url": "https://www.detik.com/jabar/rss"
  },
  {
    "src": "DETIK JATENG",
    "url": "https://www.detik.com/jateng/rss"
  },
  {
    "src": "DETIK JATIM",
    "url": "https://www.detik.com/jatim/rss"
  },
  {
    "src": "DETIK JOGJA",
    "url": "https://www.detik.com/jogja/rss"
  },
  {
    "src": "DETIK SUMUT",
    "url": "https://www.detik.com/sumut/rss"
  },
  {
    "src": "DETIK SULSEL",
    "url": "https://www.detik.com/sulsel/rss"
  },
  {
    "src": "DETIK BALI",
    "url": "https://www.detik.com/bali/rss"
  },
  {
    "src": "ANTARA JABAR",
    "url": "https://jabar.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA JATENG",
    "url": "https://jateng.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA JATIM",
    "url": "https://jatim.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA BALI",
    "url": "https://bali.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA SUMUT",
    "url": "https://sumut.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA MAKASSAR",
    "url": "https://makassar.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA PAPUA",
    "url": "https://papua.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA KALTIM",
    "url": "https://kaltim.antaranews.com/rss/terkini.xml"
  },
  {
    "src": "ANTARA ACEH",
    "url": "https://aceh.antaranews.com/rss/terkini.xml"
  }
];

const TAGS = [
  ['politik', /\b(politik|pemilu|pilkada|dpr|mpr|presiden|menteri|kabinet|partai)\b/i],
  ['ekonomi', /\b(ekonomi|rupiah|saham|investasi|inflasi|bursa|pajak|perdagangan)\b/i],
  ['internasional', /\b(internasional|global|pbb|asean|dunia|diplomasi|luar negeri)\b/i],
  ['demo', /\b(demo|demonstran|demonstrasi|unjuk rasa|aksi massa|ricuh|bentrok|barikade|water cannon|gas air mata)\b/i],
  ['kebakaran', /\b(kebakaran|terbakar|karhutla|api melahap|hangus|titik panas)\b/i],
  ['banjir', /\b(banjir|genangan|pintu air|luapan|bendungan jebol|siaga banjir)\b/i],
  ['bencana', /\b(gempa|tsunami|longsor|erupsi|gunung api|puting beliung|angin kencang|cuaca ekstrem|bencana|bnpb|bpbd|basarnas|tanah bergerak|abrasi)\b/i],
];

export default async function handler(req, res) {
  const jobs = await Promise.allSettled(FEEDS.map((f) => getText(f.url, 8000)));
  const items = [];
  const ok = [];
  jobs.forEach((j, i) => {
    if (j.status !== 'fulfilled') return;
    const parsed = parseRss(j.value);
    if (!parsed.length) return;
    ok.push(FEEDS[i].src);
    for (const it of parsed) {
      const tags = TAGS.filter(([, re]) => re.test(it.title)).map(([n]) => n);
      items.push({ title: it.title, link: it.link, t: it.t, src: FEEDS[i].src, tags, summary: it.summary || '' });
    }
  });
  if (!items.length) return send(res, 502, { error: 'RSS media tidak dapat dimuat' });
  const seen = new Set();
  const titles = new Set();
  const list = items
    .filter(x=>{const title=x.title.toLocaleLowerCase('id').replace(/[^\p{L}\p{N}]+/gu,' ').trim();if(seen.has(x.link)||titles.has(title))return false;seen.add(x.link);titles.add(title);return true;})
    .sort((a, b) => (b.t ?? 0) - (a.t ?? 0))
    .slice(0, 160);
  send(res, 200, { fetchedAt: Date.now(), sources: ok, unavailable: FEEDS.filter(f=>!ok.includes(f.src)).map(f=>f.src), items: list }, 's-maxage=120, stale-while-revalidate=300');
}
