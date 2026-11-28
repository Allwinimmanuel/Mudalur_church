'use client';

import React, { useState } from 'react';

export interface VerifiedChurchPhoto {
  id: number;
  imageTitle: string;
  imageCategory: 'HERO' | 'EXTERIOR' | 'INTERIOR' | 'ARCHITECTURE' | 'FESTIVAL' | 'GALLERY';
  imageUrl: string;
  description: string;
  source: string;
  photographer: string;
  license: string;
}

// Verified photographs of C.S.I. St. Michael and All Angels Church, Mudalur
export const VERIFIED_MUDALUR_PHOTOS: Record<string, VerifiedChurchPhoto> = {
  HERO: {
    id: 1,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Tower (Illuminated), Mudalur',
    imageCategory: 'HERO',
    imageUrl: '/images/church/mudalur-tower-illuminated.jpg',
    description: 'Illuminated Gothic church tower of C.S.I. St. Michael and All Angels Church, Mudalur at dusk.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  EXTERIOR: {
    id: 2,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Tower, Mudalur',
    imageCategory: 'EXTERIOR',
    imageUrl: '/images/church/mudalur-tower-day.jpg',
    description: 'Daytime view of the iconic yellow Gothic tower of C.S.I. St. Michael and All Angels Church, Mudalur.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  INTERIOR: {
    id: 3,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Altar & Sanctuary, Mudalur',
    imageCategory: 'INTERIOR',
    imageUrl: '/images/church/mudalur-interior.jpg',
    description: 'Sanctuary and nave interior of St. Michael and All Angels Church, Mudalur.',
    source: 'https://commons.wikimedia.org/wiki/File:St.Michael%27s_and_all_Angels_Church_(inside_view),_Mudalur_2012.JPG',
    photographer: 'Wikimedia Commons Contributor',
    license: 'CC BY-SA 3.0',
  },
  ARCHITECTURE: {
    id: 4,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Sunset View, Mudalur',
    imageCategory: 'ARCHITECTURE',
    imageUrl: '/images/church/mudalur-tower-sunset.jpg',
    description: 'Gothic spire and clock tower of C.S.I. St. Michael and All Angels Church, Mudalur.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  MONSOON: {
    id: 5,
    imageTitle: 'C.S.I. St. Michael and All Angels Church in Monsoon Rain, Mudalur',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/mudalur-tower-monsoon.jpg',
    description: 'Avenue leading to C.S.I. St. Michael and All Angels Church, Mudalur during monsoon rain.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  DUSK: {
    id: 6,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Evening Prayer, Mudalur',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/mudalur-tower-dusk.jpg',
    description: 'Worshippers entering C.S.I. St. Michael and All Angels Church, Mudalur at dusk.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  FESTIVAL: {
    id: 7,
    imageTitle: 'Mudalur Annual Church Festival Skyline',
    imageCategory: 'FESTIVAL',
    imageUrl: '/images/church/mudalur-festival-skyline.jpg',
    description: 'Aerial sunset view of Mudalur with the church spire and annual festival.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  GALLERY_1: {
    id: 8,
    imageTitle: 'C.S.I. St. Michael and All Angels Church Spire & Clock Tower',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/gallery-1.jpg',
    description: 'Sunlit view of the Gothic clock tower framed by lush greenery.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  GALLERY_2: {
    id: 9,
    imageTitle: 'Mudalur Church Avenue at Sunset',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/gallery-2.jpg',
    description: 'Golden sunset reflection along the avenue leading to the church.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  GALLERY_3: {
    id: 10,
    imageTitle: 'Side Sanctuary & Buttress Architecture',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/gallery-3.jpg',
    description: 'Historic stone and brick buttress architecture of Mudalur Church.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  GALLERY_4: {
    id: 11,
    imageTitle: 'Rainbow Over C.S.I. St. Michael and All Angels Church',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/gallery-4.jpg',
    description: 'Rainbow arching over the church spire at sunset.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
  GALLERY_5: {
    id: 12,
    imageTitle: 'Moonlit Night View of Mudalur Church',
    imageCategory: 'GALLERY',
    imageUrl: '/images/church/gallery-5.jpg',
    description: 'Illuminated church tower under a full moon night sky.',
    source: 'Church Archive (Uploaded)',
    photographer: 'Mudalur Parish Archive',
    license: 'Parish Approved',
  },
};

export function ChurchImage({
  src,
  alt,
  className = '',
  attribution,
  fit = 'contain',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  attribution?: string;
  fit?: 'contain' | 'cover';
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F8F5EE] border border-[#D4AF37]/30 text-[#0B1F3A] p-6 text-center ${className}`}
      >
        <span className="text-xs uppercase tracking-widest text-[#B8860B] font-semibold mb-1">
          C.S.I. St. Michael &amp; All Angels Church
        </span>
        <p className="text-sm text-[#0B1F3A]/75 font-medium">Church photograph will be updated soon.</p>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0B1F3A]/95 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
      />
      {attribution && (
        <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">
          {attribution}
        </span>
      )}
    </div>
  );
}
