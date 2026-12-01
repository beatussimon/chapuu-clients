import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import WebViewTab from '../../components/WebViewTab';
import StoreMenuScreen from '../../components/StoreMenuScreen';
import SearchScreen from '../search';
import { useUser } from '../../context/UserContext';
import { useWebViewStateUpdate } from '../../hooks/useWebViewStateUpdate';

export default function Tab2Screen() {
  const { userRole, pendingDeepLinkPath, setPendingDeepLinkPath, theme } = useUser();
  const handleStateUpdate = useWebViewStateUpdate();
  const { store } = useLocalSearchParams();
  const [currentPath, setCurrentPath] = useState<string>('/stores?type=RESTAURANT');

  useEffect(() => {
    let defaultPath = '/';
    switch (userRole) {
      case 'CUSTOMER':
        defaultPath = '/stores?type=RESTAURANT';
        break;
      case 'SELLER':
      case 'ADMIN':
      case 'SUPERUSER':
      case 'CHEF':
        defaultPath = '/seller/menu';
        break;
      case 'DELIVERY':
        defaultPath = '/delivery';
        break;
      default:
        defaultPath = '/stores?type=RESTAURANT';
    }
    setCurrentPath(defaultPath);
  }, [userRole]);

  useEffect(() => {
    if (pendingDeepLinkPath && (pendingDeepLinkPath.startsWith('/stores') || pendingDeepLinkPath.startsWith('/menu'))) {
      setCurrentPath(pendingDeepLinkPath);
      setPendingDeepLinkPath(null);
    }
  }, [pendingDeepLinkPath, setPendingDeepLinkPath]);

  const bgColor = theme === 'light' ? '#ffffff' : theme === 'legacy' ? '#020617' : '#0a0a0a';

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      {userRole === 'CUSTOMER' ? (
        store ? <StoreMenuScreen storeId={store as string} /> : <SearchScreen />
      ) : (
        <WebViewTab path={currentPath} onStateUpdate={handleStateUpdate} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
});
