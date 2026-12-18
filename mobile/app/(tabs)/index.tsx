import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { useAuth } from '../../src/context/AuthContext';
import { useChurch } from '../../src/context/ChurchContext';
import { apiFetch } from '../../src/api/client';
import { AppCard, EmptyState } from '../../src/components/UI';

interface EventItem {
  id: number;
  title: string;
  eventDate?: string;
  location?: string;
}

interface AnnouncementItem {
  id: number;
  title: string;
  content?: string;
  createdAt?: string;
}

const QUICK_LINKS = [
  { label: 'Worship', icon: 'time-outline' as const, route: '/screens/worship' as const },
  { label: 'Order', icon: 'list-outline' as const, route: '/screens/order-of-service' as const },
  { label: 'Tamil Bible', icon: 'book-outline' as const, route: '/screens/bible' as const },
  { label: 'Announcements', icon: 'megaphone-outline' as const, route: '/screens/announcements' as const },
  { label: 'Gallery', icon: 'images-outline' as const, route: '/screens/gallery' as const },
  { label: 'Wishes', icon: 'gift-outline' as const, route: '/screens/wishes' as const },
  { label: 'Celebrations', icon: 'sparkles-outline' as const, route: '/screens/wishes' as const },
  { label: 'Sermons', icon: 'videocam-outline' as const, route: '/screens/sermons' as const },
  { label: 'Directory', icon: 'people-outline' as const, route: '/screens/directory' as const },
  { label: 'Donate', icon: 'heart-outline' as const, route: '/screens/donations' as const },
  { label: 'Daily Verse', icon: 'sunny-outline' as const, route: '/screens/daily-verse' as const },
  { label: 'Ministries', icon: 'people-circle-outline' as const, route: '/screens/volunteers' as const },
  { label: 'Pastoral Visits', icon: 'home-outline' as const, route: '/screens/pastoral-visits' as const },
  { label: 'Notifications', icon: 'notifications-outline' as const, route: '/screens/notifications' as const },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { memberships, activeChurch, switchChurch } = useChurch();
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setLogoError(false);
  }, [activeChurch?.logoUrl]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [dailyVerse, setDailyVerse] = useState<{ reference?: string; tamilText?: string; englishText?: string; text?: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadHomeData = useCallback(async () => {
    try {
      const churchQuery = activeChurch?.id ? `?churchId=${activeChurch.id}` : '';
      const eventsPath = activeChurch?.id ? `/api/tenant/events${churchQuery}` : '/api/events';
      const announcementsPath = activeChurch?.id ? `/api/tenant/announcements${churchQuery}` : '/api/announcements';
      const [evRes, annRes, verseRes] = await Promise.allSettled([
        apiFetch<{ events?: EventItem[] } | EventItem[]>(eventsPath),
        apiFetch<{ announcements?: AnnouncementItem[] } | AnnouncementItem[]>(announcementsPath),
        apiFetch<{ verse?: { reference?: string; tamilText?: string; englishText?: string; text?: string }; reference?: string; tamilText?: string; englishText?: string; text?: string }>(`/api/daily-verse/today${churchQuery}`),
      ]);
      if (evRes.status === 'fulfilled') {
        const list = Array.isArray(evRes.value) ? evRes.value : evRes.value.events || [];
        setEvents(list.slice(0, 3));
      }
      if (annRes.status === 'fulfilled') {
        const list = Array.isArray(annRes.value) ? annRes.value : annRes.value.announcements || [];
        setAnnouncements(list.slice(0, 3));
      }
      if (verseRes.status === 'fulfilled') {
        const v = verseRes.value?.verse || verseRes.value;
        if (v && (v.tamilText || v.englishText || v.text || v.reference)) setDailyVerse(v);
      }
    } finally {
      setRefreshing(false);
    }
  }, [activeChurch?.id]);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

    const today = new Date();
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();

    const matchesMonthDay = (iso?: string) => {
      if (!iso) return false;
      const d = new Date(iso);
      return !Number.isNaN(d.getTime()) && d.getMonth() + 1 === todayMonth && d.getDate() === todayDay;
    };

    const isBirthday = matchesMonthDay(user?.member?.dateOfBirth);
    const annivObj = (user?.member as { anniversary?: { anniversaryDate?: string | null; spouseName?: string | null; couplePhoto?: string | null } } | undefined)?.anniversary;
    const isAnniversary = matchesMonthDay(annivObj?.anniversaryDate || user?.member?.weddingAnniversary || user?.member?.weddingDate);
    const isChristmas = todayMonth === 12 && todayDay === 25;
    const isNewYear = todayMonth === 1 && todayDay === 1;

    const wishMemberName = user?.member?.fullName || user?.fullName || 'Member';
    const profilePhotoUrl = (user?.member as { profilePhoto?: string | null } | undefined)?.profilePhoto || null;
    const couplePhotoUrl = annivObj?.couplePhoto || (user?.member as { couplePhoto?: string | null } | undefined)?.couplePhoto || null;
    const spouseName = annivObj?.spouseName || '';

    const greetings: Array<{ title: string; verse: string; photo?: string | null }> = [];
    if (isBirthday) {
      greetings.push({
        title: `Happy Birthday, ${wishMemberName}!`,
        verse: '"The LORD bless you and keep you; the LORD make His face shine upon you." — Numbers 6:24-25',
        photo: profilePhotoUrl,
      });
    }
    if (isAnniversary) {
      greetings.push({
        title: `Happy Wedding Anniversary, ${wishMemberName}${spouseName ? ` & ${spouseName}` : ''}!`,
        verse: '"Therefore what God has joined together, let no one separate." — Mark 10:9',
        photo: couplePhotoUrl || profilePhotoUrl,
      });
    }
    if (isChristmas) {
      greetings.push({
        title: 'Merry Christmas!',
        verse: '"For unto us a Child is born, unto us a Son is given." — Isaiah 9:6',
      });
    }
    if (isNewYear) {
      greetings.push({
        title: 'Happy New Year!',
        verse: '"I know the plans I have for you, declares the LORD, plans to prosper you." — Jeremiah 29:11',
      });
    }

    const todayStr = today.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const memberName = user?.member?.fullName || user?.email;

    return(
    <ScrollView
      style = { styles.container }
      refreshControl = {
        < RefreshControl
          refreshing = { refreshing }
          onRefresh = {() => {
    setRefreshing(true);
    loadHomeData();
  }
}
tintColor = { COLORS.gold }
  />
      }
    >
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Image
            source={
              activeChurch?.logoUrl && !logoError
                ? {
                    uri: activeChurch.logoUrl.startsWith('/uploads/')
                      ? `${require('../../src/api/client').API_BASE_URL}${activeChurch.logoUrl}`
                      : activeChurch.logoUrl,
                  }
                : require('../../assets/images/icon.png')
            }
            resizeMode="cover"
            onError={() => setLogoError(true)}
            style={styles.logo}
          />
          <View style={styles.heroTextWrap}>
            <Text style={styles.churchName}>
              {activeChurch?.name || 'Church Connect'}
            </Text>
            <Text style={styles.churchLoc}>
              {activeChurch ? `${activeChurch.city}, ${activeChurch.state} (${activeChurch.churchCode})` : 'Select your church'}
            </Text>
          </View>
        </View>
        {memberships.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
            {memberships.map((m) => {
              const isSelected = activeChurch?.id === m.church.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => switchChurch(m.church.id)}
                  style={{
                    backgroundColor: isSelected ? COLORS.gold : 'rgba(255,255,255,0.14)',
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 14,
                  }}
                >
                  <Text style={{ color: isSelected ? COLORS.navy : COLORS.white, fontSize: 11, fontWeight: '700' }}>
                    {m.membershipType}: {m.church.churchCode}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        <Text style={styles.dateText}>{todayStr}</Text>
        <Text style={styles.welcomeText}>
          {memberName ? `Welcome, ${memberName}` : 'Welcome to Our Church App'}
        </Text>
        {!user && (
          <TouchableOpacity
            style={styles.loginChip}
            onPress={() => router.push('/auth/login')}
          >
            <Ionicons name="log-in-outline" size={16} color={COLORS.navy} />
            <Text style={styles.loginChipText}>Member Login</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.section}>
        {greetings.map((g, idx) => (
          <AppCard key={idx} style={{ backgroundColor: '#FFFBEB', borderColor: '#FCD34D', borderWidth: 1, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {g.photo ? (
                <Image source={{ uri: g.photo }} style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: '#D4AF37' }} />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.navy }}>{g.title}</Text>
                <Text style={{ fontSize: 12, color: '#92400E', marginTop: 3 }}>
                  Warm wishes from {activeChurch?.name || 'Church Connect'}
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, fontStyle: 'italic', color: '#78350F', marginTop: 8, lineHeight: 18 }}>
              {g.verse}
            </Text>
          </AppCard>
        ))}
        <Text style={styles.sectionTitle}>Quick Access</Text>
        <View style={styles.grid}>
          {QUICK_LINKS.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.gridItem}
              onPress={() => router.push(item.route as never)}
            >
              <View style={styles.gridIconBox}>
                <Ionicons name={item.icon} size={22} color={COLORS.navy} />
              </View>
              <Text style={styles.gridLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {dailyVerse ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>இன்றைய வசனம் / Verse of the Day</Text>
          <AppCard style={{ marginTop: 8, backgroundColor: '#FEF9E7', borderColor: '#D4AF37' }}>
            <Text style={{ fontSize: 14, color: '#0B1F3A', lineHeight: 20, fontWeight: '500' }}>
              {dailyVerse.tamilText || dailyVerse.text || dailyVerse.englishText}
            </Text>
            {dailyVerse.englishText && dailyVerse.tamilText ? (
              <Text style={{ fontSize: 12, color: '#475569', marginTop: 6 }}>{dailyVerse.englishText}</Text>
            ) : null}
            {dailyVerse.reference ? (
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#0B1F3A', marginTop: 6 }}>
                — {dailyVerse.reference}
              </Text>
            ) : null}
          </AppCard>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Upcoming Events</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/events')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {events.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No Upcoming Events" subtitle="Upcoming church events will appear here." />
        ) : (
          events.map((ev: any) => {
            const evTitle = ev.title || ev.name || 'Church Event';
            const evDate = ev.eventDate || ev.date || ev.startDate;
            const evPlace = ev.location || ev.venue || '';
            const evTime = ev.eventTime || ev.time || '';
            return (
              <AppCard key={ev.id} style={{ marginBottom: 10 }}>
                <Text style={styles.cardTitle}>{evTitle}</Text>
                {(evDate || evPlace || evTime) ? (
                  <Text style={styles.cardMeta}>
                    {evDate
                      ? new Date(evDate).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : ''}
                    {evTime ? `${evDate ? ' • ' : ''}${evTime}` : ''}
                    {evPlace ? `${evDate || evTime ? ' • ' : ''}${evPlace}` : ''}
                  </Text>
                ) : null}
                {ev.description ? (
                  <Text style={styles.cardMeta} numberOfLines={2}>
                    {ev.description}
                  </Text>
                ) : null}
              </AppCard>
            );
          })
        )}
      </View>

      <View style={[styles.section, { marginBottom: 28 }]}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Latest Announcements</Text>
          <TouchableOpacity onPress={() => router.push('/screens/announcements')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>
        {announcements.length === 0 ? (
          <EmptyState icon="megaphone-outline" title="No Announcements" subtitle="Latest church notices will appear here." />
        ) : (
          announcements.map((ann) => (
            <AppCard key={ann.id} style={{ marginBottom: 10 }}>
              <Text style={styles.cardTitle}>{ann.title}</Text>
              {ann.content && (
                <Text style={styles.cardBody} numberOfLines={2}>
                  {ann.content}
                </Text>
              )}
            </AppCard>
          ))
        )}
      </View>
    </ScrollView >
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  hero: {
    backgroundColor: COLORS.navy,
    paddingTop: 52,
    paddingBottom: 24,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  logo: { width: 64, height: 64, borderRadius: 32, marginRight: 14, borderWidth: 2, borderColor: COLORS.gold, backgroundColor: COLORS.white },
  heroTextWrap: { flex: 1 },
  churchName: { color: COLORS.white, fontSize: 17, fontWeight: '700' },
  churchLoc: { color: COLORS.gold, fontSize: 12, fontWeight: '600', marginTop: 2 },
  dateText: { color: '#CBD5E1', fontSize: 12 },
  welcomeText: { color: COLORS.white, fontSize: 22, fontWeight: '700', marginTop: 4 },
  loginChip: {
    marginTop: 12,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.gold,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loginChipText: { color: COLORS.navy, fontWeight: '700', fontSize: 13 },
  section: { paddingHorizontal: 16, marginTop: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: COLORS.navy, marginBottom: 10 },
  seeAll: { fontSize: 13, fontWeight: '600', color: COLORS.navyLight },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  gridItem: {
    width: '31%',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  gridIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  gridLabel: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy },
  cardMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  cardBody: { fontSize: 13, color: COLORS.text, marginTop: 4, lineHeight: 18 },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
});
