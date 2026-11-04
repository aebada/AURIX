<?php

declare(strict_types=1);

namespace Aurix\Auth;

/**
 * Internal metal reservation ledger (fiat paid → grams reserved).
 *
 * BPC mint is gated (RESERVE_LIVE / signed London custody). Paid checkout
 * only records a reservation — never mints from a webhook.
 * liveVault / liveCustody stay false until a signed custodian + audit.
 */
final class MetalLedger
{
    private const FILE = 'metal-ledger.json';

    public const GRAMS_PER_BPC = 0.0001;

    /**
     * Mark paid reservation on the internal ledger. Does NOT mint BPC.
     *
     * @param array<string, mixed> $order
     * @return array<string, mixed>
     */
    public static function settlePaidOrder(array $order): array
    {
        if (($order['minted'] ?? false) === true) {
            // Legacy rows that already minted stay as-is (honest history).
            return $order;
        }
        if (($order['status'] ?? '') === 'paid' && ($order['reserved'] ?? false) === true) {
            return $order;
        }

        $email = strtolower(trim((string) ($order['email'] ?? '')));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $email = 'guest+' . $order['id'] . '@aurixapp.de';
            $order['email'] = $email;
        }

        $metal = ($order['metal'] ?? 'gold') === 'silver' ? 'silver' : 'gold';
        $grams = round((float) ($order['grams'] ?? 0), 6);
        if ($grams <= 0) {
            throw new \RuntimeException('cannot_reserve_zero');
        }

        // Indicative BPC equivalent only — not minted supply.
        $bpc = (int) round($grams / self::GRAMS_PER_BPC);
        $state = self::load();
        $wallet = $state['wallets'][$email] ?? self::emptyWallet($email);

        if ($metal === 'gold') {
            $wallet['goldGrams'] = round($wallet['goldGrams'] + $grams, 6);
            $state['vault']['goldGrams'] = round($state['vault']['goldGrams'] + $grams, 6);
        } else {
            $wallet['silverGrams'] = round($wallet['silverGrams'] + $grams, 6);
            $state['vault']['silverGrams'] = round($state['vault']['silverGrams'] + $grams, 6);
        }

        if (!in_array($order['id'], $wallet['orders'], true)) {
            $wallet['orders'][] = $order['id'];
        }
        $wallet['updatedAt'] = gmdate('c');
        $state['wallets'][$email] = $wallet;
        $state['vault']['updatedAt'] = gmdate('c');
        self::save($state);

        $order['status'] = 'paid';
        $order['allocation'] = 'pending_certification';
        $order['reserved'] = true;
        $order['minted'] = false;
        $order['bpc'] = $bpc; // indicative unit count only
        $order['liveMint'] = false;
        $order['liveCustody'] = false;
        $order['liveVault'] = false;
        $order['note'] = 'Payment received. Grams reserved pending certification — not vaulted metal; BPC mint gated.';

        return $order;
    }

    /**
     * @return array<string, mixed>
     */
    public static function walletForEmail(string $email): array
    {
        $email = strtolower(trim($email));
        $state = self::load();
        $wallet = $state['wallets'][$email] ?? self::emptyWallet($email);
        $wallet['liveVault'] = false;
        $wallet['liveCustody'] = false;
        $wallet['note'] = 'Reserved grams from paid checkout. Not vaulted/redeemable metal; BPC mint gated until certification.';

        return $wallet;
    }

    /**
     * @return array<string, mixed>
     */
    public static function vaultReport(): array
    {
        $state = self::load();

        return [
            'asOf' => $state['vault']['updatedAt'] ?? gmdate('c'),
            'goldGrams' => $state['vault']['goldGrams'],
            'silverGrams' => $state['vault']['silverGrams'],
            'practice' => true,
            'internalReserve' => true,
            'liveVault' => false,
            'attested' => false,
            'note' => 'Sum of paid reservations pending certification. Not LBMA-attested London bars.',
        ];
    }

    /**
     * @return array{email:string,goldGrams:float,silverGrams:float,goldBpc:int,silverBpc:int,orders:list<string>,updatedAt:?string}
     */
    private static function emptyWallet(string $email): array
    {
        return [
            'email' => $email,
            'goldGrams' => 0.0,
            'silverGrams' => 0.0,
            'goldBpc' => 0,
            'silverBpc' => 0,
            'orders' => [],
            'updatedAt' => null,
        ];
    }

    /**
     * @return array{wallets:array<string,mixed>,vault:array{goldGrams:float,silverGrams:float,updatedAt:?string}}
     */
    private static function load(): array
    {
        $path = self::path();
        if (!is_file($path)) {
            return [
                'wallets' => [],
                'vault' => ['goldGrams' => 0.0, 'silverGrams' => 0.0, 'updatedAt' => null],
            ];
        }
        $raw = file_get_contents($path);
        $data = is_string($raw) ? json_decode($raw, true) : null;
        if (!is_array($data)) {
            return [
                'wallets' => [],
                'vault' => ['goldGrams' => 0.0, 'silverGrams' => 0.0, 'updatedAt' => null],
            ];
        }
        $data['wallets'] = is_array($data['wallets'] ?? null) ? $data['wallets'] : [];
        $vault = is_array($data['vault'] ?? null) ? $data['vault'] : [];
        $data['vault'] = [
            'goldGrams' => (float) ($vault['goldGrams'] ?? 0),
            'silverGrams' => (float) ($vault['silverGrams'] ?? 0),
            'updatedAt' => $vault['updatedAt'] ?? null,
        ];

        return $data;
    }

    /**
     * @param array<string, mixed> $state
     */
    private static function save(array $state): void
    {
        $dir = dirname(self::path());
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        file_put_contents(self::path(), json_encode($state, JSON_PRETTY_PRINT), LOCK_EX);
    }

    private static function path(): string
    {
        return dirname(__DIR__) . '/data/' . self::FILE;
    }
}
