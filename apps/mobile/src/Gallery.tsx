import { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  FlatList,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { X, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useApp } from './AppState';
import { useRef } from 'react';
export function Gallery({
  photos,
  initial,
  close,
}: {
  photos: string[];
  initial: number;
  close: () => void;
}) {
  const { motion, t } = useApp();
  const { width } = useWindowDimensions();
  const [current, select] = useState(initial);
  const list = useRef<FlatList<string>>(null);
  const tool = {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#242425',
  } as const;
  function move(i: number) {
    if (i >= 0 && i < photos.length) {
      select(i);
      list.current?.scrollToIndex({ index: i, animated: motion });
    }
  }
  return (
    <Modal
      visible
      animationType={motion ? 'fade' : 'none'}
      onRequestClose={close}
    >
      <SafeAreaView style={{ flex: 1, backgroundColor: '#080808' }}>
        <View
          style={{
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Text style={{ color: 'white', fontSize: 17, fontWeight: '600' }}>
            {t('storePhotos')} · {current + 1} / {photos.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            onPress={close}
            style={tool}
          >
            <X color="white" size={21} />
          </Pressable>
        </View>
        <FlatList
          ref={list}
          key={width}
          horizontal
          pagingEnabled
          initialScrollIndex={initial}
          data={photos}
          getItemLayout={(_, i) => ({
            index: i,
            length: width,
            offset: i * width,
          })}
          keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={(e) =>
            select(
              Math.max(
                0,
                Math.min(
                  photos.length - 1,
                  Math.round(e.nativeEvent.contentOffset.x / width),
                ),
              ),
            )
          }
          renderItem={({ item }) => (
            <Image
              source={{ uri: item }}
              contentFit="contain"
              style={{ width, height: '100%' }}
            />
          )}
        />
        {photos.length > 1 && (
          <View
            style={{
              padding: 16,
              gap: 22,
              flexDirection: 'row',
              justifyContent: 'center',
            }}
          >
            {[-1, 1].map((offset) => {
              const target = current + offset;
              const off = target < 0 || target >= photos.length;
              const Arrow = offset > 0 ? ChevronRight : ChevronLeft;
              return (
                <Pressable
                  key={offset}
                  disabled={off}
                  accessibilityRole="button"
                  accessibilityLabel={t(offset > 0 ? 'oNext' : 'oPrevious')}
                  onPress={() => move(target)}
                  style={[tool, { opacity: off ? 0.35 : 1 }]}
                >
                  <Arrow color="white" size={21} />
                </Pressable>
              );
            })}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
