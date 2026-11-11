import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Pressable } from 'react-native';

import { Text, View } from '@/components/Themed';
import { useThemeColors } from '@/components/useThemeColors';
import { savingsGoal } from '@/lib/mock-data';
import { marketApi, etfsApi, ApiError, type MarketPrices, type EtfProduct } from '@/lib/api';

interface PriceRow {
  symbol: string;
  label: string;
  price: string;
}

function toRows(prices: MarketPrices): PriceRow[] {
  return [
    { symbol: 'XAU', label: 'Gold / gram', price: `$${prices.goldUsdPerGram.toFixed(2)}` },
    { symbol: 'XAG', label: 'Silver / gram', price: `$${prices.silverUsdPerGram.toFixed(2)}` },
    { symbol: 'BTC', label: 'Bitcoin', price: `$${prices.btcUsd.toLocaleString()}` },
    { symbol: 'EURUSD', label: 'EUR / USD', price: prices.eurUsd.toFixed(4) },
  ];
}

export default function MarketScreen() {
  const colors = useThemeColors();
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [etfs, setEtfs] = useState<EtfProduct[]>([]);
  const [tab, setTab] = useState<'metals' | 'etfs'>('metals');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const goalPct = Math.round((savingsGoal.currentGrams / savingsGoal.targetGrams) * 100);

  async function load() {
    try {
      const [priceRes, etfRes] = await Promise.all([
        marketApi.prices(),
        etfsApi.list().catch(() => ({ etfs: [] })),
      ]);
      setRows(toRows(priceRes.prices));
      setEtfs(etfRes.etfs);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load market data');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  return (
    <FlatList
      data={tab === 'metals' ? rows : []}
      keyExtractor={(item) => item.symbol}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      contentContainerStyle={styles.container}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Market & Vault</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>
            Live physical bullion spot and fractional commodity baskets
          </Text>

          <View style={styles.tabBar}>
            <Pressable
              onPress={() => setTab('metals')}
              style={[
                styles.tabButton,
                tab === 'metals' && { backgroundColor: colors.tint },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: tab === 'metals' ? '#fff' : colors.text },
                ]}
              >
                Spot Metals & FX
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('etfs')}
              style={[
                styles.tabButton,
                tab === 'etfs' && { backgroundColor: colors.tint },
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: tab === 'etfs' ? '#fff' : colors.text },
                ]}
              >
                Fractional ETFs
              </Text>
            </Pressable>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          {tab === 'etfs' && (
            <View style={styles.etfList}>
              {etfs.map((etf) => (
                <View
                  key={etf.ticker}
                  style={[
                    styles.card,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.row}>
                    <View>
                      <Text style={[styles.symbol, { color: colors.text }]}>
                        {etf.ticker}
                      </Text>
                      <Text style={[styles.label, { color: colors.muted }]}>
                        {etf.name}
                      </Text>
                    </View>
                    <Text style={[styles.price, { color: colors.text }]}>
                      ${etf.pricePerShareUsd.toFixed(2)}
                    </Text>
                  </View>
                  <View style={styles.etfMeta}>
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      Gold: {etf.goldWeightGrams}g · Silver: {etf.silverWeightGrams}g · Fee: {etf.expenseRatioPct}%
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {tab === 'metals' && (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {savingsGoal.title}
              </Text>
              <Text style={[styles.cardSubtitle, { color: colors.muted }]}>
                {savingsGoal.currentGrams}g of {savingsGoal.targetGrams}g ({goalPct}%)
              </Text>
              <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.progressBar,
                    {
                      width: `${Math.min(goalPct, 100)}%`,
                      backgroundColor: colors.tint,
                    },
                  ]}
                />
              </View>
            </View>
          )}
        </View>
      }
      renderItem={({ item }) => (
        <View
          style={[
            styles.card,
            styles.row,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View>
            <Text style={[styles.symbol, { color: colors.text }]}>{item.symbol}</Text>
            <Text style={[styles.label, { color: colors.muted }]}>{item.label}</Text>
          </View>
          <Text style={[styles.price, { color: colors.text }]}>{item.price}</Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  tabBar: { flexDirection: 'row', gap: 8, marginVertical: 6 },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  tabText: { fontSize: 12, fontWeight: '600' },
  etfList: { gap: 10, marginTop: 4 },
  card: { padding: 16, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  cardSubtitle: { fontSize: 13, marginTop: 4 },
  progressTrack: { height: 8, borderRadius: 4, marginTop: 12, overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  symbol: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 13, marginTop: 2 },
  price: { fontSize: 16, fontWeight: '600' },
  etfMeta: { marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#f3f4f6' },
  metaText: { fontSize: 11 },
  error: { color: '#ef4444', fontSize: 13 },
});
