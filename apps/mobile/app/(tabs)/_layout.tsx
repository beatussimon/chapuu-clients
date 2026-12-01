import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useUser } from '../../context/UserContext';
import { CartItem } from '../../types';
import { hasPermission } from '../../config/permissions';
import { 
  Home, 
  Search, 
  ShoppingBag, 
  Receipt, 
  User,
  Utensils, 
  BarChart3, 
  Package, 
  Navigation, 
  Terminal
} from 'lucide-react-native';

export default function TabLayout() {
  const { userRole, cart, activeOrderCount, theme } = useUser();

  const isLight = theme === 'light';
  const activeColor = isLight ? '#000000' : '#FFFFFF';
  const inactiveColor = isLight ? '#9CA3AF' : '#71717A';
  const barBg = isLight ? '#FFFFFF' : '#0A0A0A';
  const barBorder = isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)';

  // Calculate cart items count
  const cartCount = cart.reduce((sum: number, item: CartItem) => sum + (item.quantity || 1), 0);

  const getTabConfig = (tabId: string) => {
    // Customers layout matching the new Editorial Monochrome mockups
    if (!userRole || userRole === 'CUSTOMER') {
      if (tabId === 'index') return { label: 'Home', icon: Home, href: '/' };
      if (tabId === 'tab2') return { label: 'Search', icon: Search, href: '/tab2' };
      if (tabId === 'tab3') return { label: 'Cart', icon: ShoppingBag, href: '/tab3' };
      if (tabId === 'tab4') return { label: 'Orders', icon: Receipt, href: '/tab4' };
      if (tabId === 'tab5') return { label: 'You', icon: User, href: '/tab5' };
      return null;
    }

    // Staff layouts driven by dynamic permissions
    if (tabId === 'index' && hasPermission(userRole, 'STAFF_FEATURES')) return { label: 'Dashboard', icon: Terminal, href: '/' };
    if (tabId === 'tab2' && hasPermission(userRole, 'MANAGE_MENU')) return { label: 'Menu', icon: Utensils, href: '/tab2' };
    if (tabId === 'tab3' && hasPermission(userRole, 'VIEW_ANALYTICS')) return { label: 'Analytics', icon: BarChart3, href: '/tab3' };
    if (tabId === 'tab4' && hasPermission(userRole, 'MANAGE_INVENTORY')) return { label: 'Stock', icon: Package, href: '/tab4' };
    if (tabId === 'tab5') return { label: 'Profile', icon: User, href: '/tab5' };
    
    return null;
  };

  const getScreenOptions = (tabId: string): object => {
    const config = getTabConfig(tabId);
    if (!config) {
      return {
        href: null,
      };
    }
    const IconComponent = config.icon;
    let badge: number | undefined = undefined;

    if (tabId === 'tab3' && userRole === 'CUSTOMER') {
      badge = cartCount > 0 ? cartCount : undefined;
    } else if (tabId === 'tab4' && userRole === 'CUSTOMER') {
      badge = activeOrderCount > 0 ? activeOrderCount : undefined;
    } else if (tabId === 'index' && ['SELLER', 'ADMIN', 'SUPERUSER', 'CHEF', 'DELIVERY', 'ACCOUNTANT'].includes(userRole || '')) {
      badge = activeOrderCount > 0 ? activeOrderCount : undefined;
    }

    return {
      title: config.label,
      tabBarIcon: ({ color, focused }: { color: string; focused: boolean }) => (
        <View style={styles.iconContainer}>
          <IconComponent color={color} size={22} strokeWidth={focused ? 2.4 : 1.8} />
          {focused && <View style={[styles.activeDot, { backgroundColor: activeColor }]} />}
        </View>
      ),
      tabBarLabel: ({ color, focused }: { color: string; focused: boolean }) => (
        <Text style={[styles.label, { color, fontWeight: focused ? '700' : '500' }]}>
          {config.label}
        </Text>
      ),
      tabBarBadge: badge,
      tabBarBadgeStyle: { 
        backgroundColor: '#EF4444', 
        color: '#FFFFFF', 
        fontSize: 10,
        fontWeight: 'bold',
        minWidth: 16,
        height: 16,
        lineHeight: 14,
        borderRadius: 8,
      },
    };
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        tabBarStyle: {
          backgroundColor: barBg, 
          borderTopWidth: 1,
          borderTopColor: barBorder,
          height: 64,
          paddingBottom: 8,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen name="index" options={getScreenOptions('index')} />
      <Tabs.Screen name="tab2" options={getScreenOptions('tab2')} />
      <Tabs.Screen name="tab3" options={getScreenOptions('tab3')} />
      <Tabs.Screen name="tab4" options={getScreenOptions('tab4')} />
      <Tabs.Screen name="tab5" options={getScreenOptions('tab5')} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    height: 26,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    position: 'absolute',
    bottom: -4,
  },
  label: {
    fontSize: 10,
    marginTop: 4,
  },
});
