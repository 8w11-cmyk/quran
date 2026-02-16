import { useEffect, useState, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, ActivityIndicator, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuran } from '@/lib/quran-context';
import { SURAHS, toArabicNumber } from '@/constants/quran-data';
import Colors from '@/constants/colors';

function to12Hour(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const period = h >= 12 ? 'م' : 'ص';
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
}

interface PrayerTimes {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

const PRAYER_NAMES: Record<string, string> = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
};

const PRAYER_ICONS: Record<string, string> = {
  Fajr: 'sunny-outline',
  Sunrise: 'partly-sunny-outline',
  Dhuhr: 'sunny',
  Asr: 'sunny-outline',
  Maghrib: 'cloudy-night-outline',
  Isha: 'moon-outline',
};

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return 'طاب مساؤك';
  if (hour < 12) return 'صباح الخير';
  if (hour < 18) return 'طاب يومك';
  return 'مساء الخير';
}

function getNextPrayer(times: PrayerTimes): { name: string; time: string } | null {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const order = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

  for (const prayer of order) {
    const t = times[prayer];
    if (!t) continue;
    const [h, m] = t.split(':').map(Number);
    const prayerMinutes = h * 60 + m;
    if (prayerMinutes > currentMinutes) {
      return { name: prayer, time: to12Hour(t) };
    }
  }
  return { name: 'Fajr', time: to12Hour(times.Fajr) };
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { lastRead, progress, completedSurahs } = useQuran();
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [loadingPrayer, setLoadingPrayer] = useState(true);
  const [locationName, setLocationName] = useState('');

  const fetchPrayerTimes = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem('user_location');
      let lat: number, lng: number;

      if (stored) {
        const loc = JSON.parse(stored);
        lat = loc.latitude;
        lng = loc.longitude;
        setLocationName(loc.name || '');
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLoadingPrayer(false);
          return;
        }
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = location.coords.latitude;
        lng = location.coords.longitude;

        let name = '';
        if (Platform.OS !== 'web') {
          try {
            const geo = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
            if (geo[0]) name = geo[0].city || geo[0].region || '';
          } catch {}
        }

        await AsyncStorage.setItem('user_location', JSON.stringify({ latitude: lat, longitude: lng, name }));
        setLocationName(name);
      }

      const date = new Date();
      const dateStr = `${date.getDate()}-${date.getMonth() + 1}-${date.getFullYear()}`;
      const res = await fetch(`https://api.aladhan.com/v1/timings/${dateStr}?latitude=${lat}&longitude=${lng}&method=4`);
      const json = await res.json();
      if (json.data?.timings) {
        setPrayerTimes({
          Fajr: json.data.timings.Fajr,
          Sunrise: json.data.timings.Sunrise,
          Dhuhr: json.data.timings.Dhuhr,
          Asr: json.data.timings.Asr,
          Maghrib: json.data.timings.Maghrib,
          Isha: json.data.timings.Isha,
        });
      }
    } catch (e) {
      console.error('Failed to fetch prayer times:', e);
    } finally {
      setLoadingPrayer(false);
    }
  }, []);

  useEffect(() => {
    fetchPrayerTimes();
  }, [fetchPrayerTimes]);

  const nextPrayer = prayerTimes ? getNextPrayer(prayerTimes) : null;
  const lastSurah = lastRead ? SURAHS.find(s => s.number === lastRead.surahNumber) : null;
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 + webTopInset, paddingBottom: insets.bottom + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.greeting}>{getGreeting()}</Text>
        {locationName ? <Text style={styles.location}>{locationName}</Text> : null}
      </View>

      {nextPrayer && (
        <LinearGradient
          colors={['#0D6B4B', '#094D36']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.nextPrayerCard}
        >
          <View style={styles.nextPrayerContent}>
            <View>
              <Text style={styles.nextPrayerLabel}>الصلاة القادمة</Text>
              <Text style={styles.nextPrayerName}>{PRAYER_NAMES[nextPrayer.name]}</Text>
            </View>
            <View style={styles.nextPrayerTimeBox}>
              <Text style={styles.nextPrayerTime}>{nextPrayer.time}</Text>
            </View>
          </View>
          <View style={styles.nextPrayerDecor}>
            <Ionicons name="moon" size={80} color="rgba(255,255,255,0.08)" />
          </View>
        </LinearGradient>
      )}

      {loadingPrayer && !prayerTimes && (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={Colors.light.primary} />
          <Text style={styles.loadingText}>جاري تحميل مواقيت الصلاة...</Text>
        </View>
      )}

      <View style={styles.progressSection}>
        <Text style={styles.sectionTitle}>تقدم القراءة</Text>
        <View style={styles.progressCard}>
          <View style={styles.progressInfo}>
            <View style={styles.progressCircle}>
              <Text style={styles.progressPercent}>{toArabicNumber(progress)}%</Text>
            </View>
            <View style={styles.progressDetails}>
              <Text style={styles.progressMainText}>
                {completedSurahs.length > 0
                  ? `أتممت ${toArabicNumber(completedSurahs.length)} سورة`
                  : 'ابدأ رحلتك مع القرآن'}
              </Text>
              <Text style={styles.progressSubText}>
                من أصل {toArabicNumber(114)} سورة
              </Text>
            </View>
          </View>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${Math.max(progress, 2)}%` }]} />
          </View>
        </View>
      </View>

      {lastSurah && (
        <View style={styles.lastReadSection}>
          <Text style={styles.sectionTitle}>متابعة القراءة</Text>
          <Pressable
            style={({ pressed }) => [styles.lastReadCard, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
            onPress={() => router.push({ pathname: '/surah/[id]', params: { id: lastSurah.number.toString() } })}
          >
            <View style={styles.lastReadInfo}>
              <View style={styles.surahNumBadge}>
                <Text style={styles.surahNumText}>{toArabicNumber(lastSurah.number)}</Text>
              </View>
              <View>
                <Text style={styles.lastReadName}>{lastSurah.name}</Text>
                <Text style={styles.lastReadAyah}>الآية {toArabicNumber(lastRead!.ayahNumber)}</Text>
              </View>
            </View>
            <Ionicons name="arrow-back-circle" size={32} color={Colors.light.primary} />
          </Pressable>
        </View>
      )}

      {!lastSurah && (
        <View style={styles.lastReadSection}>
          <Text style={styles.sectionTitle}>ابدأ القراءة</Text>
          <Pressable
            style={({ pressed }) => [styles.lastReadCard, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
            onPress={() => router.push({ pathname: '/surah/[id]', params: { id: '1' } })}
          >
            <View style={styles.lastReadInfo}>
              <View style={styles.surahNumBadge}>
                <Text style={styles.surahNumText}>{toArabicNumber(1)}</Text>
              </View>
              <View>
                <Text style={styles.lastReadName}>الفاتحة</Text>
                <Text style={styles.lastReadAyah}>ابدأ من البداية</Text>
              </View>
            </View>
            <Ionicons name="arrow-back-circle" size={32} color={Colors.light.primary} />
          </Pressable>
        </View>
      )}

      {prayerTimes && (
        <View style={styles.prayerSection}>
          <Text style={styles.sectionTitle}>مواقيت اليوم</Text>
          <View style={styles.prayerGrid}>
            {(['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).map(key => (
              <View
                key={key}
                style={[
                  styles.prayerItem,
                  nextPrayer?.name === key && styles.prayerItemActive,
                ]}
              >
                <Ionicons
                  name={PRAYER_ICONS[key] as any}
                  size={20}
                  color={nextPrayer?.name === key ? Colors.light.primary : Colors.light.textSecondary}
                />
                <Text style={[styles.prayerName, nextPrayer?.name === key && styles.prayerNameActive]}>
                  {PRAYER_NAMES[key]}
                </Text>
                <Text style={[styles.prayerTime, nextPrayer?.name === key && styles.prayerTimeActive]}>
                  {to12Hour(prayerTimes[key])}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  content: { paddingHorizontal: 20 },
  header: { marginBottom: 20 },
  greeting: { fontSize: 28, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right' },
  location: { fontSize: 14, fontFamily: 'Cairo_400Regular', color: Colors.light.textSecondary, textAlign: 'right', marginTop: 2 },
  nextPrayerCard: { borderRadius: 20, padding: 24, marginBottom: 24, overflow: 'hidden' },
  nextPrayerContent: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', zIndex: 1 },
  nextPrayerLabel: { fontSize: 13, fontFamily: 'Cairo_400Regular', color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  nextPrayerName: { fontSize: 26, fontFamily: 'Cairo_700Bold', color: '#fff', textAlign: 'right', marginTop: 4 },
  nextPrayerTimeBox: { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10 },
  nextPrayerTime: { fontSize: 24, fontFamily: 'Cairo_700Bold', color: '#fff' },
  nextPrayerDecor: { position: 'absolute', left: -10, bottom: -20, opacity: 0.5 },
  loadingCard: { backgroundColor: Colors.light.surface, borderRadius: 16, padding: 20, flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginBottom: 24, shadowColor: Colors.light.cardShadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 8, elevation: 2 },
  loadingText: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: Colors.light.textSecondary },
  progressSection: { marginBottom: 24 },
  sectionTitle: { fontSize: 18, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right', marginBottom: 12 },
  progressCard: { backgroundColor: Colors.light.surface, borderRadius: 16, padding: 20, shadowColor: Colors.light.cardShadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 8, elevation: 2 },
  progressInfo: { flexDirection: 'row-reverse', alignItems: 'center', gap: 16, marginBottom: 16 },
  progressCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center', borderWidth: 3, borderColor: Colors.light.primary },
  progressPercent: { fontSize: 16, fontFamily: 'Cairo_700Bold', color: Colors.light.primary },
  progressDetails: { flex: 1 },
  progressMainText: { fontSize: 16, fontFamily: 'Cairo_600SemiBold', color: Colors.light.text, textAlign: 'right' },
  progressSubText: { fontSize: 13, fontFamily: 'Cairo_400Regular', color: Colors.light.textSecondary, textAlign: 'right', marginTop: 2 },
  progressBarBg: { height: 8, backgroundColor: Colors.light.surfaceSecondary, borderRadius: 4, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: Colors.light.primary, borderRadius: 4 },
  lastReadSection: { marginBottom: 24 },
  lastReadCard: { backgroundColor: Colors.light.surface, borderRadius: 16, padding: 18, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', shadowColor: Colors.light.cardShadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 8, elevation: 2 },
  lastReadInfo: { flexDirection: 'row-reverse', alignItems: 'center', gap: 14 },
  surahNumBadge: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  surahNumText: { fontSize: 16, fontFamily: 'Cairo_700Bold', color: Colors.light.primary },
  lastReadName: { fontSize: 18, fontFamily: 'Cairo_700Bold', color: Colors.light.text, textAlign: 'right' },
  lastReadAyah: { fontSize: 13, fontFamily: 'Cairo_400Regular', color: Colors.light.textSecondary, textAlign: 'right', marginTop: 2 },
  prayerSection: { marginBottom: 24 },
  prayerGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  prayerItem: { width: '31%', backgroundColor: Colors.light.surface, borderRadius: 14, padding: 14, alignItems: 'center', gap: 6, shadowColor: Colors.light.cardShadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 4, elevation: 1 },
  prayerItemActive: { backgroundColor: Colors.light.primaryLight, borderWidth: 1.5, borderColor: Colors.light.primary },
  prayerName: { fontSize: 12, fontFamily: 'Cairo_600SemiBold', color: Colors.light.textSecondary },
  prayerNameActive: { color: Colors.light.primary },
  prayerTime: { fontSize: 14, fontFamily: 'Cairo_700Bold', color: Colors.light.text },
  prayerTimeActive: { color: Colors.light.primary },
});
