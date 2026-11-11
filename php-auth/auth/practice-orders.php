<?php

declare(strict_types=1);

/**
 * Practice metal order API (London connectors Phase B stub).
 * GET  /auth/practice-orders.php          — list own orders
 * POST /auth/practice-orders.php          — create quoted
 * POST /auth/practice-orders.php?action=pay&id=…
 * POST /auth/practice-orders.php?action=allocate&id=…
 * POST /auth/practice-orders.php?action=mint&id=…   → always 403
 * POST /auth/practice-orders.php?action=cancel&id=…
 */

require_once dirname(__DIR__) . '/auth-lib/bootstrap.php';

use Aurix\Auth\PracticeMetalOrders;
use Aurix\Auth\PracticeMintGatedException;
use Aurix\Auth\SessionAuth;

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
    http_response_code(204);
    exit;
}

$session = SessionAuth::user();
if ($session === null) {
    SessionAuth::json(['error' => 'Unauthorized', ...PracticeMetalOrders::gatePayload()], 401);
}

$email = strtolower(trim((string) ($session['email'] ?? '')));
if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    SessionAuth::json(['error' => 'Email required on session', ...PracticeMetalOrders::gatePayload()], 400);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = isset($_GET['action']) ? strtolower(trim((string) $_GET['action'])) : '';
$id = isset($_GET['id']) ? trim((string) $_GET['id']) : '';

try {
    if ($method === 'GET') {
        SessionAuth::json([
            ...PracticeMetalOrders::gatePayload(),
            'orders' => PracticeMetalOrders::forEmail($email),
        ]);
    }

    if ($method !== 'POST') {
        SessionAuth::json(['error' => 'Method not allowed'], 405);
    }

    $raw = file_get_contents('php://input');
    $body = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($body)) {
        $body = [];
    }
    if ($id === '' && isset($body['id'])) {
        $id = trim((string) $body['id']);
    }

    if ($action === '' || $action === 'create') {
        SessionAuth::json(PracticeMetalOrders::create($email, $body), 201);
    }

    if ($id === '') {
        SessionAuth::json(['error' => 'id required', ...PracticeMetalOrders::gatePayload()], 400);
    }

    if ($action === 'pay') {
        SessionAuth::json(PracticeMetalOrders::pay($email, $id));
    }
    if ($action === 'allocate') {
        SessionAuth::json(PracticeMetalOrders::allocate($email, $id));
    }
    if ($action === 'cancel') {
        SessionAuth::json(PracticeMetalOrders::cancel($email, $id));
    }
    if ($action === 'mint') {
        PracticeMetalOrders::mint($email, $id);
    }

    SessionAuth::json(['error' => 'Unknown action', ...PracticeMetalOrders::gatePayload()], 400);
} catch (PracticeMintGatedException $e) {
    SessionAuth::json([
        'error' => $e->getMessage(),
        ...PracticeMetalOrders::gatePayload(),
    ], 403);
} catch (\InvalidArgumentException $e) {
    SessionAuth::json(['error' => $e->getMessage(), ...PracticeMetalOrders::gatePayload()], 400);
} catch (\RuntimeException $e) {
    $msg = $e->getMessage();
    $code = str_contains($msg, 'not found') ? 404 : (str_contains($msg, 'Not your') ? 403 : 409);
    SessionAuth::json(['error' => $msg, ...PracticeMetalOrders::gatePayload()], $code);
} catch (\Throwable $e) {
    SessionAuth::json(['error' => 'Practice order failed', ...PracticeMetalOrders::gatePayload()], 500);
}
