import corridorHeroImg from '../assets/visuals/corridor-hero.jpg';
import hotelBoutiqueImg from '../assets/visuals/hotel-boutique.svg';
import hotelBusinessImg from '../assets/visuals/hotel-business.jpg';
import hotelCityImg from '../assets/visuals/hotel-city.jpg';
import hotelResortImg from '../assets/visuals/hotel-resort.svg';
import type { HotelRecord } from '@shared/types.ts';

export type HotelTypologyKey = 'resort' | 'business' | 'city' | 'boutique';

export interface HotelVisualProfile {
  key: HotelTypologyKey;
  src: string;
  label: string;
  alt: string;
}

export const CORRIDOR_HERO_VISUAL = {
  src: corridorHeroImg,
  alt: 'Ilustrasi editorial perjalanan wisatawan melintasi gerbang tol Karawang menuju jajaran hotel',
  caption: 'Ilustrasi Koridor Tol Karawang: perjalanan wisatawan dari akses gerbang tol menuju klaster hotel',
} as const;

export function getHotelVisualProfile(
  hotel: Pick<HotelRecord, 'name' | 'starClass' | 'roomRateIdr' | 'tollDistanceKm' | 'facilities'>,
): HotelVisualProfile {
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
