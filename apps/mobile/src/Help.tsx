import { useState } from 'react';
import { View, Text, Pressable, Linking } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useApp } from './AppState';
import { useResource } from './catalogResource';
const topics = [
  ['helpBookQ', 'helpBookA'],
  ['helpWalkQ', 'helpWalkA'],
  ['helpPointsQ', 'helpPointsA'],
  ['helpPaymentQ', 'helpPaymentA'],
  ['helpJoinQ', 'helpJoinA'],
] as const;
type Channels = {
  support_phone?: string;
  support_email?: string;
  support_whatsapp?: string;
  support_sms?: string;
};
function number(value?: string) {
  const n = String(value || '').replace(/[ ()-]/g, '');
  return /^\+?\d{6,15}$/.test(n) ? n : '';
}
export function supportEmail(data?: Channels) {
  const email =
    data?.support_email &&
    /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]+$/i.test(data.support_email)
      ? data.support_email
      : 'support@chapuu.co.tz';
  return email;
}
export function Help() {
  const { t, ink, muted, accent, card } = useApp();
  const [selected, set] = useState<number>(),
    [error, fail] = useState(false);
  const { data } = useResource<Channels>('system-support/');
  const phone = number(data?.support_phone),
    sms = number(data?.support_sms),
    whatsapp = number(data?.support_whatsapp);
  const email = supportEmail(data);
  const contacts = [
    [email, 'mailto:' + email],
    [phone && t('helpCall') + ' · ' + phone, 'tel:' + phone],
    [sms && 'SMS · ' + sms, 'sms:' + sms],
    [
      whatsapp && 'WhatsApp · ' + whatsapp,
      'https://wa.me/' + whatsapp.replace('+', ''),
    ],
  ];
  return (
    <View style={{ gap: 16 }}>
      <View
        style={{
          backgroundColor: card,
          borderRadius: 22,
          paddingHorizontal: 17,
        }}
      >
        {topics.map(([q, a], i) => {
          const expanded = selected === i,
            Chevron = expanded ? ChevronUp : ChevronDown;
          return (
            <View
              key={q}
              style={{ borderTopWidth: i ? 1 : 0, borderColor: muted + '25' }}
            >
              <Pressable
                onPress={() => set(expanded ? undefined : i)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                style={{
                  flexDirection: 'row',
                  gap: 12,
                  alignItems: 'center',
                  minHeight: 58,
                  paddingVertical: 12,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontWeight: '600',
                    fontSize: 16,
                    lineHeight: 22,
                    color: expanded ? accent : ink,
                  }}
                >
                  {t(q)}
                </Text>
                <Chevron size={18} color={muted} />
              </Pressable>
              {expanded && (
                <Text
                  style={{
                    fontSize: 15,
                    lineHeight: 22,
                    color: muted,
                    paddingBottom: 18,
                  }}
                >
                  {t(a)}
                </Text>
              )}
            </View>
          );
        })}
      </View>
      <Text style={{ color: ink, fontWeight: '700', fontSize: 18 }}>
        {t('orderIssues')}
      </Text>
      <Text style={{ color: muted, lineHeight: 21, fontSize: 15 }}>
        {t('orderIssuesHint')}
      </Text>
      <View style={{ gap: 2 }}>
        {contacts.map(([name, url]) =>
          name ? (
            <Pressable
              key={url}
              accessibilityRole="link"
              onPress={() => {
                fail(false);
                Linking.openURL(url).catch(() => fail(true));
              }}
              style={{ minHeight: 48, justifyContent: 'center' }}
            >
              <Text
                selectable
                style={{ color: accent, fontSize: 16, fontWeight: '600' }}
              >
                {name}
              </Text>
            </Pressable>
          ) : null,
        )}
      </View>
      {error && (
        <Text accessibilityRole="alert" style={{ color: muted }}>
          {t('actionFailed')}
        </Text>
      )}
    </View>
  );
}
