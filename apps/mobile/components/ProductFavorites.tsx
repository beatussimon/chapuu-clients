import React, { useCallback, useState } from 'react';
import { Pressable } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useUser } from '../context/UserContext';
import apiClient from '../services/api';
import { CustomAlert } from './CustomAlert';

export function useProductFavorites() {
  const { token } = useUser();
  const router = useRouter();
  const [ids, setIds] = useState<number[]>([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!token) setIds([]);
    else apiClient.get('/auth/users/me/').then(({ data }) => {
      if (active) setIds(data.favorite_products ?? []);
    }).catch(() => { if (active) setIds([]); });
    return () => { active = false; };
  }, [token]));

  async function toggle(id: number) {
    if (!token) return router.push('/login');
    const url = '/products/' + id + '/favorite/';
    try {
      if (ids.includes(id)) {
        await apiClient.delete(url);
        setIds(current => current.filter(value => value !== id));
      } else {
        await apiClient.put(url);
        setIds(current => [...new Set([...current, id])]);
      }
    } catch {
      CustomAlert.alert('Favorites', 'Could not update favorites. Please try again.');
    }
  }

  return (id: number, overlay = true) => (
    <Pressable accessibilityRole="button" accessibilityLabel="Favorite product"
      accessibilityState={{ selected: ids.includes(id) }} onPress={() => toggle(id)}
      style={[{ backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 22, padding: 10 },
        overlay && { position: 'absolute', top: 8, right: 8 }]}>
      <Heart size={19} color={ids.includes(id) ? '#fb4166' : 'white'} fill={ids.includes(id) ? '#fb4166' : 'transparent'} />
    </Pressable>
  );
}
