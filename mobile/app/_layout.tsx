import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, Linking, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { apiFetch } from '../src/api/client';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ChurchProvider } from '../src/context/ChurchContext';
import { LanguageProvider } from '../src/context/LanguageContext';
import { COLORS } from '../src/theme/colors';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

function AuthGate({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const handledUrlRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (Platform.OS === 'web' || !user) return;
    let cancelled = false;
    void Notifications.requestPermissionsAsync().catch(() => {});

    const checkNewNotifications = async () => {
      try {
        const res = await apiFetch<{ notifications?: Array<{ id: number; title: string; message: string; category?: string; isRead: boolean }> }>('/api/notifications?limit=10');
        if (cancelled) return;
        const list = res.notifications || [];
        const isFirstRun = seenNotifIdsRef.current.size === 0;
        for (const n of list) {
          if (!seenNotifIdsRef.current.has(n.id)) {
            seenNotifIdsRef.current.add(n.id);
            if (!isFirstRun && !n.isRead) {
              void Notifications.scheduleNotificationAsync({
                content: {
                  title: n.title,
                  body: n.message,
                  sound: true,
                  data: { category: n.category || '', title: n.title, message: n.message },
                },
                trigger: null,
              });
            }
          }
        }
      } catch {}
    };

    void checkNewNotifications();
    const timer = setInterval(() => {
      void checkNewNotifications();
    }, 20000);

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = (response.notification.request.content.data || {}) as {
        category?: string;
        title?: string;
        message?: string;
      };
      const cat = String(data.category || '').toUpperCase();
      const text = `${data.title || ''} ${data.message || ''}`.toLowerCase();
      if (cat === 'ANNOUNCEMENT' || text.includes('announcement') || text.includes('marriage') || text.includes('death')) {
        router.push('/screens/announcements');
      } else if (cat === 'EVENT' || cat === 'FESTIVAL' || text.includes('event') || text.includes('festival')) {
        router.push('/(tabs)/events');
      } else if (cat === 'PRAYER' || text.includes('prayer')) {
        router.push('/screens/prayer');
      } else if (cat === 'PASTORAL' || text.includes('visit')) {
        router.push('/screens/pastoral-visits');
      } else if (cat === 'WORSHIP' || text.includes('worship') || text.includes('stream') || text.includes('live')) {
        router.push('/screens/worship');
      } else if (cat === 'SERMON' || text.includes('sermon')) {
        router.push('/screens/sermons');
      } else if (cat === 'WISH' || text.includes('wish') || text.includes('birthday') || text.includes('anniversary') || text.includes('greeting') || text.includes('celebration')) {
        router.push('/screens/wishes');
      } else if (cat === 'MINISTRY' || text.includes('ministry') || text.includes('fellowship') || text.includes('volunteer')) {
        router.push('/screens/volunteers');
      } else {
        router.push('/screens/notifications');
      }
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      responseSub.remove();
    };
  }, [user]);

  useEffect(() => {
    if (loading) return;
    const handleUrl = (url?: string | null) => {
      if (!url || handledUrlRef.current === url) return;
      const match = /[?&]code=([^&]+)/i.exec(url);
      if (url.includes('join') && match?.[1]) {
        handledUrlRef.current = url;
        const code = decodeURIComponent(match[1]).trim().toUpperCase();
        router.replace(`/join?code=${encodeURIComponent(code)}` as never);
      }
    };
    void Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener('url', (ev) => handleUrl(ev.url));
    return () => sub.remove();
  }, [loading, router]);

  useEffect(() => {
    if (loading) return;
    if ((segments as string[]).length === 0) return;
    const firstSeg = segments[0] as string;
    const inAuthGroup = firstSeg === 'auth';
    const inOnboarding = firstSeg === 'onboarding';
    const isInvitationRoute = firstSeg === 'join';

    if (!user && !inAuthGroup && !inOnboarding && !isInvitationRoute) {
      void AsyncStorage.getItem('cc_onboarding_done')
        .then((done) => {
          router.replace((done === '1' ? '/auth/login' : '/onboarding') as never);
        })
        .catch(() => router.replace('/onboarding'));
    } else if (user && (inAuthGroup || inOnboarding)) {
      void AsyncStorage.getItem('cc_pending_invite_code')
        .then((pendingCode) => {
          if (pendingCode) {
            void AsyncStorage.removeItem('cc_pending_invite_code');
            router.replace(`/join?code=${encodeURIComponent(pendingCode)}` as never);
          } else {
            router.replace('/(tabs)');
          }
        })
        .catch(() => router.replace('/(tabs)'));
    }
  }, [user, loading, segments, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.navy, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.gold} />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <ChurchProvider>
        <StatusBar style="light" />
        <AuthGate>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: COLORS.navy },
              headerTintColor: COLORS.white,
              headerTitleStyle: { fontWeight: '700' },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="onboarding" options={{ headerShown: false }} />
            <Stack.Screen name="auth/login" options={{ title: 'Member Login', headerShown: false }} />
            <Stack.Screen name="auth/register" options={{ title: 'Member Registration', headerShown: false }} />
            <Stack.Screen name="join" options={{ title: 'Church Invitation', headerShown: false }} />
            <Stack.Screen name="screens/announcements" options={{ title: 'Announcements' }} />
            <Stack.Screen name="screens/worship" options={{ title: 'Worship Services' }} />
            <Stack.Screen name="screens/order-of-service" options={{ title: 'Order of Service' }} />
            <Stack.Screen name="screens/join-church" options={{ title: 'Join a Church' }} />
            <Stack.Screen name="screens/bible" options={{ title: 'Tamil Holy Bible' }} />
            <Stack.Screen name="screens/about" options={{ title: 'About Our Church' }} />
            <Stack.Screen name="screens/gallery" options={{ title: 'Church Gallery' }} />
            <Stack.Screen name="screens/contact" options={{ title: 'Contact & Location' }} />
            <Stack.Screen name="screens/wishes" options={{ title: 'Wishes / வாழ்த்துக்கள்' }} />
            <Stack.Screen name="screens/sermons" options={{ title: 'Sermons & Live' }} />
            <Stack.Screen name="screens/directory" options={{ title: 'Member Directory' }} />
            <Stack.Screen name="screens/donations" options={{ title: 'Offerings / காணிக்கை' }} />
          </Stack>
        </AuthGate>
      </ChurchProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
