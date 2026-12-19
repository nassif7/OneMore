import {
  requestNotificationPermission,
  setupNotificationHandler,
} from "@/services/notifications";
import { startWidgetSync } from "@/services/widget";
import { BebasNeue_400Regular, useFonts } from "@expo-google-fonts/bebas-neue";
import { SpaceMono_700Bold } from "@expo-google-fonts/space-mono";
import * as Notifications from "expo-notifications";
import { router, Slot } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";

SystemUI.setBackgroundColorAsync("#F5F0E8");

setupNotificationHandler();
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BebasNeue: BebasNeue_400Regular,
    SpaceMono: SpaceMono_700Bold,
  });

  useEffect(() => startWidgetSync(), []);

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {
      router.replace("/");
    });
    return () => sub.remove();
  }, []);

  // The launch screen stays up only while the fonts load. A font error must not
  // leave the app stuck on it, so carry on with system fonts in that case.
  const ready = fontsLoaded || fontError != null;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return <Slot />;
}

RootLayout.displayName = "RootLayout";
