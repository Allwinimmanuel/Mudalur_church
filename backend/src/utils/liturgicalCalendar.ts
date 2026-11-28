export interface LiturgicalObservance {
  observanceKey: string;
  calendarYear: number;
  name: string;
  categoryGroup: 'Liturgical';
  startDate: Date;
  bibleReference: string;
  description: string;
  isCalculated: boolean;
}

/**
 * Anonymous Gregorian Easter computus (Meeus/Jones/Butcher).
 * Returns UTC midnight Date to avoid timezone-related date shifts.
 */
export function calculateEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

/**
 * First Sunday of Advent: Sunday nearest to St. Andrew's Day (Nov 30),
 * i.e. 4th Sunday before Christmas Day (Dec 25).
 */
export function calculateFirstAdventSunday(year: number): Date {
  const christmas = new Date(Date.UTC(year, 11, 25));
  const dow = christmas.getUTCDay(); // 0=Sun..6=Sat
  const daysBackTo4thAdvent = dow === 0 ? 7 : dow;
  const fourthAdvent = addUtcDays(christmas, -daysBackTo4thAdvent);
  return addUtcDays(fourthAdvent, -21);
}

export function generateLiturgicalObservances(year: number): LiturgicalObservance[] {
  const easter = calculateEasterSunday(year);
  const advent1 = calculateFirstAdventSunday(year);

  return [
    {
      observanceKey: 'NEW_YEAR_SERVICE',
      calendarYear: year,
      name: 'New Year Thanksgiving Service',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 0, 1)),
      bibleReference: 'Psalm 65:11',
      description: 'New Year Thanksgiving and Covenant Renewal Service.',
      isCalculated: false,
    },
    {
      observanceKey: 'EPIPHANY',
      calendarYear: year,
      name: 'Epiphany',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 0, 6)),
      bibleReference: 'Matthew 2:1-12',
      description: 'Celebration of the manifestation of Christ to the Gentiles.',
      isCalculated: false,
    },
    {
      observanceKey: 'ASH_WEDNESDAY',
      calendarYear: year,
      name: 'Ash Wednesday (Beginning of Lent)',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, -46),
      bibleReference: 'Joel 2:12-13',
      description: 'First day of the 40-day Lenten season of repentance and prayer.',
      isCalculated: true,
    },
    {
      observanceKey: 'PALM_SUNDAY',
      calendarYear: year,
      name: 'Palm Sunday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, -7),
      bibleReference: 'Matthew 21:1-11',
      description: 'Triumphal entry of Jesus Christ into Jerusalem; beginning of Passion Week.',
      isCalculated: true,
    },
    {
      observanceKey: 'MAUNDY_THURSDAY',
      calendarYear: year,
      name: 'Maundy Thursday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, -3),
      bibleReference: 'John 13:1-17',
      description: 'Commemoration of the Last Supper and the New Commandment.',
      isCalculated: true,
    },
    {
      observanceKey: 'GOOD_FRIDAY',
      calendarYear: year,
      name: 'Good Friday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, -2),
      bibleReference: 'Isaiah 53:4-6; John 19:16-30',
      description: 'Solemn remembrance of the crucifixion of Jesus Christ.',
      isCalculated: true,
    },
    {
      observanceKey: 'HOLY_SATURDAY',
      calendarYear: year,
      name: 'Holy Saturday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, -1),
      bibleReference: 'Matthew 27:57-66',
      description: 'Day of quiet reflection awaiting the Resurrection.',
      isCalculated: true,
    },
    {
      observanceKey: 'EASTER_SUNDAY',
      calendarYear: year,
      name: 'Easter Sunday (Resurrection Sunday)',
      categoryGroup: 'Liturgical',
      startDate: easter,
      bibleReference: 'Luke 24:1-12; 1 Corinthians 15:20',
      description: 'Celebration of the Resurrection of our Lord Jesus Christ.',
      isCalculated: true,
    },
    {
      observanceKey: 'ASCENSION_DAY',
      calendarYear: year,
      name: 'Ascension Day',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, 39),
      bibleReference: 'Acts 1:6-11',
      description: 'Commemoration of the Ascension of Jesus Christ into heaven.',
      isCalculated: true,
    },
    {
      observanceKey: 'PENTECOST',
      calendarYear: year,
      name: 'Pentecost Sunday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, 49),
      bibleReference: 'Acts 2:1-21',
      description: 'Outpouring of the Holy Spirit upon the Church.',
      isCalculated: true,
    },
    {
      observanceKey: 'TRINITY_SUNDAY',
      calendarYear: year,
      name: 'Trinity Sunday',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(easter, 56),
      bibleReference: 'Matthew 28:18-20; 2 Corinthians 13:14',
      description: 'Celebration of the Holy Trinity: Father, Son, and Holy Spirit.',
      isCalculated: true,
    },
    {
      observanceKey: 'REFORMATION_DAY',
      calendarYear: year,
      name: 'Reformation Day',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 9, 31)),
      bibleReference: 'Romans 1:16-17',
      description: 'Commemoration of the Protestant Reformation.',
      isCalculated: false,
    },
    {
      observanceKey: 'ALL_SAINTS_DAY',
      calendarYear: year,
      name: "All Saints' Day",
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 10, 1)),
      bibleReference: 'Hebrews 12:1-2',
      description: 'Thanksgiving for the faithful departed in Christ.',
      isCalculated: false,
    },
    {
      observanceKey: 'ADVENT_1',
      calendarYear: year,
      name: 'First Sunday of Advent',
      categoryGroup: 'Liturgical',
      startDate: advent1,
      bibleReference: 'Isaiah 2:1-5',
      description: 'Beginning of the Advent season of hope and preparation.',
      isCalculated: true,
    },
    {
      observanceKey: 'ADVENT_2',
      calendarYear: year,
      name: 'Second Sunday of Advent',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(advent1, 7),
      bibleReference: 'Isaiah 11:1-10',
      description: 'Second Sunday of Advent — Peace.',
      isCalculated: true,
    },
    {
      observanceKey: 'ADVENT_3',
      calendarYear: year,
      name: 'Third Sunday of Advent',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(advent1, 14),
      bibleReference: 'Isaiah 35:1-10',
      description: 'Third Sunday of Advent — Joy.',
      isCalculated: true,
    },
    {
      observanceKey: 'ADVENT_4',
      calendarYear: year,
      name: 'Fourth Sunday of Advent',
      categoryGroup: 'Liturgical',
      startDate: addUtcDays(advent1, 21),
      bibleReference: 'Luke 1:26-38',
      description: 'Fourth Sunday of Advent — Love.',
      isCalculated: true,
    },
    {
      observanceKey: 'CHRISTMAS_EVE',
      calendarYear: year,
      name: 'Christmas Eve Service',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 11, 24)),
      bibleReference: 'Luke 2:1-20',
      description: 'Christmas Eve candlelight and carol worship service.',
      isCalculated: false,
    },
    {
      observanceKey: 'CHRISTMAS_DAY',
      calendarYear: year,
      name: 'Christmas Day',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 11, 25)),
      bibleReference: 'John 1:1-14',
      description: 'Celebration of the Nativity of our Lord Jesus Christ.',
      isCalculated: false,
    },
    {
      observanceKey: 'WATCH_NIGHT',
      calendarYear: year,
      name: 'Watch Night Service',
      categoryGroup: 'Liturgical',
      startDate: new Date(Date.UTC(year, 11, 31)),
      bibleReference: 'Psalm 90:1-12',
      description: 'Year-end thanksgiving and Watch Night prayer service.',
      isCalculated: false,
    },
  ];
}
