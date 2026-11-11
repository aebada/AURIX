import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, Modal } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { Text, View } from '@/components/Themed';
import { useThemeColors } from '@/components/useThemeColors';
import { useAuth } from '@/lib/auth-context';
import { walletApi, paymentsApi, ApiError, type Asset } from '@/lib/api';

const actions = [
  { key: 'send', label: 'Send', ios: 'arrow.up.circle.fill', android: 'arrow_upward' },
  { key: 'topup', label: 'Deposit', ios: 'plus.circle.fill', android: 'add_circle' },
  { key: 'qr', label: 'QR Invoice', ios: 'qrcode.viewfinder', android: 'qr_code_scanner' },
  { key: 'payout', label: 'Withdraw', ios: 'building.columns.circle.fill', android: 'account_balance' },
] as const;

const ASSETS: Asset[] = ['FIAT', 'GOLD', 'SILVER'];

export default function PaymentsScreen() {
  const colors = useThemeColors();
  const { token, user } = useAuth();
  const [modalType, setModalType] = useState<'send' | 'topup' | 'qr' | 'payout' | null>(null);

  // Send state
  const [asset, setAsset] = useState<Asset>('FIAT');
  const [toEmail, setToEmail] = useState('');
  const [amount, setAmount] = useState('');

  // Top-up & Payout state
  const [fiatAmountCents, setFiatAmountCents] = useState('5000');
  const [iban, setIban] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSend() {
    if (!token || !toEmail || !amount) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await walletApi.transfer(token, toEmail, asset, Number(amount));
      if (res.transaction.status === 'pending') {
        setNotice(`Transfer of ${amount} ${asset.toLowerCase()} flagged by AML risk engine — awaiting manual compliance review.`);
      } else {
        setNotice(`Sent ${amount} ${asset.toLowerCase()} to ${toEmail}.`);
      }
      setToEmail('');
      setAmount('');
      setModalType(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Transfer failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDepositIntent() {
    if (!token || !fiatAmountCents) return;
    setBusy(true);
    setError(null);
    try {
      const res = await paymentsApi.depositIntent(token, Number(fiatAmountCents));
      setNotice(`Payment intent ${res.intent.intentId} created. Ready for Stripe card sheet.`);
      setModalType(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Deposit initiation failed');
    } finally {
      setBusy(false);
    }
  }

  async function handlePayout() {
    if (!token || !fiatAmountCents || !iban) return;
    setBusy(true);
    setError(null);
    try {
      await paymentsApi.payout(token, Number(fiatAmountCents), iban);
      setNotice(`Withdrawal of €${(Number(fiatAmountCents) / 100).toFixed(2)} dispatched to ${iban}.`);
      setModalType(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Payout request failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Payments & Rails</Text>
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          Instant multi-currency bullion transfers, IBAN payouts, and QR invoices
        </Text>
      </View>

      {notice && (
        <View style={[styles.card, { borderColor: '#10b981', backgroundColor: '#ecfdf5' }]}>
          <Text style={{ color: '#065f46', fontSize: 13, fontWeight: '500' }}>{notice}</Text>
        </View>
      )}

      {error && (
        <View style={[styles.card, { borderColor: '#ef4444', backgroundColor: '#fef2f2' }]}>
          <Text style={{ color: '#b91c1c', fontSize: 13, fontWeight: '500' }}>{error}</Text>
        </View>
      )}

      <View style={styles.actionGrid}>
        {actions.map((act) => (
          <Pressable
            key={act.key}
            onPress={() => {
              setError(null);
              setModalType(act.key as any);
            }}
            style={[styles.actionButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <SymbolView name={act.ios as any} size={28} tintColor={colors.tint} />
            <Text style={[styles.actionLabel, { color: colors.text }]}>{act.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Action Modals */}
      <Modal visible={modalType === 'send'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Send Bullion or Fiat</Text>
            
            <View style={styles.assetSelector}>
              {ASSETS.map((a) => (
                <Pressable
                  key={a}
                  onPress={() => setAsset(a)}
                  style={[styles.pill, asset === a && { backgroundColor: colors.tint }]}
                >
                  <Text style={[styles.pillText, { color: asset === a ? '#fff' : colors.text }]}>{a}</Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              placeholder="Recipient email"
              placeholderTextColor={colors.muted}
              value={toEmail}
              onChangeText={setToEmail}
            />

            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              placeholder={`Amount (${asset === 'FIAT' ? 'USD/EUR' : 'grams'})`}
              placeholderTextColor={colors.muted}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />

            <View style={styles.modalButtons}>
              <Pressable onPress={() => setModalType(null)} style={styles.cancelBtn}>
                <Text style={{ color: colors.muted }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleSend} disabled={busy} style={[styles.primaryBtn, { backgroundColor: colors.tint }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Confirm Send</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalType === 'topup'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Deposit Fiat Funds</Text>
            <Text style={[styles.modalSub, { color: colors.muted }]}>Initiates a licensed payment intent via Stripe or Tap Rails.</Text>

            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              placeholder="Amount in cents (e.g. 5000 = €50)"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              value={fiatAmountCents}
              onChangeText={setFiatAmountCents}
            />

            <View style={styles.modalButtons}>
              <Pressable onPress={() => setModalType(null)} style={styles.cancelBtn}>
                <Text style={{ color: colors.muted }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handleDepositIntent} disabled={busy} style={[styles.primaryBtn, { backgroundColor: colors.tint }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Proceed to Checkout</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalType === 'payout'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Withdraw to Bank (IBAN)</Text>
            <Text style={[styles.modalSub, { color: colors.muted }]}>Requires verified KYC status. Debits wallet fiat balance.</Text>

            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              placeholder="Amount in cents (e.g. 10000 = €100)"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              value={fiatAmountCents}
              onChangeText={setFiatAmountCents}
            />

            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
              placeholder="Destination IBAN (e.g. DE89...)"
              placeholderTextColor={colors.muted}
              value={iban}
              onChangeText={setIban}
            />

            <View style={styles.modalButtons}>
              <Pressable onPress={() => setModalType(null)} style={styles.cancelBtn}>
                <Text style={{ color: colors.muted }}>Cancel</Text>
              </Pressable>
              <Pressable onPress={handlePayout} disabled={busy} style={[styles.primaryBtn, { backgroundColor: colors.tint }]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Dispatch Payout</Text>}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={modalType === 'qr'} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, alignItems: 'center' }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Receive via QR Code</Text>
            <Text style={[styles.modalSub, { color: colors.muted, textAlign: 'center' }]}>
              Show this invoice to receive instant physical vaulted gold or fiat.
            </Text>

            <View style={styles.qrPlaceholder}>
              <SymbolView name="qrcode" size={140} tintColor={colors.tint} />
            </View>

            <Text style={[styles.qrUser, { color: colors.text }]}>{user?.email || 'user@aurix.gold'}</Text>

            <Pressable onPress={() => setModalType(null)} style={[styles.cancelBtn, { marginTop: 16 }]}>
              <Text style={{ color: colors.tint, fontWeight: '600' }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  header: { gap: 6 },
  title: { fontSize: 24, fontWeight: '700' },
  subtitle: { fontSize: 13 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  actionButton: {
    flex: 1,
    minWidth: '45%',
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 8,
  },
  actionLabel: { fontSize: 14, fontWeight: '600' },
  card: { padding: 14, borderRadius: 12, borderWidth: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 20, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSub: { fontSize: 12 },
  assetSelector: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb' },
  pillText: { fontSize: 12, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14 },
  modalButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 8 },
  cancelBtn: { padding: 10, justifyContent: 'center' },
  primaryBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10 },
  primaryBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  qrPlaceholder: { padding: 20, backgroundColor: '#f9fafb', borderRadius: 16, marginVertical: 12 },
  qrUser: { fontSize: 14, fontWeight: '600' },
});
