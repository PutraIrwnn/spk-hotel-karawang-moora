import type { HotelRecord } from '@shared/types.ts';

export interface HotelContactInfo {
  matchKeyword: string;
  websiteUrl?: string;
  websiteLabel?: string;
  phone?: string;
  phoneHref?: string;
  whatsapp?: string;
  whatsappHref?: string;
  whatsappNote?: string;
  email?: string;
  instagramHandle?: string;
  instagramUrl?: string;
  groupLabel?: string;
}

function buildWaLink(digits: string, hotelName: string): string {
  const text = encodeURIComponent(
    `Halo ${hotelName}, saya ingin menanyakan ketersediaan kamar dan tarif terbaru. Terima kasih.`,
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export const BASELINE_HOTEL_CONTACTS: Readonly<Record<string, HotelContactInfo>> = {
  A1: {
    matchKeyword: 'resinda',
    groupLabel: 'Managed by Padma Hotels',
    websiteUrl: 'https://resindahotel.com',
    websiteLabel: 'resindahotel.com',
    phone: '+62 267 862 2000',
    phoneHref: 'tel:+622678622000',
    whatsapp: '+62 811 1272 723',
    whatsappHref: buildWaLink('628111272723', 'Resinda Hotel Karawang'),
    email: 'reservation@resindahotel.com',
    instagramHandle: '@resindahotel',
    instagramUrl: 'https://www.instagram.com/resindahotel/',
  },
  A2: {
    matchKeyword: 'mercure',
    groupLabel: 'Accor Live Limitless',
    websiteUrl: 'https://all.accor.com/hotel/9019/index.en.shtml',
    websiteLabel: 'all.accor.com (Mercure Karawang)',
    phone: '+62 267 863 8888',
    phoneHref: 'tel:+622678638888',
    email: 'reservation@mercure-karawang.com',
    instagramHandle: '@mercurekarawang',
    instagramUrl: 'https://www.instagram.com/mercurekarawang/',
  },
  A3: {
    matchKeyword: 'novotel',
    groupLabel: 'Accor Live Limitless',
    websiteUrl: 'https://all.accor.com/hotel/B3Z6/index.en.shtml',
    websiteLabel: 'all.accor.com (Novotel Karawang)',
    phone: '+62 267 648 3333',
    phoneHref: 'tel:+622676483333',
    instagramHandle: '@novotelkarawang',
    instagramUrl: 'https://www.instagram.com/novotelkarawang/',
  },
  A4: {
    matchKeyword: 'brits',
    groupLabel: 'Brits Hotels',
    websiteUrl: 'https://hotel.britskarawang.com/',
    websiteLabel: 'hotel.britskarawang.com',
    phone: '+62 267 863 2255',
    phoneHref: 'tel:+622678632255',
    whatsapp: '+62 811 1001 3268',
    whatsappHref: buildWaLink('6281110013268', 'Brits Hotel Karawang'),
    email: 'reservation@britshotels.com',
    instagramHandle: '@britshotelkarawang',
    instagramUrl: 'https://www.instagram.com/britshotelkarawang/',
  },
  A5: {
    matchKeyword: 'swiss',
    groupLabel: 'Swiss-Belhotel International',
    websiteUrl: 'https://www.swiss-belhotel.com/en-id/swiss-belhotel-karawang',
    websiteLabel: 'swiss-belhotel.com',
    phone: '+62 267 864 1000',
    phoneHref: 'tel:+622678641000',
    whatsapp: '+62 811 100 0859',
    whatsappHref: buildWaLink('628111000859', 'Swiss-Belhotel Karawang'),
    whatsappNote: 'Swiss-Café / F&B',
    email: 'karawang@swiss-belhotel.com',
    instagramHandle: '@swissbelhotel.karawang',
    instagramUrl: 'https://www.instagram.com/swissbelhotel.karawang/',
  },
  A6: {
    matchKeyword: 'favehotel',
    groupLabel: 'Archipelago International',
    websiteUrl: 'https://www.favehotels.com',
    websiteLabel: 'favehotels.com',
    phone: '+62 267 841 7287',
    phoneHref: 'tel:+622678417287',
    whatsapp: '+62 856 9188 1681',
    whatsappHref: buildWaLink('6285691881681', 'favehotel Karawang'),
    email: 'karawanginfo@favehotels.com',
    instagramHandle: '@favekarawang',
    instagramUrl: 'https://www.instagram.com/favekarawang/',
  },
  A7: {
    matchKeyword: 'akshaya',
    groupLabel: 'Azana Hotels & Resorts',
    websiteUrl: 'https://azanahotel.com',
    websiteLabel: 'azanahotel.com',
    phone: '+62 267 840 3555',
    phoneHref: 'tel:+622678403555',
    whatsapp: '+62 878 8998 3555',
    whatsappHref: buildWaLink('6287889983555', 'Front One Akshaya Hotel Karawang'),
    email: 'reservation@akshayahotelkarawang.com',
    instagramHandle: '@frontoneakshaya.karawang',
    instagramUrl: 'https://www.instagram.com/frontoneakshaya.karawang/',
  },
  A8: {
    matchKeyword: 'delonix',
    groupLabel: 'AYANA Hospitality',
    websiteUrl: 'https://www.delonixhotel.com',
    websiteLabel: 'delonixhotel.com',
    phone: '+62 267 644 370',
    phoneHref: 'tel:+62267644370',
    whatsapp: '+62 821 1201 2077',
    whatsappHref: buildWaLink('6282112012077', 'Delonix Hotel Karawang'),
    email: 'info@delonixhotel.com',
  },
  A9: {
    matchKeyword: 'batiqa',
    groupLabel: 'BATIQA Hotels',
    websiteUrl: 'https://www.batiqa.com/en/karawang',
    websiteLabel: 'batiqa.com/en/karawang',
    phone: '+62 21 3005 0400',
    phoneHref: 'tel:+622130050400',
    whatsapp: '+62 811 1117 930',
    whatsappHref: buildWaLink('628111117930', 'BATIQA Hotel & Apartments Karawang'),
    email: 'reservation.karawang@batiqa.com',
    instagramHandle: '@batiqahotels',
    instagramUrl: 'https://www.instagram.com/batiqahotels/',
  },
  A10: {
    matchKeyword: 'boutique',
    groupLabel: 'Azana Hospitality',
    websiteUrl: 'https://frontoneboutiquekarawang.com',
    websiteLabel: 'frontoneboutiquekarawang.com',
    phone: '+62 267 840 8286',
    phoneHref: 'tel:+622678408286',
    whatsapp: '+62 813 1753 9995',
    whatsappHref: buildWaLink('6281317539995', 'Front One Boutique Hotel Karawang'),
    email: 'info@frontoneboutiquekarawang.com',
  },
};

export function getHotelContactInfo(
  hotel: Pick<HotelRecord, 'code' | 'name'>,
): HotelContactInfo | null {
  const entry = BASELINE_HOTEL_CONTACTS[hotel.code];
  if (!entry) return null;
  if (!hotel.name.toLowerCase().includes(entry.matchKeyword)) return null;
  return entry;
}

export function getGooglePhotosSearchUrl(
  hotel: Pick<HotelRecord, 'name' | 'area'>,
): string {
  const q = encodeURIComponent(`${hotel.name} Karawang foto`);
  return `https://www.google.com/search?tbm=isch&q=${q}`;
}

export function getGoogleReviewsUrl(
  hotel: Pick<HotelRecord, 'name'>,
): string {
  const q = encodeURIComponent(`${hotel.name}, Karawang, Jawa Barat`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}
