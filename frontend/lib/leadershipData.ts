export interface LeadershipMember {
  name: string;
  designation: string;
  initials: string;
  photoUrl?: string;
  description: string;
  featured?: boolean;
}

export const PARISH_LEADERSHIP: LeadershipMember[] = [
  {
    name: 'Rev. C. Jebadurai, B.Com., B.D.',
    designation: 'Pastorate Chairman',
    initials: 'CJ',
    photoUrl: '/images/leadership/rev-jeyathurai.png',
    description: 'Leads Sunday worship, sacraments, pastoral care, and spiritual oversight of C.S.I. St. Michael and All Angels Church, Mudalur.',
    featured: true,
  },
  {
    name: 'Mr. J. Immanuel Peter',
    designation: 'Church Worker',
    initials: 'IP',
    photoUrl: '/images/leadership/immanuel-peter.png',
    description: 'Supports daily parish ministry, prayer gatherings, pastoral outreach, and congregational care.',
  },
];
