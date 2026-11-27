'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { ChurchImage, VERIFIED_MUDALUR_PHOTOS } from '@/lib/churchMedia';

interface GalleryItem {
  id: number;
  title: string;
  category: string;
  imageUrl: string;
  albumYear?: number;
}

export default function GalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);

  useEffect(() => {
    api.get('/gallery').then((r) => setItems(r.data)).catch(() => {});
  }, []);

  const verifiedList = Object.values(VERIFIED_MUDALUR_PHOTOS);

  return (
    <div className="bg-white min-h-[70vh]">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Verified Church Archives</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Church Photo Gallery</h1>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <h2 className="text-xl font-serif font-bold text-[#0B1F3A] mb-6">
          C.S.I. St. Michael &amp; All Angels Church, Mudalur
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {verifiedList.map((photo) => (
            <div key={photo.id} className="bg-[#F8F5EE] rounded-xl overflow-hidden border border-[#D4AF37]/30">
              <ChurchImage
                src={photo.imageUrl}
                alt={photo.imageTitle}
                className="h-[460px]"
                fit="contain"
                attribution={photo.license}
              />
              <div className="p-4">
                <h3 className="font-bold text-[#0B1F3A]">{photo.imageTitle}</h3>
                <p className="text-xs text-[#0B1F3A]/75 mt-1">{photo.description}</p>
              </div>
            </div>
          ))}
        </div>

        {items.length > 0 && (
          <>
            <h2 className="text-xl font-serif font-bold text-[#0B1F3A] mb-6">Parish Event Albums</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((g) => (
                <div key={g.id} className="bg-[#F8F5EE] rounded-xl overflow-hidden border border-[#D4AF37]/30">
                  <ChurchImage src={g.imageUrl} alt={g.title} className="h-56" />
                  <div className="p-4">
                    <span className="text-[11px] uppercase font-semibold text-[#B8860B]">
                      {g.category} {g.albumYear ? `• ${g.albumYear}` : ''}
                    </span>
                    <h3 className="font-bold text-[#0B1F3A] mt-1">{g.title}</h3>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
