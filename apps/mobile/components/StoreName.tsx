import React from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import { BadgeCheck } from 'lucide-react-native';

export default function StoreName({ business, style, children, numberOfLines = 1 }: TextProps & {
  business?: boolean;
}) {
  if (!children) return null;
  const { fontSize = 14, marginTop, marginBottom } = StyleSheet.flatten(style) || {};
  return (
    <View style={[styles.row, { marginTop, marginBottom }]}>
      <Text style={[style, styles.name]} numberOfLines={numberOfLines}>{children}</Text>
      {typeof business === 'boolean' && (
        <BadgeCheck accessible accessibilityLabel={business ? 'Business account' : 'Seller account'}
          size={Math.round(fontSize * 1.15)} strokeWidth={2.4}
          fill={business ? '#fbbf24' : '#34d399'} color={business ? '#451a03' : '#022c22'} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 4 },
  name: { flex: 0, flexShrink: 1, marginTop: 0, marginBottom: 0 },
});
