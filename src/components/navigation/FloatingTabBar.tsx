import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Radius, Shadows, FontFamily } from '../../constants/theme';
import { useAccessibility } from '../../context/AccessibilityContext';

type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export type FloatingTabBarProps = BottomTabBarProps & {
  visibleRouteNames?: string[];
  showLabels?: boolean;
};

/**
 * Floating dark charcoal pill bottom navigation bar matching the reference design,
 * with a pastel lavender active circle and accessible touch targets.
 */
export const FloatingTabBar: React.FC<FloatingTabBarProps> = ({
  state,
  descriptors,
  navigation,
  visibleRouteNames,
  showLabels = false,
}) => {
  const insets = useSafeAreaInsets();
  const { settings } = useAccessibility();

  const bottomPad = Math.max(insets.bottom, 10);
  const bgCanvas = settings.highContrast ? Colors.highContrast.background : Colors.background;

  const routesToRender = state.routes.filter((route) => {
    if (visibleRouteNames) {
      return visibleRouteNames.includes(route.name);
    }
    const opts = descriptors[route.key]?.options as any;
    return opts?.href !== null;
  });

  return (
    <View style={[styles.outerWrap, { backgroundColor: bgCanvas, paddingBottom: bottomPad }]}>
      <View style={styles.pillBar}>
        {routesToRender.map((route) => {
          const { options } = descriptors[route.key];
          const routeIndex = state.routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIndex;

          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title || route.name;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          const iconColor = isFocused ? Colors.ink : '#C5C3D3';

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel || label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabItem}
            >
              <View
                style={[
                  styles.iconCircle,
                  isFocused && styles.iconCircleActive,
                ]}
              >
                {options.tabBarIcon
                  ? options.tabBarIcon({
                      focused: isFocused,
                      color: iconColor,
                      size: 21,
                    })
                  : null}
              </View>
              {showLabels ? (
                <Text
                  style={[
                    styles.label,
                    { color: isFocused ? Colors.lavender : '#9E9DAB' },
                  ]}
                  numberOfLines={1}
                >
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: Colors.ink,
    borderRadius: 34,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 64,
    ...Shadows.medium,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleActive: {
    backgroundColor: Colors.lavender,
  },
  label: {
    fontFamily: FontFamily.bold,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
});
