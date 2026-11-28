import React from 'react';
import { Users } from 'lucide-react';
import { PARISH_LEADERSHIP } from '@/lib/leadershipData';

const MINISTRY_COMMITTEES = [
  {
    role: 'Church Pastorate Committee',
    description: 'Elected lay leaders overseeing church administration, stewardship, and parish ministries.',
  },
  {
    role: 'Choir & Music Ministry',
    description: 'Leads congregational singing in Tamil and English during worship services and festivals.',
  },
  {
    role: 'Youth, Women & Children Ministries',
    description: 'Coordinates Sunday School, Youth Fellowship, Women’s Fellowship, and outreach programs.',
  },
];

export default function LeadershipPage() {
  return (
    <div className="bg-white">
      <div className="bg-[#0B1F3A] text-white py-14 px-4 text-center">
        <p className="text-xs uppercase tracking-widest text-[#D4AF37] font-semibold">Parish Governance</p>
        <h1 className="text-3xl sm:text-4xl font-serif font-bold mt-2">Church Leadership</h1>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-14 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PARISH_LEADERSHIP.map((leader) => (
            <div
              key={leader.name}
              className={`p-6 rounded-2xl border ${
                leader.featured
                  ? 'bg-[#0B1F3A] text-white border-[#D4AF37]'
                  : 'bg-[#F8F5EE] text-[#0B1F3A] border-[#D4AF37]/40'
              } shadow-sm`}
            >
              <div className="flex items-center gap-4 mb-4">
                {leader.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={leader.photoUrl}
                    alt={leader.name}
                    className="w-16 h-16 rounded-full object-cover border-2 border-[#D4AF37] shrink-0"
                  />
                ) : (
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center font-serif font-bold text-lg border shrink-0 ${
                      leader.featured
                        ? 'bg-[#D4AF37]/20 text-[#D4AF37] border-[#D4AF37]'
                        : 'bg-[#0B1F3A] text-[#D4AF37] border-[#D4AF37]/50'
                    }`}
                  >
                    {leader.initials}
                  </div>
                )}
                <div>
                  <div className="text-xs uppercase tracking-widest font-semibold text-[#D4AF37]">
                    {leader.designation}
                  </div>
                  <h2 className="text-xl font-serif font-bold mt-0.5">{leader.name}</h2>
                </div>
              </div>
              <p className={`text-sm leading-relaxed ${leader.featured ? 'text-white/80' : 'text-[#0B1F3A]/80'}`}>
                {leader.description}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MINISTRY_COMMITTEES.map((item) => (
            <div key={item.role} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
              <div className="w-10 h-10 rounded-full bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-serif font-bold text-[#0B1F3A] mb-2">{item.role}</h3>
              <p className="text-sm text-[#0B1F3A]/80 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
