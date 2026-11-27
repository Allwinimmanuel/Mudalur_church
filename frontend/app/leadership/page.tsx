import React from 'react';
import { Users } from 'lucide-react';

const LEADERSHIP_ROLES = [
  {
    role: 'Presbyter-in-Charge / Pastor',
    description: 'Leads Sunday worship, sacraments, pastoral care, and spiritual oversight of the parish.',
  },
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

      <div className="max-w-5xl mx-auto px-4 py-14">
        <p className="text-center text-[#0B1F3A]/80 max-w-2xl mx-auto mb-10">
          Only verified and administrator-approved leadership profiles are published here.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {LEADERSHIP_ROLES.map((item) => (
            <div key={item.role} className="bg-[#F8F5EE] p-6 rounded-xl border border-[#D4AF37]/30">
              <div className="w-10 h-10 rounded-full bg-[#0B1F3A] text-[#D4AF37] flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-serif font-bold text-[#0B1F3A] mb-2">{item.role}</h2>
              <p className="text-sm text-[#0B1F3A]/80 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
