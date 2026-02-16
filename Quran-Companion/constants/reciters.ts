export interface Reciter {
  id: string;
  name: string;
  englishName: string;
  server: string;
}

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'مشاري العفاسي', englishName: 'Mishary Alafasy', server: 'https://server8.mp3quran.net/afs' },
  { id: 'sudais', name: 'عبدالرحمن السديس', englishName: 'Abdul Rahman Al-Sudais', server: 'https://server11.mp3quran.net/sds' },
  { id: 'shuraim', name: 'سعود الشريم', englishName: 'Saud Al-Shuraim', server: 'https://server7.mp3quran.net/shur' },
  { id: 'maher', name: 'ماهر المعيقلي', englishName: 'Maher Al-Muaiqly', server: 'https://server12.mp3quran.net/maher' },
  { id: 'husary', name: 'محمود خليل الحصري', englishName: 'Al-Hussary', server: 'https://server13.mp3quran.net/husr' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', englishName: 'Al-Minshawi', server: 'https://server10.mp3quran.net/minsh' },
  { id: 'abdulbasit', name: 'عبدالباسط عبدالصمد', englishName: 'Abdul Basit', server: 'https://server7.mp3quran.net/basit' },
  { id: 'ajmy', name: 'أحمد العجمي', englishName: 'Ahmad Al-Ajmi', server: 'https://server8.mp3quran.net/ahmad_huth' },
  { id: 'shatri', name: 'أبو بكر الشاطري', englishName: 'Abu Bakr Al-Shatri', server: 'https://server11.mp3quran.net/shatri' },
  { id: 'dosari', name: 'ياسر الدوسري', englishName: 'Yasser Al-Dosari', server: 'https://server11.mp3quran.net/yasser' },
  { id: 'hani', name: 'هاني الرفاعي', englishName: 'Hani Ar-Rifai', server: 'https://server8.mp3quran.net/hani' },
  { id: 'ghamdi', name: 'سعد الغامدي', englishName: 'Saad Al-Ghamdi', server: 'https://server7.mp3quran.net/s_gmd' },
  { id: 'tablawi', name: 'محمد الطبلاوي', englishName: 'Al-Tablawi', server: 'https://server8.mp3quran.net/tblawi' },
  { id: 'baleelah', name: 'بندر بليلة', englishName: 'Bandar Baleelah', server: 'https://server8.mp3quran.net/balilah' },
  { id: 'fares', name: 'فارس عباد', englishName: 'Fares Abbad', server: 'https://server8.mp3quran.net/frs_a' },
];

export function getSurahAudioUrl(reciter: Reciter, surahNumber: number): string {
  const padded = surahNumber.toString().padStart(3, '0');
  return `${reciter.server}/${padded}.mp3`;
}
