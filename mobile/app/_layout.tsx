import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, Linking } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ChurchProvider } from '../src/context/ChurchContext';
import { LanguageProvider } from '../src/context/LanguageContext';
import { COLORS } from '../src/theme/colors';

function AuthGate({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const handledUrlRef = useRef<string | null>(null);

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
