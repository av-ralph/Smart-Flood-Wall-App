import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { api, type Hotline } from '../api';
import { getCache, setCache } from '../storage';
import { t } from '../i18n';
import { C, space } from '../theme';
import { BrandScreen, BrandTitle, NavyIconButton, Row, Section, T, s } from '../ui';

type Line = Pick<Hotline, 'name' | 'number' | 'note' | 'placeholder'>;

/**
 * Only used the very first time the app opens with no internet: after one successful load the app keeps the list an
 * admin set on the server (Admin Dashboard → Hotlines). 911 is built in and always shown.
 */
const BUILT_IN: Line[] = [
  { name: 'City / Municipal DRRMO', number: '0000 000 0000', note: 'Disaster risk reduction and management office', placeholder: true },
  { name: 'Barangay hall', number: '0000 000 0001', note: 'Barangay emergency response', placeholder: true },
  { name: 'Bureau of Fire Protection (BFP)', number: '0000 000 0002', note: 'Local fire station', placeholder: true },
  { name: 'Philippine National Police (PNP)', number: '0000 000 0003', note: 'Local police station', placeholder: true },
  { name: 'Philippine Red Cross', number: '0000 000 0004', note: 'National hotline 143', placeholder: true },
];
const CACHE = 'hotlines';

export const dial = (number: string, name: string) =>
  Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`).catch(() => Alert.alert(t('hot.cantCall'), t('hot.dialYourself', { number, name })));

function call(h: Line) {
  if (h.placeholder) {
    Alert.alert(t('hot.notSetTitle'), t('hot.notSetBody', { name: h.name }), [
      { text: t('hot.close'), style: 'cancel' },
      { text: t('hot.call911'), onPress: () => dial('911', t('hot.national')) },
    ]);
    return;
  }
  dial(h.number, h.name);
}

/** The latest list from the server, else the copy saved on this phone, else the built-in list. */
function useHotlines() {
  const [lines, setLines] = useState<Line[] | null>(null);
  const [source, setSource] = useState<'server' | 'saved' | 'built-in' | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const fresh = await api.hotlines();
      const slim = fresh.map(({ name, number, note, placeholder }) => ({ name, number, note, placeholder }));
      setLines(slim); setSource('server');
      setCache(CACHE, slim);
    } catch {
      const saved = await getCache<Line[]>(CACHE);
      setLines((cur) => cur ?? saved ?? BUILT_IN);
      setSource((cur) => (cur === 'server' ? cur : saved ? 'saved' : 'built-in'));
    } finally { setRefreshing(false); }
  }, []);

  useEffect(() => {
    // show the saved copy at once, then replace it with the server's
    getCache<Line[]>(CACHE).then((saved) => { if (saved) { setLines((cur) => cur ?? saved); setSource((cur) => cur ?? 'saved'); } });
    load();
  }, [load]);
  return { lines, source, refreshing, load };
}

export function Hotlines({ onBack }: { onBack?: () => void }) {
  const { lines, source, refreshing, load } = useHotlines();
  const anyPlaceholder = !!lines?.some((h) => h.placeholder);
  return (
    <BrandScreen onRefresh={load} refreshing={refreshing}
      top={<View style={s.rowBetween}><BrandTitle title={t('common.hotlines')} subtitle={t('hot.subtitle')} />{onBack ? <NavyIconButton icon="close" label={t('hot.close')} onPress={onBack} /> : null}</View>}>
      {/* the one solid brand-blue block in the app: the number that matters most in an emergency */}
      <View style={{ backgroundColor: C.primary, borderRadius: 24, padding: 20, gap: space.md }}>
        <View>
          <T v="caption" style={{ color: C.primarySoft, fontSize: 13, fontWeight: '600' }}>{t('hot.national')}</T>
          <T v="title" style={{ color: '#FFFFFF', fontSize: 32, lineHeight: 38 }}>911</T>
          <T v="caption" style={{ color: C.primarySoft, fontSize: 13 }}>{t('hot.nationalBody')}</T>
        </View>
        <Pressable onPress={() => dial('911', t('hot.national'))} accessibilityRole="button" accessibilityLabel={t('hot.call911')}
          style={({ pressed }) => ({ height: 50, borderRadius: 14, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Ionicons name="call" size={18} color={C.primaryDeep} />
          <T v="headline" style={{ color: C.primaryDeep }}>{t('hot.call911')}</T>
        </Pressable>
      </View>

      <Section title={t('hot.local')}>
        {!lines ? <Row first><T v="subhead">{t('hot.loading')}</T></Row>
          : lines.length === 0 ? <Row first><T v="subhead">{t('hot.none')}</T></Row>
          : lines.map((h, i) => (
            <Row key={`${h.name}-${i}`} first={i === 0} onPress={() => call(h)} label={t('hot.callLabel', { name: h.name, number: h.placeholder ? t('hot.notSetLabel') : h.number })}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="headline">{h.name}</T>
                <T v="subhead" style={[s.num, h.placeholder && { color: C.muted }]}>{h.number}</T>
                {h.placeholder ? (
                  <View style={[s.badge, { backgroundColor: C.amberBg, marginTop: 2 }]}>
                    <T v="caption" style={{ color: C.amber, fontWeight: '700' }}>{t('hot.notSet')}</T>
                  </View>
                ) : h.note ? <T v="caption">{h.note}</T> : null}
              </View>
              <View style={[s.iconBtn, { backgroundColor: h.placeholder ? C.bg : C.primarySoft, borderColor: 'transparent' }]} accessibilityElementsHidden>
                <Ionicons name="call" size={20} color={h.placeholder ? C.muted : C.primary} />
              </View>
            </Row>
          ))}
      </Section>
      <T v="caption" style={{ textAlign: 'center', marginTop: space.md }}>
        {source === 'saved' ? t('hot.saved') : source === 'built-in' ? t('hot.unreachable') : t('hot.kept')}
        {anyPlaceholder ? t('hot.placeholders') : ''}
      </T>
    </BrandScreen>
  );
}
