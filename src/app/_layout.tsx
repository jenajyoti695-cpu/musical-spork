import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Text, Platform } from 'react-native';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function TabLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: '#38bdf8',
          tabBarInactiveTintColor: '#64748b',
          tabBarStyle: {
            backgroundColor: '#090d16',
            borderTopColor: '#1e293b',
            borderTopWidth: 1,
            height: Platform.OS === 'ios' ? 88 : 68,
            paddingBottom: Platform.OS === 'ios' ? 26 : 10,
            paddingTop: 10,
            elevation: 10,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: -4 },
            shadowOpacity: 0.5,
            shadowRadius: 12,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '800',
            letterSpacing: 0.3,
            marginTop: 2,
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Monitor',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 20, transform: [{ scale: focused ? 1.15 : 1.0 }] }}>
                🛡️
              </Text>
            ),
          }}
        />
        <Tabs.Screen
          name="simulator"
          options={{
            title: 'Simulator',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 20, transform: [{ scale: focused ? 1.15 : 1.0 }] }}>
                ⚡
              </Text>
            ),
          }}
        />
        <Tabs.Screen
          name="contacts"
          options={{
            title: 'Contacts',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 20, transform: [{ scale: focused ? 1.15 : 1.0 }] }}>
                👥
              </Text>
            ),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: 'Blackbox',
            tabBarIcon: ({ focused }) => (
              <Text style={{ fontSize: 20, transform: [{ scale: focused ? 1.15 : 1.0 }] }}>
                📂
              </Text>
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            href: null,
          }}
        />
      </Tabs>
    </>
  );
}
