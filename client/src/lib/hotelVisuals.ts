import corridorHeroImg from '../assets/visuals/corridor-hero.jpg';
import hotelBoutiqueImg from '../assets/visuals/hotel-boutique.svg';
import hotelBusinessImg from '../assets/visuals/hotel-business.jpg';
import hotelCityImg from '../assets/visuals/hotel-city.jpg';
import hotelResortImg from '../assets/visuals/hotel-resort.svg';
import a1ResindaImg from '../assets/visuals/hotels/a1-resinda.webp';
import a1ResindaPoolImg from '../assets/visuals/hotels/a1-resinda-pool.jpg';
import a2MercureImg from '../assets/visuals/hotels/a2-mercure.jpg';
import a3NovotelImg from '../assets/visuals/hotels/a3-novotel.jpg';
import a4BritsImg from '../assets/visuals/hotels/a4-brits.jpg';
import a4BritsBallroomImg from '../assets/visuals/hotels/a4-brits-ballroom.jpg';
import a5SwissBelhotelImg from '../assets/visuals/hotels/a5-swiss-belhotel.jpg';
import a5SwissRoomImg from '../assets/visuals/hotels/a5-swiss-room.jpg';
import a6FavehotelImg from '../assets/visuals/hotels/a6-favehotel.jpg';
import a7AkshayaImg from '../assets/visuals/hotels/a7-akshaya.jpg';
import a8DelonixImg from '../assets/visuals/hotels/a8-delonix.jpg';
import a9BatiqaImg from '../assets/visuals/hotels/a9-batiqa.jpg';
import a10FrontOneBoutiqueImg from '../assets/visuals/hotels/a10-frontone-boutique.jpg';
import a10FrontOneCardImg from '../assets/visuals/hotels/a10-frontone-card.jpg';
import type { HotelRecord } from '@shared/types.ts';

export type HotelTypologyKey = 'resort' | 'business' | 'city' | 'boutique' | 'real';

export interface HotelVisualProfile {
  key: HotelTypologyKey;
  src: string;
  label: string;
  alt: string;
}

interface BaselineHotelPhotoEntry {
  src: string;
  matchKeyword: string;
  captionSubject: string;
}

const BASELINE_HOTEL_PHOTOS: Readonly<Record<string, BaselineHotelPhotoEntry>> = {
  A1: { src: a1ResindaImg, matchKeyword: 'resinda', captionSubject: 'Eksterior menara Resinda Hotel Karawang' },
  A2: { src: a2MercureImg, matchKeyword: 'mercure', captionSubject: 'Eksterior Mercure Karawang' },
  A3: { src: a3NovotelImg, matchKeyword: 'novotel', captionSubject: 'Eksterior Novotel Karawang' },
  A4: { src: a4BritsImg, matchKeyword: 'brits', captionSubject: 'Eksterior Brits Hotel Karawang' },
  A5: { src: a5SwissBelhotelImg, matchKeyword: 'swiss', captionSubject: 'Eksterior Swiss-Belhotel Karawang' },
  A6: { src: a6FavehotelImg, matchKeyword: 'favehotel', captionSubject: 'Eksterior Favehotel Karawang' },
  A7: { src: a7AkshayaImg, matchKeyword: 'akshaya', captionSubject: 'Area kolam & gedung Front One Akshaya Hotel Karawang' },
  A8: { src: a8DelonixImg, matchKeyword: 'delonix', captionSubject: 'Eksterior Delonix Hotel Karawang (Sedana Golf)' },
  A9: { src: a9BatiqaImg, matchKeyword: 'batiqa', captionSubject: 'Eksterior Batiqa Hotel & Apartments Karawang' },
  A10: { src: a10FrontOneBoutiqueImg, matchKeyword: 'boutique', captionSubject: 'Interior kamar Front One Boutique Hotel Karawang' },
};

export const CORRIDOR_HERO_VISUAL = {
  src: corridorHeroImg,
  alt: 'Ilustrasi editorial perjalanan wisatawan melintasi gerbang tol Karawang menuju jajaran hotel',
  caption: 'Ilustrasi Koridor Tol Karawang: perjalanan wisatawan dari akses gerbang tol menuju klaster hotel',
} as const;

