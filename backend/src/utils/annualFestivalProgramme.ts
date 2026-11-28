export interface AnnualProgrammeTemplateItem {
  month: number; // 1-12
  day: number;   // 1-31
  time: string;
  name: string;
  categoryGroup: string;
  needsVerification?: boolean;
}

export const ANNUAL_FESTIVAL_PROGRAMME_TEMPLATE: AnnualProgrammeTemplateItem[] = [
  { month: 9, day: 23, time: '7:00 PM', name: 'Divine Healing Worship Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 24, time: '10:00 AM', name: 'Fasting Prayer Meeting', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 25, time: '7:00 PM', name: 'TNDTA Boys and Girls Primary Schools Annual Day', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 26, time: '7:00 PM', name: 'Convention Meeting', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 27, time: '9:00 AM', name: 'Sunday Worship Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 27, time: '2:00 PM', name: 'Confirmation Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 27, time: '7:00 PM', name: 'Convention Meeting', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 28, time: '5:00 AM', name: 'Harvest Festival and Holy Communion Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 28, time: '8:00 AM', name: '[Verify] Missionary Support Sales Festival', categoryGroup: 'Annual Festival Programme', needsVerification: true },
  { month: 9, day: 28, time: '2:00 PM', name: 'Bible Examination', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 28, time: '7:00 PM', name: 'Church Worship Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 29, time: '3:00 AM', name: '227th Church Dedication Festival and Holy Communion Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 29, time: '5:00 PM', name: 'Holy Baptism Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 29, time: '7:00 PM', name: 'TNDTA St. Michael Higher Secondary School Annual Day', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 30, time: '4:00 AM', name: '143rd Asanam Festival and Holy Communion Service', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 30, time: '5:00 PM', name: 'Asanam Feast', categoryGroup: 'Annual Festival Programme' },
  { month: 9, day: 30, time: '9:00 PM', name: 'Thanksgiving Worship Service', categoryGroup: 'Annual Festival Programme' },
  { month: 10, day: 1, time: '5:00 AM', name: 'Promise Holy Communion Service', categoryGroup: 'Annual Festival Programme' },
  { month: 10, day: 1, time: '9:00 AM', name: 'Asanam Remaining Items Auction', categoryGroup: 'Annual Festival Programme' },
  { month: 10, day: 1, time: '4:00 PM', name: 'Sports and Games', categoryGroup: 'Annual Festival Programme' },
  { month: 10, day: 2, time: '10:00 AM', name: '[Verify] Special Programme / Youth Camp', categoryGroup: 'Annual Festival Programme', needsVerification: true },
];

export function buildAnnualProgrammeForYear(year: number) {
  return ANNUAL_FESTIVAL_PROGRAMME_TEMPLATE.map((item) => ({
    ...item,
    startDate: new Date(Date.UTC(year, item.month - 1, item.day)),
  }));
}
