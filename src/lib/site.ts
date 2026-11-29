import { getCollection } from 'astro:content';

export const KATEGORI = ["Nasional","Politik","Hukum & Kriminal","Daerah","Internasional","Ekonomi","Finansial","Teknologi","Pendidikan","Karier","Gaya Hidup","Entertainment","Kesehatan","Olahraga","Gaming & Esports","Travel & Kuliner","Lingkungan & Sains","Cek Fakta","Explainer","Opini"] as const;
export type Kategori = (typeof KATEGORI)[number];

export const CAT_SLUG: Record<Kategori, string> = {
  "Nasional": "nasional",
  "Politik": "politik",
  "Hukum & Kriminal": "hukum-kriminal",
  "Daerah": "daerah",
  "Internasional": "internasional",
  "Ekonomi": "ekonomi",
  "Finansial": "finansial",
  "Teknologi": "teknologi",
  "Pendidikan": "pendidikan",
  "Karier": "karier",
  "Gaya Hidup": "gaya-hidup",
  "Entertainment": "entertainment",
  "Kesehatan": "kesehatan",
  "Olahraga": "olahraga",
  "Gaming & Esports": "gaming-esports",
  "Travel & Kuliner": "travel-kuliner",
  "Lingkungan & Sains": "lingkungan-sains",
  "Cek Fakta": "cek-fakta",
  "Explainer": "explainer",
  "Opini": "opini"
};

export const CAT_CLASS: Record<Kategori, string> = {
  "Nasional": "g-nasional",
  "Politik": "g-politik",
  "Hukum & Kriminal": "g-hukum-kriminal",
  "Daerah": "g-daerah",
  "Internasional": "g-internasional",
  "Ekonomi": "g-ekonomi",
  "Finansial": "g-finansial",
  "Teknologi": "g-teknologi",
  "Pendidikan": "g-pendidikan",
  "Karier": "g-karier",
  "Gaya Hidup": "g-gaya",
  "Entertainment": "g-entertainment",
  "Kesehatan": "g-kesehatan",
  "Olahraga": "g-olahraga",
  "Gaming & Esports": "g-gaming-esports",
  "Travel & Kuliner": "g-travel-kuliner",
  "Lingkungan & Sains": "g-lingkungan-sains",
  "Cek Fakta": "g-cekfakta",
  "Explainer": "g-explainer",
  "Opini": "g-opini"
};

export const SLUG_TO_CAT = Object.fromEntries(
  Object.entries(CAT_SLUG).map(([cat, slug]) => [slug, cat])
) as Record<string, Kategori>;

/** Semua berita yang sudah terbit (bukan draft), terbaru di atas. */
export async function getPosts() {
  const all = await getCollection('berita', ({ data }) => !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const postUrl = (id: string) => `/berita/${id}/`;
export const catUrl = (cat: Kategori) => `/kategori/${CAT_SLUG[cat]}/`;

export function fmtDate(d: Date) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
}

export function fmtDateTime(d: Date) {
  const tgl = fmtDate(d);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .format(d).replace('.', ':');
  return `${tgl}, ${jam} WIB`;
}

export function readMinutes(body?: string) {
  const words = (body ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