export function getHotelVisualProfile(
  hotel: Pick<HotelRecord, 'code' | 'name' | 'area' | 'starClass' | 'roomRateIdr' | 'tollDistanceKm' | 'facilities'>,
): HotelVisualProfile {
  const realPhoto = BASELINE_HOTEL_PHOTOS[hotel.code];
  if (realPhoto && hotel.name.toLowerCase().includes(realPhoto.matchKeyword)) {
    return {
      key: 'real',
      src: realPhoto.src,
      label: `Foto Properti: ${hotel.name} · ${hotel.area}`,
      alt: `${realPhoto.captionSubject} di kawasan ${hotel.area}`,
    };
  }

  const hasPremium = hotel.facilities.includes('fasilitas_premium');
  const hasMeeting = hotel.facilities.includes('ruang_pertemuan');
  const hasShuttle = hotel.facilities.includes('layanan_antar_jemput');

  if (hotel.starClass >= 4 && hasPremium && (hotel.roomRateIdr >= 750_000 || hasShuttle)) {
    return {
      key: 'resort',
      src: hotelResortImg,
      label: 'Ilustrasi Tipologi: Resort & Fasilitas Premium',
      alt: `Ilustrasi tipologi hotel resort dan fasilitas premium untuk ${hotel.name}`,
    };
  }

  if (hotel.starClass >= 4 || (hotel.tollDistanceKm <= 2.5 && hasMeeting)) {
    return {
      key: 'business',
      src: hotelBusinessImg,
      label: 'Ilustrasi Tipologi: Hotel Bisnis Koridor Tol',
      alt: `Ilustrasi tipologi hotel bisnis dekat akses tol untuk ${hotel.name}`,
    };
  }

  if (hotel.starClass === 3) {
    return {
      key: 'city',
      src: hotelCityImg,
      label: 'Ilustrasi Tipologi: Hotel Modern Perkotaan',
      alt: `Ilustrasi tipologi hotel perkotaan modern untuk ${hotel.name}`,
    };
  }

  return {
    key: 'boutique',
    src: hotelBoutiqueImg,
    label: 'Ilustrasi Tipologi: Boutique & Ekonomis',
    alt: `Ilustrasi tipologi hotel boutique untuk ${hotel.name}`,
  };
}

export interface HotelGallerySlide {
  src: string;
  caption: string;
  alt: string;
}

const EXTRA_VERIFIED_PHOTOS: Readonly<Record<string, { matchKeyword: string; slides: readonly HotelGallerySlide[] }>> = {
  A1: {
    matchKeyword: 'resinda',
    slides: [
      {
        src: a1ResindaPoolImg,
        caption: 'Kolam Lagoon & Taman',
        alt: 'Area kolam renang lagoon Resinda Hotel Karawang',
      },
    ],
  },
  A4: {
    matchKeyword: 'brits',
    slides: [
      {
        src: a4BritsBallroomImg,
        caption: 'Ballroom & Ruang Pertemuan',
        alt: 'Ruang ballroom dan pertemuan Brits Hotel Karawang',
      },
    ],
  },
  A5: {
    matchKeyword: 'swiss',
    slides: [
      {
        src: a5SwissRoomImg,
        caption: 'Kamar Superior Queen',
        alt: 'Interior kamar Superior Queen Swiss-Belhotel Karawang',
      },
    ],
  },
  A10: {
    matchKeyword: 'boutique',
    slides: [
      {
        src: a10FrontOneCardImg,
        caption: 'Akses Kartu Kunci & Layanan',
        alt: 'Kartu kunci kamar resmi Front One Boutique Hotel Karawang',
      },
    ],
  },
};

export function getHotelGallery(
  hotel: Pick<HotelRecord, 'code' | 'name' | 'area' | 'starClass' | 'roomRateIdr' | 'tollDistanceKm' | 'facilities'>,
): HotelGallerySlide[] {
  const primary = getHotelVisualProfile(hotel);
  const slides: HotelGallerySlide[] = [
    {
      src: primary.src,
      caption: primary.key === 'real' ? 'Foto Properti Asli' : 'Ilustrasi Tipologi',
      alt: primary.alt,
    },
  ];
  const extra = EXTRA_VERIFIED_PHOTOS[hotel.code];
  if (extra && hotel.name.toLowerCase().includes(extra.matchKeyword)) {
    slides.push(...extra.slides);
  }
  return slides;
}
