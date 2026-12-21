import { useEffect } from "react";
import { Platform, Text, TextInput } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ClerkProvider } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import {
  useFonts,
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import { AccessibilityProvider } from "../context/AccessibilityContext";
import { AuthProvider } from "../context/AuthContext";
import { NotificationProvider } from "../context/NotificationContext";
import { OfflineProvider } from "../context/OfflineContext";
import { ToastProvider } from "../context/ToastContext";
import { FontFamily } from "../constants/theme";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey) {
  throw new Error(
    "Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add your Clerk Publishable Key to your .env file (see .env.example)."
  );
}

SplashScreen.preventAutoHideAsync().catch(() => {});

let defaultsApplied = false;

function applyGlobalFontDefaults() {
  if (defaultsApplied) return;
  defaultsApplied = true;

  const textDefaults = (Text as any).defaultProps || {};
  (Text as any).defaultProps = {
    ...textDefaults,
    style: [{ fontFamily: FontFamily.regular }, textDefaults.style],
  };

  const inputDefaults = (TextInput as any).defaultProps || {};
  (TextInput as any).defaultProps = {
    ...inputDefaults,
    style: [{ fontFamily: FontFamily.regular }, inputDefaults.style],
  };

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const existing = document.getElementById("lumina-global-bricolage-font");
    if (!existing) {
      const style = document.createElement("style");
      style.id = "lumina-global-bricolage-font";
      style.textContent = `
        body, input, textarea, button, select {
          font-family: '${FontFamily.regular}', 'Bricolage Grotesque', system-ui, -apple-system, sans-serif;
        }
        [style*="font-weight: 500"], [style*="font-weight:500"] {
          font-family: '${FontFamily.medium}', '${FontFamily.regular}', sans-serif !important;
        }
        [style*="font-weight: 600"], [style*="font-weight:600"] {
          font-family: '${FontFamily.semibold}', '${FontFamily.regular}', sans-serif !important;
        }
        [style*="font-weight: 700"], [style*="font-weight:700"] {
          font-family: '${FontFamily.bold}', '${FontFamily.regular}', sans-serif !important;
        }
        [style*="font-weight: 800"], [style*="font-weight:800"], [style*="font-weight: 900"] {
          font-family: '${FontFamily.extrabold}', '${FontFamily.bold}', sans-serif !important;
        }
      `;
      document.head.appendChild(style);
    }
  }
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      applyGlobalFontDefaults();
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <SafeAreaProvider>
        <AuthProvider>
          <AccessibilityProvider>
            <NotificationProvider>
              <OfflineProvider>
                <ToastProvider>
                  <StatusBar style="dark" />
                  <Stack screenOptions={{ headerShown: false }} />
                </ToastProvider>
              </OfflineProvider>
            </NotificationProvider>
          </AccessibilityProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </ClerkProvider>
  );
}
