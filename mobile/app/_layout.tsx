import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../src/context/AuthContext';
import { ChurchProvider } from '../src/context/ChurchContext';
import { COLORS } from '../src/theme/colors';

export default function RootLayout() {
  return (
    <AuthProvider>
      <ChurchProvider>
        <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.navy },
          headerTintColor: COLORS.white,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ title: 'Member Login', headerShown: false }} />
        <Stack.Screen name="auth/register" options={{ title: 'Member Registration', headerShown: false }} />
        <Stack.Screen name="screens/announcements" options={{ title: 'Announcements' }} />
        <Stack.Screen name="screens/worship" options={{ title: 'Worship Services' }} />
        <Stack.Screen name="screens/order-of-service" options={{ title: 'Order of Service' }} />
        <Stack.Screen name="screens/bible" options={{ title: 'Tamil Holy Bible' }} />
        <Stack.Screen name="screens/about" options={{ title: 'About Our Church' }} />
        <Stack.Screen name="screens/gallery" options={{ title: 'Church Gallery' }} />
        <Stack.Screen name="screens/contact" options={{ title: 'Contact & Location' }} />
      </Stack>
      </ChurchProvider>
    </AuthProvider>
  );
}
