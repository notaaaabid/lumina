// ============================================================================
// LUMINA TOAST & SNACKBAR CONTEXT
// Calm, accessible in-app status banners and feedback
// ============================================================================

import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Colors, Radius, Typography, Shadows } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export type ToastType = 'SUCCESS' | 'INFO' | 'WARNING' | 'ERROR';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  durationMs?: number;
}

interface ToastContextType {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  showSuccess: (title: string, message?: string) => void;
  showError: (title: string, message?: string) => void;
  showInfo: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
  showSuccess: () => {},
  showError: () => {},
  showInfo: () => {},
});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentToast, setCurrentToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = 'toast_' + Date.now();
    const duration = toast.durationMs || 3500;
    setCurrentToast({ ...toast, id });

    setTimeout(() => {
      setCurrentToast((prev) => (prev?.id === id ? null : prev));
    }, duration);
  }, []);

  const showSuccess = useCallback(
    (title: string, message?: string) => {
      showToast({ type: 'SUCCESS', title, message });
    },
    [showToast]
  );

  const showError = useCallback(
    (title: string, message?: string) => {
      showToast({ type: 'ERROR', title, message });
    },
    [showToast]
  );

  const showInfo = useCallback(
    (title: string, message?: string) => {
      showToast({ type: 'INFO', title, message });
    },
    [showToast]
  );

  const getToastColors = (type: ToastType) => {
    switch (type) {
      case 'SUCCESS':
        return { bg: '#EAF9E0', border: Colors.primary, icon: 'checkmark-circle', iconColor: Colors.primaryDark };
      case 'ERROR':
        return { bg: '#FFEBEB', border: Colors.red, icon: 'alert-circle', iconColor: Colors.redDark };
      case 'WARNING':
        return { bg: '#FFF9E0', border: Colors.yellow, icon: 'warning', iconColor: Colors.yellowDark };
      case 'INFO':
      default:
        return { bg: '#E9F6FD', border: Colors.blue, icon: 'information-circle', iconColor: Colors.blueDark };
    }
  };

  return (
    <ToastContext.Provider value={{ showToast, showSuccess, showError, showInfo }}>
      {children}
      {currentToast && (
        <View style={styles.toastContainer} pointerEvents="none">
          <View
            style={[
              styles.toastBox,
              {
                backgroundColor: getToastColors(currentToast.type).bg,
                borderColor: getToastColors(currentToast.type).border,
              },
            ]}
          >
            <Ionicons
              name={getToastColors(currentToast.type).icon as any}
              size={24}
              color={getToastColors(currentToast.type).iconColor}
              style={styles.icon}
            />
            <View style={styles.textWrap}>
              <Text style={styles.title}>{currentToast.title}</Text>
              {currentToast.message ? <Text style={styles.message}>{currentToast.message}</Text> : null}
            </View>
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  toastContainer: {
    position: 'absolute',
    top: 54,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastBox: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 440,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    ...Shadows.medium,
  },
  icon: {
    marginRight: 12,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    ...Typography.subtitle,
    color: Colors.textPrimary,
  },
  message: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
