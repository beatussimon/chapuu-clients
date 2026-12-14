import { useState } from 'react';
import { View, Text } from 'react-native';
import { Image } from 'expo-image';
import { uri } from './catalogResource';
import { useApp } from './AppState';
import type { Customer } from './session';

export function Avatar({
  user,
  size,
  selected = false,
  preview,
}: {
  user: Customer;
  size: number;
  selected?: boolean;
  preview?: string;
}) {
  const { bg, ink, accent } = useApp();
  const source = preview || uri(user.profile_picture);
  const [failed, fail] = useState<string>();
  const initial = Array.from(
    user.first_name?.trim() || user.username?.trim() || 'Y',
  )[0].toUpperCase();
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {source && source !== failed ? (
        <Image
          key={source}
          source={{ uri: source }}
          cachePolicy="memory"
          contentFit="cover"
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => fail(source)}
        />
      ) : (
        <View
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: ink,
          }}
        >
          <Text
            aria-hidden
            allowFontScaling={false}
            style={{
              fontSize: Math.round(size * 0.48),
              fontWeight: '700',
              color: bg,
            }}
          >
            {initial}
          </Text>
        </View>
      )}
      {selected && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size + 6,
            height: size + 6,
            borderRadius: size,
            borderWidth: 1.5,
            borderColor: accent,
          }}
        />
      )}
    </View>
  );
}
