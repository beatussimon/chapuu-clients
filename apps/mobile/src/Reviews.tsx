import { useState } from 'react';
import { View, Text, ActivityIndicator, Pressable } from 'react-native';
import { Star, ArrowUpRight } from 'lucide-react-native';
import { useResource } from './catalogResource';
import { useApp, Button } from './AppState';

type Entry = {
  id: number;
  rating: number;
  comment: string;
  customer_name: string;
  product_name?: string;
  created_at: string;
};
type Page = {
  results: Entry[];
  next: string | null;
  count: number;
  star_counts?: Record<number, number>;
};
type Props = { store: number; product?: number; orders?: () => void };
const stars = [5, 4, 3, 2, 1];
const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
function Breakdown({ counts }: { counts: Record<number, number> }) {
  const { ink, muted, card, t, locale, bg } = useApp();
  const total = stars.reduce((n, i) => n + (counts[i] || 0), 0);
  if (!total) return null;
  const avg = stars.reduce((n, i) => n + i * (counts[i] || 0), 0) / total;
  const gold = bg === '#fff' ? '#a85d00' : '#f6ae37';
  return (
    <View
      style={[
        row,
        {
          paddingVertical: 16,
          paddingHorizontal: 18,
          gap: 20,
          backgroundColor: card,
          borderRadius: 21,
        },
      ]}
    >
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Text
          style={{
            color: ink,
            fontSize: 37,
            fontWeight: '800',
            letterSpacing: -1,
          }}
        >
          {avg.toFixed(1)}
        </Text>
        <View style={row}>
          <Star size={15} color={gold} fill={gold} />
          <Text style={{ fontSize: 13, color: muted }}>
            {total.toLocaleString(locale)}{' '}
            {t(total === 1 ? 'singleFeedback' : 'pluralFeedback')}
          </Text>
        </View>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        {stars.map((i) => (
          <View
            key={i}
            style={row}
            accessible
            accessibilityLabel={i + '/5, ' + (counts[i] || 0)}
          >
            <Text style={{ color: muted, fontSize: 12, fontWeight: '600' }}>
              {i}
            </Text>
            <View
              style={{
                flex: 1,
                height: 6,
                borderRadius: 6,
                backgroundColor: muted + '36',
              }}
            >
              <View
                style={{
                  height: 6,
                  borderRadius: 6,
                  backgroundColor: gold,
                  width: (((counts[i] || 0) * 100) / total +
                    '%') as `${number}%`,
                }}
              />
            </View>
            <Text
              style={{
                color: muted,
                fontSize: 12,
                minWidth: 12,
                textAlign: 'right',
              }}
            >
              {counts[i] || 0}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
export function Reviews(props: Props) {
  return (
    <ReviewList key={(props.product || 0) + '-' + props.store} {...props} />
  );
}
function ReviewList({ product, store, orders }: Props) {
  const { t, muted, ink, accent, locale } = useApp();
  const [prior, append] = useState<Page[]>([]);
  const path = product ? 'product=' + product : 'store=' + store;
  const {
    data: response,
    error: failed,
    retry,
  } = useResource<Page>('reviews/?' + path + '&page=' + (prior.length + 1));
  const data =
    response && Array.isArray(response.results) ? response : undefined;
  const error = failed || (response !== undefined && !data);
  const first = prior[0] || data;
  if (product && first?.results.length === 0)
    return (
      <View style={{ gap: 15 }}>
        <Text style={{ color: muted, fontSize: 15, lineHeight: 22 }}>
          {t('unratedItem')}
        </Text>
        <ReviewList store={store} orders={orders} />
      </View>
    );
  const list = data ? [...prior, data] : prior;
  const rows = Array.from(
    new Map(list.flatMap((p) => p.results).map((r) => [r.id, r])).values(),
  );
  return (
    <View style={{ gap: 15 }}>
      <Text
        accessibilityRole="header"
        style={{ fontWeight: '700', color: ink, fontSize: 20 }}
      >
        {t(product ? 'itemFeedback' : 'shopFeedback')}
      </Text>
      {first?.star_counts && <Breakdown counts={first.star_counts} />}
      {first?.results.length === 0 && (
        <Text style={{ color: muted }}>{t('noReviews')}</Text>
      )}
      {rows.map((review) => (
        <View
          key={review.id}
          style={{
            gap: 7,
            paddingTop: 5,
            paddingBottom: 16,
            borderBottomWidth: 1,
            borderColor: muted + '2b',
          }}
        >
          <View style={row}>
            <Text
              style={{ color: ink, fontSize: 16, fontWeight: '700', flex: 1 }}
            >
              {review.customer_name || 'Anonymous'}
            </Text>
            <Text style={{ color: muted, fontSize: 13 }}>
              {new Date(review.created_at).toLocaleDateString(locale, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </Text>
            <View style={[row, { gap: 4 }]}>
              <Star size={14} color="#f5ad32" fill="#f5ad32" />
              <Text style={{ fontWeight: '700', color: ink }}>
                {review.rating}/5
              </Text>
            </View>
          </View>
          {!product && !!review.product_name && (
            <Text style={{ color: muted, fontSize: 14 }}>
              {review.product_name}
            </Text>
          )}
          {!!review.comment && (
            <Text style={{ color: ink, lineHeight: 23, fontSize: 16 }}>
              {review.comment}
            </Text>
          )}
        </View>
      ))}
      {error ? (
        <>
          <Text accessibilityRole="alert" style={{ color: muted }}>
            {t('feedbackRetry')}
          </Text>
          <Button secondary label={t('retry')} onPress={retry} />
        </>
      ) : !data ? (
        <ActivityIndicator color={accent} />
      ) : data.next ? (
        <Button
          secondary
          label={t('moreResults')}
          onPress={() => append([...prior, data])}
        />
      ) : null}
      {orders && (
        <Pressable
          accessibilityRole="button"
          onPress={orders}
          style={{ gap: 6, paddingVertical: 6 }}
        >
          <Text style={{ color: muted, fontSize: 15, lineHeight: 21 }}>
            {t('reviewHint')}
          </Text>
          <View style={row}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: accent }}>
              {t('orders')}
            </Text>
            <ArrowUpRight color={accent} size={16} />
          </View>
        </Pressable>
      )}
    </View>
  );
}
