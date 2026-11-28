'use client';

import React from 'react';
import { ChurchImage, VERIFIED_MUDALUR_PHOTOS } from '@/lib/churchMedia';

const HISTORICAL_MILESTONES = [
  {
    year: '1797',
    title: 'Early Christian Movement in Tirunelveli',
    detail:
      'In March 1797, local converts in southeastern Tirunelveli placed themselves under Christian instruction with the support of the Society for Promoting Christian Knowledge (SPCK), guided by catechist Sundaranandam David (trained by C.F. Schwarz in Thanjavur) and native missionary Satyanathan.',
  },
  {
    year: 'August 1799',
    title: 'Founding of Mudalur — "The First Village"',
    detail:
      'Under the leadership of Sundaranandam David, land was purchased in August 1799 in the name of Rev. J.C. Jeanaicke (with support including a donation from Captain Everest) to form a "Village of Refuge". Named Mudalur ("First Town" or "First Village" in Tamil), it became the first purely Christian settlement in South India, with its first palm-leaf church built soon after.',
  },
  {
    year: '1816',
    title: 'Brick-and-Mortar Church & Parish Growth',
    detail:
      'As the congregation grew, sturdier structures replaced the early palm-leaf church—including a brick-and-mortar sanctuary built around 1816—while Mudalur flourished as a centre of Christian education and Tamil hymnody.',
  },
  {
    year: 'Nov 30, 1883',
    title: 'Dedication of St. Michael & All Angels Church',
    detail:
      'The present grand Gothic-style Church of St. Michael and All Angels was constructed under the guidance of Rev. H.B. Norman and dedicated on November 30, 1883, featuring its iconic towering spire, four-faced clock tower, and spacious nave.',
  },
  {
    year: '1947 – Present',
    title: 'Church of South India (Tirunelveli Diocese)',
    detail:
      'With the formation of the Church of South India in 1947, the parish became part of the C.S.I. Tirunelveli Diocese (now in Thoothukudi District, Tamil Nadu). Today it continues to celebrate its annual St. Michael & All Angels Festival with vibrant worship and community fellowship.',
  },
];

export default function HistoryPage() {
  return (
    <div className="bg-white">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Heritage &amp; Architecture</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">
          Church History &amp; Architecture
        </h1>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-14 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <ChurchImage
            src={VERIFIED_MUDALUR_PHOTOS.ARCHITECTURE.imageUrl}
            alt={VERIFIED_MUDALUR_PHOTOS.ARCHITECTURE.imageTitle}
            className="h-80 rounded-xl shadow-md border border-[#D4AF37]/30"
          />
          <div>
            <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-4">
              Gothic Tower &amp; Sacred Architecture
            </h2>
            <p className="text-[#0B1F3A]/80 leading-relaxed mb-4">
              C.S.I. St. Michael and All Angels Church in Mudalur is renowned for its stately
              Gothic-inspired bell tower, pointed lancet windows, and soaring interior arches.
              The church building stands as a lasting testimony to the faith and craftsmanship of
              the early Christian community in Tirunelveli.
            </p>
            <p className="text-[#0B1F3A]/80 leading-relaxed">
              Verified historical records and archival photographs can be updated and expanded
              directly by authorized church administrators through the Church Media &amp; Content
              management system.
            </p>
          </div>
        </div>

        {/* Historical Timeline */}
        <section>
          <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] text-center mb-8">
            Historical Milestones of Mudalur
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {HISTORICAL_MILESTONES.map((m) => (
              <div key={m.year} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
                <span className="inline-block text-xs font-bold uppercase tracking-widest bg-[#0B1F3A] text-[#D4AF37] px-3 py-1 rounded mb-3">
                  {m.year}
                </span>
                <h3 className="text-lg font-serif font-bold text-[#0B1F3A] mb-2">{m.title}</h3>
                <p className="text-sm text-[#0B1F3A]/80 leading-relaxed">{m.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-2xl font-serif font-bold text-[#0B1F3A] mb-4">
              Sanctuary Interior
            </h2>
            <p className="text-[#0B1F3A]/80 leading-relaxed">
              The spacious nave and chancel welcome hundreds of worshippers each Sunday. Traditional
              wooden pews, arched clerestory windows, and the central altar create a reverent
              atmosphere for Holy Communion, choir worship, and annual parish festivals.
            </p>
          </div>
          <ChurchImage
            src={VERIFIED_MUDALUR_PHOTOS.INTERIOR.imageUrl}
            alt={VERIFIED_MUDALUR_PHOTOS.INTERIOR.imageTitle}
            className="h-80 rounded-xl shadow-md border border-[#D4AF37]/30"
            attribution="Wikimedia Commons (CC BY-SA 3.0)"
          />
        </div>
      </div>
    </div>
  );
}
