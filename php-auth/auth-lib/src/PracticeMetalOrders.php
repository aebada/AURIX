<?php

declare(strict_types=1);

namespace Aurix\Auth;

/**
 * Practice London order machine (agreement-free path).
 * quoted → paid → allocated (mock). Mint always refused (403).
 * No BullionVault / Goldmoney / Brink’s calls.
 */
final class PracticeMetalOrders
{
    private const FILE = 'practice-metal-orders.json';

    private const GATE_NOTE =
        'Practice metal orders only. Live allocate/mint stays gated until signed London custody + RESERVE_LIVE.';

    /**
     * @return array{liveMint:false,reserveLive:false,liveCustody:false,note:string}
     */
    public static function gatePayload(): array
    {
        return [
            'liveMint' => false,
            'reserveLive' => false,
            'liveCustody' => false,
            'note' => self::GATE_NOTE,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public static function forEmail(string $email): array
    {
        $email = strtolower(trim($email));
        if ($email === '') {
            return [];
        }
        $rows = [];
        foreach (self::all() as $row) {
            if (strtolower(trim((string) ($row['email'] ?? ''))) === $email) {
                $rows[] = $row;
            }
        }
        usort($rows, static function (array $a, array $b): int {
            return strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? ''));
        });

        return $rows;
    }

    /**
     * @param array<string, mixed> $body
     * @return array<string, mixed>
     */
    public static function create(string $email, array $body): array
    {
        $email = strtolower(trim($email));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new \InvalidArgumentException('authenticated email required');
        }

        $metal = isset($body['metal']) ? strtolower(trim((string) $body['metal'])) : 'gold';
        if ($metal !== 'gold' && $metal !== 'silver') {
            throw new \InvalidArgumentException('metal must be gold or silver');
        }

        $fiatCurrency = isset($body['fiatCurrency']) ? strtoupper(trim((string) $body['fiatCurrency'])) : 'EUR';
        if ($fiatCurrency !== 'EUR' && $fiatCurrency !== 'USD') {
            $fiatCurrency = 'EUR';
        }

        $grams = isset($body['grams']) ? (float) $body['grams'] : 0.0;
        $fiatAmount = isset($body['fiatAmount']) ? (float) $body['fiatAmount'] : 0.0;
        if ($grams <= 0 && $fiatAmount <= 0) {
            throw new \InvalidArgumentException('Provide grams or fiatAmount');
        }

        $quotes = MetalQuotes::fetch($fiatCurrency);
        $quoteRow = null;
        foreach ($quotes['quotes'] ?? [] as $q) {
            if (($q['metal'] ?? '') === $metal) {
                $quoteRow = $q;
                break;
            }
        }
        if ($quoteRow === null || !isset($quoteRow['pricePerGram']) || (float) $quoteRow['pricePerGram'] <= 0) {
            throw new \RuntimeException('Quote unavailable');
        }
        $ppg = (float) $quoteRow['pricePerGram'];
        if ($grams > 0 && $fiatAmount <= 0) {
            $fiatAmount = round($grams * $ppg, 2);
        } elseif ($fiatAmount > 0 && $grams <= 0) {
            $grams = round($fiatAmount / $ppg, 4);
        }

        $order = [
            'id' => 'prac_' . bin2hex(random_bytes(8)),
            'email' => $email,
            'metal' => $metal,
            'grams' => $grams,
            'fiatAmount' => $fiatAmount,
            'fiatEur' => $fiatCurrency === 'EUR' ? $fiatAmount : $fiatAmount,
            'fiatCurrency' => $fiatCurrency,
            'status' => 'quoted',
            'quoteId' => 'quote_' . ($quoteRow['source'] ?? 'mock') . '_' . ($quoteRow['kind'] ?? 'practice'),
            'pricePerGram' => $ppg,
            'custodyAllocationId' => null,
            'minted' => false,
            'liveMint' => false,
            'liveCustody' => false,
            'liveVault' => false,
            'practice' => true,
            'note' => self::GATE_NOTE,
            'createdAt' => gmdate('c'),
            'updatedAt' => gmdate('c'),
        ];
        self::upsert($order);

