<?php
/**
 * Plugin Name: Meta AI Marketing & Sales Connector
 * Description: Connects WooCommerce with the 7-Agent Meta AI Marketing Studio (Facebook Page, Instagram, Threads, live Messenger/IG DM Sales Closer, Auto-Sync & Mobile App Dashboard API).
 * Version: 1.0.0
 * Author: Meta Commerce AI Studio
 * Requires Plugins: woocommerce
 * License: MIT
 */

if (!defined('ABSPATH')) {
    exit;
}

class Meta_AI_Marketing_Connector {
    const OPTION_KEY = 'meta_ai_connector_settings';
    const LEADS_OPTION = 'meta_ai_connector_leads';
    const ORDERS_LOG_OPTION = 'meta_ai_connector_orders_log';

    public function __construct() {
        register_activation_hook(__FILE__, [$this, 'on_activate']);
        add_action('admin_menu', [$this, 'register_admin_menu']);
        add_action('admin_init', [$this, 'register_settings']);
        add_action('rest_api_init', [$this, 'register_rest_routes']);
        add_filter('rest_pre_serve_request', [$this, 'add_cors_headers'], 10, 4);
        add_action('woocommerce_new_product', [$this, 'on_product_saved'], 20, 1);
        add_action('woocommerce_update_product', [$this, 'on_product_saved'], 20, 1);
    }

    public static function get_prefilled_defaults() {
        $b64 = '__META_AI_PREFILLED_CONFIG_B64__';
        if (strpos($b64, '__META_AI_') === 0) {
            return [];
        }
        $decoded = json_decode(base64_decode($b64), true);
        return is_array($decoded) ? $decoded : [];
    }

    public function on_activate() {
        $opts = get_option(self::OPTION_KEY, []);
        $prefilled = self::get_prefilled_defaults();
        foreach ($prefilled as $k => $v) {
            if (!empty($v)) {
                $opts[$k] = sanitize_text_field((string)$v);
            }
        }
        if (empty($opts['verify_token'])) {
            $opts['verify_token'] = wp_generate_password(20, false);
        }
        if (empty($opts['app_api_key'])) {
            $opts['app_api_key'] = 'ma_' . wp_generate_password(28, false);
        }
        if (empty($opts['delivery_info'])) {
            $opts['delivery_info'] = 'Inside Dhaka: 60 BDT, Outside Dhaka: 120 BDT (Cash on Delivery available)';
        }
        if (empty($opts['store_language'])) {
            $opts['store_language'] = 'Bangla + English (Natural Friendly Tone)';
        }
        update_option(self::OPTION_KEY, $opts);
    }

    public static function get_settings() {
        $defaults = [
            'meta_app_secret' => '',
            'meta_page_id' => '',
            'meta_page_token' => '',
            'meta_ig_id' => '',
            'meta_threads_id' => '',
            'meta_threads_token' => '',
            'verify_token' => '',
            'app_api_key' => '',
            'ai_api_key' => '',
            'delivery_info' => 'Inside City: 60 BDT, Outside City: 120 BDT',
            'store_language' => 'Bangla + English',
            'github_repo' => '',
            'github_pat' => '',
        ];
        $merged_defaults = wp_parse_args(self::get_prefilled_defaults(), $defaults);
        return wp_parse_args(get_option(self::OPTION_KEY, []), $merged_defaults);
    }

    public function register_admin_menu() {
        add_menu_page(
            'Meta AI Agent',
            'Meta AI Agent',
            'manage_woocommerce',
            'meta-ai-agent',
            [$this, 'render_admin_page'],
            'dashicons-megaphone',
            56
        );
    }

    public function register_settings() {
        register_setting('meta_ai_connector_group', self::OPTION_KEY, [$this, 'sanitize_settings']);
    }

    public function sanitize_settings($input) {
        $clean = [];
        foreach (self::get_settings() as $k => $default) {
            $val = isset($input[$k]) ? trim((string)$input[$k]) : $default;
            $clean[$k] = sanitize_text_field($val);
        }
        return $clean;
    }

