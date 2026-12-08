import { Country, State, City } from 'country-state-city';

export const TN_DENOMINATIONS: readonly string[] = [
  'CSI (Church of South India)',
  'Roman Catholic',
  'Pentecostal',
  'Assemblies of God (AG)',
  'Indian Pentecostal Church (IPC)',
  'The Pentecostal Mission (TPM)',
  'Church of God',
  'TELC (Tamil Evangelical Lutheran Church)',
  'IELC (India Evangelical Lutheran Church)',
  'Baptist',
  'Methodist',
  'Seventh-day Adventist',
  'Mar Thoma Syrian Church',
  'Orthodox Syrian Church',
  'CNI (Church of North India)',
  'Salvation Army',
  'Christian Brethren',
  'Independent / Non-Denominational',
];

export const LOCATION_TREE: Record<string, Record<string, Record<string, string[]>>> = {
  India: {
    'Tamil Nadu': {
      Thoothukudi: ['Mudalur', 'Tiruchendur', 'Nazareth', 'Sathankulam', 'Megnanapuram', 'Thoothukudi', 'Kovilpatti', 'Kayalpattinam', 'Srivaikuntam', 'Udangudi'],
      Tirunelveli: ['Tirunelveli', 'Palayamkottai', 'Idaiyangudi', 'Dohnavur', 'Vallioor', 'Nanguneri', 'Ambasamudram', 'Tisayanvilai'],
      Kanyakumari: ['Nagercoil', 'Marthandam', 'Kanyakumari', 'Thuckalay', 'Colachel', 'Kuzhithurai'],
      Tenkasi: ['Tenkasi', 'Courtallam', 'Sankarankovil', 'Kadayanallur', 'Shenkottai'],
      Chennai: ['Chennai', 'Royapuram', 'Vepery', 'Adyar', 'Tambaram', 'Anna Nagar', 'Mylapore'],
      Coimbatore: ['Coimbatore', 'Pollachi', 'Mettupalayam', 'Valparai', 'Sulur'],
      Madurai: ['Madurai', 'Melur', 'Thirumangalam', 'Usilampatti'],
      Tiruchirappalli: ['Tiruchirappalli', 'Srirangam', 'Lalgudi', 'Manapparai'],
      Salem: ['Salem', 'Mettur', 'Attur', 'Omalur'],
      Erode: ['Erode', 'Gobichettipalayam', 'Bhavani', 'Sathyamangalam'],
      Vellore: ['Vellore', 'Katpadi', 'Gudiyatham', 'Arcot'],
      Thanjavur: ['Thanjavur', 'Kumbakonam', 'Pattukkottai'],
      Dindigul: ['Dindigul', 'Kodaikanal', 'Palani', 'Oddanchatram'],
      Virudhunagar: ['Virudhunagar', 'Sivakasi', 'Rajapalayam', 'Aruppukkottai'],
      Ramanathapuram: ['Ramanathapuram', 'Rameswaram', 'Paramakudi'],
      Sivaganga: ['Sivaganga', 'Karaikudi', 'Devakottai'],
      Kancheepuram: ['Kancheepuram', 'Sriperumbudur'],
      Chengalpattu: ['Chengalpattu', 'Mahabalipuram', 'Madurantakam'],
      Cuddalore: ['Cuddalore', 'Chidambaram', 'Neyveli', 'Panruti'],
      Nagapattinam: ['Nagapattinam', 'Velankanni', 'Vedaranyam'],
      Tiruppur: ['Tiruppur', 'Avinashi', 'Udumalaipettai'],
      Namakkal: ['Namakkal', 'Rasipuram', 'Tiruchengode'],
      Karur: ['Karur', 'Kulithalai'],
      Krishnagiri: ['Krishnagiri', 'Hosur'],
      Dharmapuri: ['Dharmapuri', 'Harur'],
      Villupuram: ['Villupuram', 'Tindivanam'],
      Kallakurichi: ['Kallakurichi', 'Ulundurpet'],
      Tiruvannamalai: ['Tiruvannamalai', 'Arni', 'Polur'],
      Ranipet: ['Ranipet', 'Walajapet'],
      Tirupattur: ['Tirupattur', 'Vaniyambadi', 'Ambur'],
      Tiruvallur: ['Tiruvallur', 'Avadi', 'Poonamallee'],
      Ariyalur: ['Ariyalur', 'Jayankondam'],
      Perambalur: ['Perambalur'],
      Pudukkottai: ['Pudukkottai', 'Aranthangi'],
      Thiruvarur: ['Thiruvarur', 'Mannargudi'],
      Mayiladuthurai: ['Mayiladuthurai', 'Sirkazhi', 'Tranquebar'],
      Nilgiris: ['Ooty', 'Coonoor', 'Gudalur'],
      Theni: ['Theni', 'Bodinayakanur', 'Periyakulam'],
    },
  },
};

export function getCountries(): string[] {
  const all = Country.getAllCountries().map((c) => c.name);
  return ['India', ...all.filter((name) => name !== 'India')];
}

export function getStates(countryName: string): string[] {
  const country = Country.getAllCountries().find((c) => c.name === countryName);
  if (!country) return [];
  const states = State.getStatesOfCountry(country.isoCode).map((s) => s.name);
  return states.length > 0 ? states : [countryName];
}

export function getDistricts(countryName: string, stateName: string): string[] {
  const customState = LOCATION_TREE[countryName]?.[stateName];
  if (customState) {
    return Object.keys(customState);
  }
  const country = Country.getAllCountries().find((c) => c.name === countryName);
  if (!country) return [];
  const state = State.getStatesOfCountry(country.isoCode).find((s) => s.name === stateName);
  if (!state) return [stateName];
  const cities = City.getCitiesOfState(country.isoCode, state.isoCode).map((ct) => ct.name);
  return cities.length > 0 ? cities : [stateName];
}

export function getVillages(countryName: string, stateName: string, districtName: string): string[] {
  const customVillages = LOCATION_TREE[countryName]?.[stateName]?.[districtName];
  if (customVillages) {
    return customVillages;
  }
  return districtName ? [districtName] : [];
}
