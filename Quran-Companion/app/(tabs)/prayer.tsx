import { useEffect, useState, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, ActivityIndicator, Platform, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Colors from '@/constants/colors';

interface PrayerTimes {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

interface HijriDate {
  day: string;
  month: { ar: string };
  year: string;
  weekday: { ar: string };
}

const PRAYER_ORDER = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;

function to12Hour(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const period = h >= 12 ? 'م' : 'ص';
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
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

function getNextPrayer(times: PrayerTimes): string | null {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  for (const prayer of PRAYER_ORDER) {
    const t = times[prayer];
    if (!t) continue;
    const [h, m] = t.split(':').map(Number);
    if (h * 60 + m > currentMinutes) return prayer;
  }
  return 'Fajr';
}

export default function PrayerScreen() {
  const insets = useSafeAreaInsets();
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes | null>(null);
  const [hijriDate, setHijriDate] = useState<HijriDate | null>(null);
  const [loading, setLoading] = useState(true);
  const [locationName, setLocationName] = useState('');
  const [permissionDenied, setPermissionDenied] = useState(false);
  const webTopInset = Platform.OS === 'web' ? 67 : 0;

  const fetchPrayer = useCallback(async (forceRefresh?: boolean) => {
    setLoading(true);
    try {
      let lat: number, lng: number;
      const stored = await AsyncStorage.getItem('user_location');

      if (stored && !forceRefresh) {
        const loc = JSON.parse(stored);
        lat = loc.latitude;
        lng = loc.longitude;
        setLocationName(loc.name || '');
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setPermissionDenied(true);
          setLoading(false);
          return;
        }
        setPermissionDenied(false);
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
      if (json.data?.date?.hijri) {
        setHijriDate(json.data.date.hijri);
      }
    } catch (e) {
      console.error('Failed to fetch prayer times:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPrayer();
  }, [fetchPrayer]);

  const nextPrayer = prayerTimes ? getNextPrayer(prayerTimes) : null;
  const gregorianDate = new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 + webTopInset, paddingBottom: insets.bottom + 100 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>مواقيت الصلاة</Text>
        <Pressable
          onPress={() => fetchPrayer(true)}
          style={({ pressed }) => [styles.refreshBtn, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="location-outline" size={20} color={Colors.light.primary} />
        </Pressable>
      </View>

      {locationName ? (
        <View style={styles.locationRow}>
          <Ionicons name="location" size={16} color={Colors.light.primary} />
          <Text style={styles.locationText}>{locationName}</Text>
        </View>
      ) : null}

      <LinearGradient
        colors={['#1a3a4a', '#0D4F3C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.dateCard}
      >
        <Text style={styles.gregorianDate}>{gregorianDate}</Text>
        {hijriDate && (
          <Text style={styles.hijriDate}>
            {hijriDate.day} {hijriDate.month.ar} {hijriDate.year} هـ
          </Text>
        )}
        <View style={styles.dateDecor}>
          <Ionicons name="star" size={60} color="rgba(255,255,255,0.06)" />
        </View>
      </LinearGradient>

      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={Colors.light.primary} />
          <Text style={styles.loadingText}>جاري تحديد الموقع والمواقيت...</Text>
        </View>
      )}

      {permissionDenied && !loading && (
        <View style={styles.permissionBox}>
          <Ionicons name="location-outline" size={48} color={Colors.light.textTertiary} />
          <Text style={styles.permissionTitle}>نحتاج إذن الموقع</Text>
          <Text style={styles.permissionDesc}>يرجى السماح بالوصول للموقع لعرض مواقيت الصلاة</Text>
          <Pressable
            style={({ pressed }) => [styles.permissionBtn, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => fetchPrayer(true)}
          >
            <Text style={styles.permissionBtnText}>السماح بالموقع</Text>
          </Pressable>
        </View>
      )}

      {prayerTimes && !loading && (
        <View style={styles.prayerList}>
          {PRAYER_ORDER.map((key, index) => {
            const isNext = nextPrayer === key;
            return (
              <View
                key={key}
                style={[styles.prayerRow, isNext && styles.prayerRowActive, index < PRAYER_ORDER.length - 1 && styles.prayerRowBorder]}
              >
                <View style={[styles.prayerIconBox, isNext && styles.prayerIconBoxActive]}>
                  <Ionicons
                    name={PRAYER_ICONS[key] as any}
                    size={22}
                    color={isNext ? '#fff' : Colors.light.primary}
                  />
                </View>
                <View style={styles.prayerInfo}>
                  <Text style={[styles.prayerName, isNext && styles.prayerNameActive]}>{PRAYER_NAMES[key]}</Text>
                  {isNext && <Text style={styles.nextLabel}>الصلاة القادمة</Text>}
                </View>
                <Text style={[styles.prayerTime, isNext && styles.prayerTimeActive]}>
                  {to12Hour(prayerTimes[key])}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.light.background },
  content: { paddingHorizontal: 20 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { fontSize: 28, fontFamily: 'Cairo_700Bold', color: Colors.light.text },
  refreshBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  locationRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginBottom: 16 },
  locationText: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: Colors.light.textSecondary },
  dateCard: { borderRadius: 20, padding: 24, marginBottom: 24, overflow: 'hidden' },
  gregorianDate: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'right' },
  hijriDate: { fontFamily: 'Cairo_700Bold', fontSize: 22, color: '#fff', textAlign: 'right', marginTop: 6 },
  dateDecor: { position: 'absolute', left: 10, top: 10 },
  loadingBox: { alignItems: 'center', paddingVertical: 60, gap: 16 },
  loadingText: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: Colors.light.textSecondary },
  permissionBox: { alignItems: 'center', paddingVertical: 40, gap: 12, backgroundColor: Colors.light.surface, borderRadius: 20, padding: 30 },
  permissionTitle: { fontFamily: 'Cairo_700Bold', fontSize: 18, color: Colors.light.text },
  permissionDesc: { fontFamily: 'Cairo_400Regular', fontSize: 14, color: Colors.light.textSecondary, textAlign: 'center' },
  permissionBtn: { backgroundColor: Colors.light.primary, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 12, marginTop: 8 },
  permissionBtnText: { fontFamily: 'Cairo_600SemiBold', fontSize: 15, color: '#fff' },
  prayerList: { backgroundColor: Colors.light.surface, borderRadius: 20, overflow: 'hidden', shadowColor: Colors.light.cardShadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 1, shadowRadius: 8, elevation: 2 },
  prayerRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 18, gap: 14 },
  prayerRowActive: { backgroundColor: Colors.light.primaryLight },
  prayerRowBorder: { borderBottomWidth: 1, borderBottomColor: Colors.light.border },
  prayerIconBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: Colors.light.primaryLight, justifyContent: 'center', alignItems: 'center' },
  prayerIconBoxActive: { backgroundColor: Colors.light.primary },
  prayerInfo: { flex: 1 },
  prayerName: { fontFamily: 'Cairo_700Bold', fontSize: 17, color: Colors.light.text, textAlign: 'right' },
  prayerNameActive: { color: Colors.light.primaryDark },
  nextLabel: { fontFamily: 'Cairo_400Regular', fontSize: 11, color: Colors.light.primary, textAlign: 'right' },
  prayerTime: { fontFamily: 'Cairo_700Bold', fontSize: 18, color: Colors.light.text },
  prayerTimeActive: { color: Colors.light.primary },
});