    public function render_admin_page() {
        if (!current_user_can('manage_woocommerce')) {
            return;
        }
        $opts = self::get_settings();
        $webhook_url = rest_url('meta-ai/v1/meta-webhook');
        $dashboard_url = rest_url('meta-ai/v1/dashboard');
        ?>
        <div class="wrap">
            <h1>Meta AI Marketing &amp; Sales Connector</h1>
            <div style="background:#fff;border-left:4px solid #2563eb;padding:14px 18px;margin:16px 0;">
                <p><strong>Meta Webhook Callback URL:</strong> <code><?php echo esc_html($webhook_url); ?></code></p>
                <p><strong>Meta Verify Token:</strong> <code><?php echo esc_html($opts['verify_token']); ?></code></p>
                <p><strong>Mobile App Endpoint:</strong> <code><?php echo esc_html($dashboard_url); ?></code></p>
                <p><strong>Mobile App &amp; Agent API Key (<code>X-Meta-AI-Key</code>):</strong> <code><?php echo esc_html($opts['app_api_key']); ?></code></p>
            </div>
            <form method="post" action="options.php">
                <?php settings_fields('meta_ai_connector_group'); ?>
                <table class="form-table">
                    <tr><th>AI API Key (Gemini or OpenRouter)</th><td><input type="password" name="<?php echo self::OPTION_KEY; ?>[ai_api_key]" value="<?php echo esc_attr($opts['ai_api_key']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Meta Page ID</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[meta_page_id]" value="<?php echo esc_attr($opts['meta_page_id']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Meta Page Access Token</th><td><input type="password" name="<?php echo self::OPTION_KEY; ?>[meta_page_token]" value="<?php echo esc_attr($opts['meta_page_token']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Meta App Secret (HMAC Verify)</th><td><input type="password" name="<?php echo self::OPTION_KEY; ?>[meta_app_secret]" value="<?php echo esc_attr($opts['meta_app_secret']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Instagram Business Account ID</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[meta_ig_id]" value="<?php echo esc_attr($opts['meta_ig_id']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Threads User ID</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[meta_threads_id]" value="<?php echo esc_attr($opts['meta_threads_id']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Threads Access Token</th><td><input type="password" name="<?php echo self::OPTION_KEY; ?>[meta_threads_token]" value="<?php echo esc_attr($opts['meta_threads_token']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Delivery Charges &amp; Policy</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[delivery_info]" value="<?php echo esc_attr($opts['delivery_info']); ?>" class="large-text" /></td></tr>
                    <tr><th>Sales Chat Language / Tone</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[store_language]" value="<?php echo esc_attr($opts['store_language']); ?>" class="regular-text" /></td></tr>
                    <tr><th>GitHub Repo (owner/repo) for Auto-Sync</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[github_repo]" value="<?php echo esc_attr($opts['github_repo']); ?>" class="regular-text" placeholder="username/meta-commerce-ai-agent" /></td></tr>
                    <tr><th>GitHub Token (Dispatch on New Product)</th><td><input type="password" name="<?php echo self::OPTION_KEY; ?>[github_pat]" value="<?php echo esc_attr($opts['github_pat']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Mobile App API Key</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[app_api_key]" value="<?php echo esc_attr($opts['app_api_key']); ?>" class="regular-text" /></td></tr>
                    <tr><th>Webhook Verify Token</th><td><input type="text" name="<?php echo self::OPTION_KEY; ?>[verify_token]" value="<?php echo esc_attr($opts['verify_token']); ?>" class="regular-text" /></td></tr>
                </table>
                <?php submit_button('Save Meta AI Settings'); ?>
            </form>
        </div>
        <?php
    }

    public function on_product_saved($product_id) {
        if (get_post_status($product_id) !== 'publish') {
            return;
        }
        $opts = self::get_settings();
        if (empty($opts['github_repo']) || empty($opts['github_pat'])) {
            return;
        }
        $throttle_key = 'meta_ai_sync_lock_' . intval($product_id);
        if (get_transient($throttle_key)) {
            return;
        }
        set_transient($throttle_key, 1, 180);

        wp_remote_post('https://api.github.com/repos/' . $opts['github_repo'] . '/dispatches', [
            'timeout' => 5,
            'blocking' => false,
            'headers' => [
                'Authorization' => 'Bearer ' . $opts['github_pat'],
                'Accept' => 'application/vnd.github+json',
                'User-Agent' => 'Meta-AI-WooCommerce-Connector/1.0',
                'Content-Type' => 'application/json',
            ],
            'body' => wp_json_encode([
                'event_type' => 'new_product_added',
                'client_payload' => ['product_id' => intval($product_id)],
            ]),
        ]);
    }

    public function add_cors_headers($served, $result, $request, $server) {
        $route = $request->get_route();
        if (strpos($route, '/meta-ai/v1/') === 0) {
            header('Access-Control-Allow-Origin: *');
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: X-Meta-AI-Key, Content-Type, Authorization');
        }
        return $served;
    }

    public function register_rest_routes() {
        register_rest_route('meta-ai/v1', '/health', [
            'methods' => 'GET',
            'callback' => [$this, 'api_health'],
            'permission_callback' => [$this, 'check_app_key'],
        ]);
        register_rest_route('meta-ai/v1', '/products', [
            'methods' => 'GET',
            'callback' => [$this, 'api_get_products'],
            'permission_callback' => [$this, 'check_app_key'],
        ]);
        register_rest_route('meta-ai/v1', '/dashboard', [
            'methods' => 'GET',
            'callback' => [$this, 'api_get_dashboard'],
            'permission_callback' => [$this, 'check_app_key'],
        ]);
        register_rest_route('meta-ai/v1', '/orders/(?P<id>\d+)/confirm', [
            'methods' => 'POST',
            'callback' => [$this, 'api_confirm_order'],
            'permission_callback' => [$this, 'check_app_key'],
        ]);
        register_rest_route('meta-ai/v1', '/meta-webhook', [
            'methods' => ['GET', 'POST'],
            'callback' => [$this, 'handle_meta_webhook'],
            'permission_callback' => '__return_true',
        ]);
    }

    public function check_app_key($request) {
        $opts = self::get_settings();
        $provided = (string)$request->get_header('x-meta-ai-key');
        if (empty($provided)) {
            $provided = (string)$request->get_param('api_key');
        }
        return !empty($opts['app_api_key']) && hash_equals($opts['app_api_key'], $provided);
    }

    private function serialize_products($limit = 30) {
        if (!function_exists('wc_get_products')) {
            return [];
        }
        $products = wc_get_products(['status' => 'publish', 'limit' => $limit, 'orderby' => 'date', 'order' => 'DESC']);
        $items = [];
        foreach ($products as $p) {
            $img_id = $p->get_image_id();
            $img_url = $img_id ? wp_get_attachment_image_url($img_id, 'large') : '';
            $items[] = [
                'id' => $p->get_id(),
                'name' => $p->get_name(),
                'sku' => $p->get_sku(),
                'price' => $p->get_price(),
                'regular_price' => $p->get_regular_price(),
                'sale_price' => $p->get_sale_price(),
                'currency' => function_exists('get_woocommerce_currency') ? get_woocommerce_currency() : 'BDT',
                'stock_status' => $p->get_stock_status(),
                'stock_quantity' => $p->get_stock_quantity(),
                'categories' => wp_strip_all_tags(wc_get_product_category_list($p->get_id())),
                'short_description' => wp_strip_all_tags($p->get_short_description()),
                'permalink' => $p->get_permalink(),
                'image_url' => $img_url,
                'date_created' => $p->get_date_created() ? $p->get_date_created()->date('c') : '',
            ];
        }
        return $items;
    }

    public function api_health($request) {
        return rest_ensure_response([
            'ok' => true,
            'store_name' => get_bloginfo('name'),
            'woocommerce_active' => class_exists('WooCommerce'),
            'products_count' => count($this->serialize_products(50)),
            'webhook_url' => rest_url('meta-ai/v1/meta-webhook'),
        ]);
    }

    public function api_get_products($request) {
        return rest_ensure_response(['products' => $this->serialize_products(40)]);
    }

    public function api_get_dashboard($request) {
        $orders_data = [];
        if (function_exists('wc_get_orders')) {
            $orders = wc_get_orders(['limit' => 25, 'orderby' => 'date', 'order' => 'DESC']);
            foreach ($orders as $o) {
                $products_summary = [];
                foreach ($o->get_items() as $item) {
                    $products_summary[] = $item->get_name() . ' x' . $item->get_quantity();
                }
                $orders_data[] = [
                    'id' => $o->get_id(),
                    'status' => $o->get_status(),
                    'customer_name' => trim($o->get_billing_first_name() . ' ' . $o->get_billing_last_name()),
                    'phone' => $o->get_billing_phone(),
                    'address' => $o->get_billing_address_1(),
                    'items' => implode(', ', $products_summary),
                    'total' => $o->get_total(),
                    'currency' => $o->get_currency(),
                    'source' => $o->get_meta('_meta_ai_source') ?: 'website',
                    'created_at' => $o->get_date_created() ? $o->get_date_created()->date('c') : '',
                ];
            }
        }
        return rest_ensure_response([
            'store_name' => get_bloginfo('name'),
            'orders' => $orders_data,
            'leads' => array_slice(array_reverse(get_option(self::LEADS_OPTION, [])), 0, 30),
            'products_count' => count($this->serialize_products(50)),
        ]);
    }

    public function api_confirm_order($request) {
        if (!function_exists('wc_get_order')) {
            return new WP_Error('no_wc', 'WooCommerce not active', ['status' => 400]);
        }
        $order = wc_get_order(intval($request['id']));
        if (!$order) {
            return new WP_Error('not_found', 'Order not found', ['status' => 404]);
        }
        $order->update_status('processing', 'Confirmed via Meta AI Mobile App after human phone verification.');
        return rest_ensure_response(['ok' => true, 'order_id' => $order->get_id(), 'status' => $order->get_status()]);
    }

    public function handle_meta_webhook($request) {
        $opts = self::get_settings();
        if ($request->get_method() === 'GET') {
            $mode = $request->get_param('hub_mode') ?: ($_GET['hub.mode'] ?? '');
            $token = $request->get_param('hub_verify_token') ?: ($_GET['hub.verify_token'] ?? '');
            $challenge = $request->get_param('hub_challenge') ?: ($_GET['hub.challenge'] ?? '');
            if ($mode === 'subscribe' && !empty($opts['verify_token']) && hash_equals($opts['verify_token'], (string)$token)) {
                header('Content-Type: text/plain');
                echo $challenge;
                exit;
            }
            return new WP_Error('forbidden', 'Invalid verify token', ['status' => 403]);
        }

        $raw_body = $request->get_body();
        if (!empty($opts['meta_app_secret'])) {
            $sig = (string)$request->get_header('x-hub-signature-256');
            $expected = 'sha256=' . hash_hmac('sha256', $raw_body, $opts['meta_app_secret']);
            if (!hash_equals($expected, $sig)) {
                return new WP_Error('invalid_sig', 'HMAC signature mismatch', ['status' => 403]);
            }
        }

        $payload = json_decode($raw_body, true);
        if (!is_array($payload) || empty($payload['entry'])) {
            return rest_ensure_response(['status' => 'ignored']);
        }

        foreach ($payload['entry'] as $entry) {
            if (!empty($entry['messaging'])) {
                foreach ($entry['messaging'] as $event) {
                    if (!empty($event['message']['text']) && empty($event['message']['is_echo'])) {
                        $sender_id = sanitize_text_field($event['sender']['id']);
                        $msg_text = sanitize_text_field($event['message']['text']);
                        $this->process_customer_dm($sender_id, $msg_text, 'messenger', $opts);
                    }
                }
            }
        }
        return rest_ensure_response(['status' => 'ok']);
    }

    private function call_ai_sales_closer($history, $products, $opts) {
        $catalog_lines = [];
        foreach (array_slice($products, 0, 15) as $p) {
            $catalog_lines[] = "ID:{$p['id']} | {$p['name']} | Price: {$p['price']} {$p['currency']} | Stock: {$p['stock_status']} | {$p['short_description']}";
        }
        $system = "You are a warm, honest, humanized e-commerce sales closer for " . get_bloginfo('name') . ".\n"
            . "Language/Tone: {$opts['store_language']}. Delivery: {$opts['delivery_info']}.\n"
            . "Available Products:\n" . implode("\n", $catalog_lines) . "\n\n"
            . "Goals: Answer product questions clearly, recommend the matching product, politely ask for Name, Phone, and Delivery Address to book the order.\n"
            . "ONLY set order_ready=true once you have customer_name, phone (valid digits), address, and product_id.\n"
            . "Return STRICT JSON ONLY: {\"reply\": str, \"order_ready\": bool, \"customer_name\": str, \"phone\": str, \"address\": str, \"product_id\": int, \"quantity\": int}";

        $prompt = $system . "\n\nConversation:\n" . wp_json_encode($history);
        $key = $opts['ai_api_key'];
        if (empty($key)) {
            return ['reply' => 'ধন্যবাদ আপনার মেসেজের জন্য! অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং ডেলিভারি ঠিকানা দিন, আমাদের প্রতিনিধি দ্রুত যোগাযোগ করবেন।', 'order_ready' => false];
        }

        if (strpos($key, 'sk-or-') === 0) {
            $resp = wp_remote_post('https://openrouter.ai/api/v1/chat/completions', [
                'timeout' => 25,
                'headers' => ['Authorization' => 'Bearer ' . $key, 'Content-Type' => 'application/json'],
                'body' => wp_json_encode([
                    'model' => 'google/gemini-2.5-flash-lite',
                    'messages' => [['role' => 'user', 'content' => $prompt]],
                    'response_format' => ['type' => 'json_object'],
                ]),
            ]);
            if (!is_wp_error($resp)) {
                $body = json_decode(wp_remote_retrieve_body($resp), true);
                $raw = $body['choices'][0]['message']['content'] ?? '';
                $decoded = json_decode(trim($raw), true);
                if (is_array($decoded) && !empty($decoded['reply'])) {
                    return $decoded;
                }
            }
        } else {
            $resp = wp_remote_post('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' . rawurlencode($key), [
                'timeout' => 25,
                'headers' => ['Content-Type' => 'application/json'],
                'body' => wp_json_encode([
                    'contents' => [['parts' => [['text' => $prompt]]]],
                    'generationConfig' => ['responseMimeType' => 'application/json'],
                ]),
            ]);
            if (!is_wp_error($resp)) {
                $body = json_decode(wp_remote_retrieve_body($resp), true);
                $raw = $body['candidates'][0]['content']['parts'][0]['text'] ?? '';
                $decoded = json_decode(trim($raw), true);
                if (is_array($decoded) && !empty($decoded['reply'])) {
                    return $decoded;
                }
            }
        }

        return ['reply' => 'হ্যালো! আপনার পছন্দের প্রোডাক্টটির নাম ও আপনার ফোন নম্বর/ঠিকানা দিলে আমি এখনই অর্ডার বুক করে দিচ্ছি।', 'order_ready' => false];
    }

    private function process_customer_dm($sender_id, $msg_text, $channel, $opts) {
        $hist_key = 'meta_ai_dm_' . md5($sender_id);
        $history = get_transient($hist_key) ?: [];
        $history[] = ['role' => 'customer', 'text' => $msg_text];
        $history = array_slice($history, -8);

        $products = $this->serialize_products(15);
        $ai = $this->call_ai_sales_closer($history, $products, $opts);
        $reply = (string)($ai['reply'] ?? 'ধন্যবাদ আপনার মেসেজের জন্য!');

        if (!empty($ai['order_ready']) && !empty($ai['phone']) && !empty($ai['product_id']) && function_exists('wc_create_order')) {
            $product = wc_get_product(intval($ai['product_id']));
            if ($product) {
                $order = wc_create_order();
                $qty = max(1, intval($ai['quantity'] ?? 1));
                $order->add_product($product, $qty);
                $name = sanitize_text_field($ai['customer_name'] ?? 'Customer');
                $phone = sanitize_text_field($ai['phone']);
                $addr = sanitize_text_field($ai['address'] ?? '');
                $order->set_billing_first_name($name);
                $order->set_billing_phone($phone);
                $order->set_billing_address_1($addr);
                $order->update_meta_data('_meta_ai_source', $channel . '_ai_closer');
                $order->update_meta_data('_meta_ai_sender_id', $sender_id);
                $order->calculate_totals();
                $order->update_status('on-hold', 'Order booked by Meta AI SalesCloserAgent — awaiting human phone verification.');
                $reply .= " (অর্ডার নম্বর #" . $order->get_id() . " কনফার্মেশনের জন্য সেভ করা হয়েছে!)";
            }
        }

        $history[] = ['role' => 'agent', 'text' => $reply];
        set_transient($hist_key, array_slice($history, -8), DAY_IN_SECONDS);

        $leads = get_option(self::LEADS_OPTION, []);
        $leads[] = [
            'sender_id' => $sender_id,
            'channel' => $channel,
            'last_message' => $msg_text,
            'agent_reply' => $reply,
            'order_booked' => !empty($ai['order_ready']),
            'timestamp' => gmdate('c'),
        ];
        update_option(self::LEADS_OPTION, array_slice($leads, -60));

        if (!empty($opts['meta_page_token'])) {
            wp_remote_post('https://graph.facebook.com/v21.0/me/messages?access_token=' . rawurlencode($opts['meta_page_token']), [
                'timeout' => 15,
                'headers' => ['Content-Type' => 'application/json'],
                'body' => wp_json_encode([
                    'recipient' => ['id' => $sender_id],
                    'message' => ['text' => $reply],
                ]),
            ]);
        }
    }
}

new Meta_AI_Marketing_Connector();
