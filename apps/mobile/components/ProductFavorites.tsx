import React, { useCallback, useRef, useState } from 'react';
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
  const [loading, setLoading] = useState(Boolean(token));
  const [pending, setPending] = useState<number[]>([]);
  const session = useRef({ busy: new Set<number>() });

  useFocusEffect(useCallback(() => {
    const current = { busy: new Set<number>() };
    session.current = current;
    setIds([]);
    setPending([]);
    setLoading(Boolean(token));
    if (token) {
      apiClient.get('/auth/users/me/').then(({ data }) => {
        if (session.current === current) setIds(data.favorite_products ?? []);
      }).catch(() => {
        if (session.current === current) CustomAlert.alert('Favorites', 'Could not refresh saved products.');
      }).finally(() => {
        if (session.current === current) setLoading(false);
      });
    }
    return () => { session.current = { busy: new Set<number>() }; };
  }, [token]));

  async function toggle(id: number) {
    if (!token) return router.push('/login');
    const current = session.current;
    if (loading || current.busy.has(id)) return;
    current.busy.add(id);
    setPending([...current.busy]);
    const url = '/products/' + id + '/favorite/';
    const saved = ids.includes(id);
    try {
      if (saved) await apiClient.delete(url);
      else await apiClient.put(url, {});
      if (session.current === current) {
        setIds(previous => saved ? previous.filter(value => value !== id) : [...new Set([...previous, id])]);
      }
    } catch {
      if (session.current === current) CustomAlert.alert('Favorites', 'Could not update favorites. Please try again.');
    } finally {
      current.busy.delete(id);
      if (session.current === current) setPending([...current.busy]);
    }
  }

  return (id: number, overlay = true) => (
    <Pressable accessibilityRole="button" accessibilityLabel={ids.includes(id) ? 'Remove from favorites' : 'Add to favorites'}
      disabled={loading || pending.includes(id)} hitSlop={6}
      accessibilityState={{ selected: ids.includes(id), busy: loading || pending.includes(id) }}
      onPress={event => { event.stopPropagation(); void toggle(id); }}
      style={[{ backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 22, padding: 10 },
        overlay && { position: 'absolute', top: 8, right: 8 }]}>
      <Heart size={19} color={ids.includes(id) ? '#fb4166' : 'white'} fill={ids.includes(id) ? '#fb4166' : 'transparent'} />
    </Pressable>
  );
}
