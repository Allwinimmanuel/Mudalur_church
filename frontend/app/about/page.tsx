'use client';

import React from 'react';
import { ChurchImage, VERIFIED_MUDALUR_PHOTOS } from '@/lib/churchMedia';

export default function AboutPage() {
  return (
    <div className="bg-white">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">About Our Parish</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">
          C.S.I. St. Michael and All Angels Church, Mudalur
        </h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-14 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-4">Our Church</h2>
            <p className="text-[#0B1F3A]/80 leading-relaxed mb-4">
              Located in Mudalur, Thoothukudi District, Tamil Nadu, C.S.I. St. Michael and All
              Angels Church is part of the Church of South India (Tirunelveli Diocese). For
              generations, the church has served as a spiritual anchor for the Christian community
              of Mudalur and surrounding villages.
            </p>
            <p className="text-[#0B1F3A]/80 leading-relaxed">
              Our congregation gathers regularly for Tamil and English worship, Holy Communion,
              Bible study, youth fellowship, women&apos;s fellowship, and community outreach.
            </p>
          </div>
          <ChurchImage
            src={VERIFIED_MUDALUR_PHOTOS.EXTERIOR.imageUrl}
            alt={VERIFIED_MUDALUR_PHOTOS.EXTERIOR.imageTitle}
            className="h-80 rounded-xl shadow-md border border-[#D4AF37]/30"
            attribution="Wikimedia Commons (CC BY-SA 4.0)"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30">
            <h3 className="text-xl font-serif font-bold text-[#0B1F3A] mb-3">Our Mission</h3>
            <p className="text-[#0B1F3A]/80 leading-relaxed">
              To proclaim the Gospel of Jesus Christ in word and deed, nurture believers in
              scriptural faith and Tamil Christian heritage, and serve our neighbours with
              compassion and humility.
            </p>
          </div>
          <div className="bg-[#F8F5EE] p-8 rounded-xl border border-[#D4AF37]/30">
            <h3 className="text-xl font-serif font-bold text-[#0B1F3A] mb-3">Our Vision</h3>
            <p className="text-[#0B1F3A]/80 leading-relaxed">
              A Christ-centred, prayerful, and united parish where every family grows in grace,
              equips the next generation for ministry, and reflects God&apos;s love in Mudalur and
              beyond.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