        return [
            ...self::gatePayload(),
            'order' => $order,
            'quote' => array_merge($quoteRow, ['liveCustody' => false]),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function pay(string $email, string $orderId): array
    {
        $order = self::requireOwn($email, $orderId);
        if (($order['status'] ?? '') !== 'quoted') {
            throw new \RuntimeException('Cannot pay from status ' . ($order['status'] ?? ''));
        }
        $order['status'] = 'paid';
        $order['note'] = 'Practice paid mark — not a licensed PSP capture. Fiat on-ramp stays separate.';
        $order['updatedAt'] = gmdate('c');
        self::upsert($order);

        return [...self::gatePayload(), 'order' => $order];
    }

    /**
     * @return array<string, mixed>
     */
    public static function allocate(string $email, string $orderId): array
    {
        $order = self::requireOwn($email, $orderId);
        if (($order['status'] ?? '') !== 'paid') {
            throw new \RuntimeException('Cannot allocate from status ' . ($order['status'] ?? ''));
        }
        $allocId = 'alloc_practice_' . bin2hex(random_bytes(4));
        $order['status'] = 'allocated';
        $order['custodyAllocationId'] = $allocId;
        $order['note'] = 'Practice allocation via mock custody — not a London vault or allocated-platform fill.';
        $order['updatedAt'] = gmdate('c');
        self::upsert($order);

        $allocation = [
            'id' => $allocId,
            'grams' => $order['grams'],
            'metal' => $order['metal'],
            'status' => 'confirmed',
            'practice' => true,
            'liveVault' => false,
            'createdAt' => gmdate('c'),
            'confirmedAt' => gmdate('c'),
            'note' => 'Practice custody stub only — not vaulted or redeemable metal.',
        ];

        return [...self::gatePayload(), 'order' => $order, 'allocation' => $allocation];
    }

    /**
     * Always refuse — BPC mint gated.
     *
     * @return never
     */
    public static function mint(string $email, string $orderId): void
    {
        self::requireOwn($email, $orderId);
        throw new PracticeMintGatedException(
            'BPC mint is gated while RESERVE_LIVE=false and no signed London custody. POST mint always 403.',
        );
    }

    /**
     * @return array<string, mixed>
     */
    public static function cancel(string $email, string $orderId): array
    {
        $order = self::requireOwn($email, $orderId);
        $status = (string) ($order['status'] ?? '');
        if ($status !== 'quoted' && $status !== 'paid') {
            throw new \RuntimeException('Cannot cancel from status ' . $status);
        }
        $order['status'] = 'cancelled';
        $order['updatedAt'] = gmdate('c');
        self::upsert($order);

        return [...self::gatePayload(), 'order' => $order];
    }

    /**
     * @return array<string, mixed>
     */
    private static function requireOwn(string $email, string $orderId): array
    {
        $email = strtolower(trim($email));
        $order = self::find($orderId);
        if ($order === null) {
            throw new \RuntimeException('Metal order not found');
        }
        if (strtolower(trim((string) ($order['email'] ?? ''))) !== $email) {
            throw new \RuntimeException('Not your order');
        }

        return $order;
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function find(string $id): ?array
    {
        foreach (self::all() as $row) {
            if (($row['id'] ?? '') === $id) {
                return $row;
            }
        }

        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function all(): array
    {
        $path = self::path();
        if (!is_file($path)) {
            return [];
        }
        $raw = file_get_contents($path);
        $data = is_string($raw) ? json_decode($raw, true) : null;

        return is_array($data) ? $data : [];
    }

    /**
     * @param array<string, mixed> $order
     */
    private static function upsert(array $order): void
    {
        $rows = self::all();
        $found = false;
        foreach ($rows as $i => $row) {
            if (($row['id'] ?? '') === ($order['id'] ?? '')) {
                $rows[$i] = $order;
                $found = true;
                break;
            }
        }
        if (!$found) {
            $rows[] = $order;
        }
        $dir = dirname(self::path());
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        file_put_contents(self::path(), json_encode($rows, JSON_PRETTY_PRINT), LOCK_EX);
    }

    private static function path(): string
    {
        return dirname(__DIR__) . '/data/' . self::FILE;
    }
}
