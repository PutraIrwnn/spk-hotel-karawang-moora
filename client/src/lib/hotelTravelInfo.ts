import type { HotelRecord } from '@shared/types.ts';

export interface HotelTravelTips {
  matchKeyword: string;
  checkIn: string;
  checkOut: string;
  nearbyHighlights: readonly string[];
  tollTip: string;
}

const BASELINE_TRAVEL_TIPS: Readonly<Record<string, HotelTravelTips>> = {
  A1: {
    matchKeyword: 'resinda',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Akses langsung Resinda Park Mall', '±10 mnt ke kawasan KIIC', '±15 mnt ke Stasiun Karawang'],
    tollTip: 'Keluar GT Karawang Barat lalu belok ke koridor Interchange; hindari jam padat 07:00–08:30 saat shift pabrik.',
  },
  A2: {
    matchKeyword: 'mercure',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Kawasan Galuh Mas', '±8 mnt ke KCP Mall & Wonderland Waterpark', '±12 mnt ke Stasiun Karawang'],
    tollTip: 'Akses lewat Interchange Karawang Barat & Jl. Arteri Galuh Mas; jalur paling ramai sore 16:30–18:00.',
  },
  A3: {
    matchKeyword: 'novotel',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Paling dekat GT Karawang Barat', '±10 mnt ke KIIC & Sedana Golf', '±18 mnt ke pusat kota'],
    tollTip: 'Lokasi tepat di jalur utama Interchange KM 47 — sangat efisien untuk transit cepat ke tol Jakarta–Cikampek.',
  },
  A4: {
    matchKeyword: 'brits',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Koridor Tarumanegara / Resinda', '±6 mnt ke Resinda Park Mall', '±12 mnt ke KIIC'],
    tollTip: 'Gunakan GT Karawang Barat menuju Jl. Tarumanegara; akses mulus di luar jam sibuk pabrik pagi/sore.',
  },
  A5: {
    matchKeyword: 'swiss',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Koridor Ahmad Yani / pusat kota', '±8 mnt ke Stasiun Karawang', '±12 mnt ke Karawang Central Plaza'],
    tollTip: 'Dari GT Karawang Barat lewat jalur Arteri Karawang Barat; cocok bila agenda utama di pusat kota atau stasiun.',
  },
  A6: {
    matchKeyword: 'favehotel',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Jl. Arteri Karawang Barat', '±8 mnt ke kawasan industri KIIC', '±10 mnt ke Resinda Park Mall'],
    tollTip: 'Dekat bundaran Interchange Karawang Barat sehingga memudahkan berangkat pagi ke kawasan industri.',
  },
  A7: {
    matchKeyword: 'akshaya',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Jl. Raya Telukjambe Timur', '±10 mnt ke kawasan industri Suryacipta', '±12 mnt ke area kuliner Telukjambe'],
    tollTip: 'Bisa diakses via GT Karawang Timur (KM 54) maupun GT Karawang Barat tergantung arah kedatangan.',
  },
  A8: {
    matchKeyword: 'delonix',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Area hijau Sedana Golf & KIIC', '±5 mnt ke GT Karawang Barat', 'Suasana tenang jauh dari kebisingan kota'],
    tollTip: 'Masuk lewat kawasan Interchange Karawang Barat arah Sedana Golf; sangat ideal untuk perjalanan bisnis KIIC.',
  },
  A9: {
    matchKeyword: 'batiqa',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Di dalam kawasan Suryacipta City of Industry', '±7 mnt ke GT Karawang Timur (KM 54)', 'Cocok untuk dinas & long-stay'],
    tollTip: 'Paling praktis lewat GT Karawang Timur (KM 54); hemat waktu tempuh bila agenda di Suryacipta atau Klari.',
  },
  A10: {
    matchKeyword: 'boutique',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: ['Koridor Tarumanegara / Telukjambe', '±7 mnt ke Resinda Park Mall', '±10 mnt ke Galuh Mas'],
    tollTip: 'Akses terdekat via GT Karawang Barat lalu masuk Jl. Tarumanegara.',
  },
};

export function getHotelTravelTips(
  hotel: Pick<HotelRecord, 'code' | 'name' | 'nearestTollGate'>,
): HotelTravelTips {
  const entry = BASELINE_TRAVEL_TIPS[hotel.code];
  if (entry && hotel.name.toLowerCase().includes(entry.matchKeyword)) {
    return entry;
  }
  return {
    matchKeyword: '',
    checkIn: '14:00 WIB',
    checkOut: '12:00 WIB',
    nearbyHighlights: [
      `Akses utama melalui ${hotel.nearestTollGate}`,
      'Konfirmasi ketersediaan & jadwal check-in langsung ke pihak hotel',
    ],
    tollTip: `Rencanakan keberangkatan di luar jam sibuk pabrik (07:00–08:30 & 16:30–18:00) di sekitar ${hotel.nearestTollGate}.`,
  };
}
