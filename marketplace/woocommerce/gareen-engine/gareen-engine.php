<?php
/**
 * Plugin Name: Gareen Engine for WooCommerce
 * Plugin URI:  https://github.com/waseemakramdev/gareen-engine
 * Description: Sends WooCommerce order notifications through Gareen Engine — a self-hosted WhatsApp gateway.
 * Version:     1.0.0
 * Author:      Waseem Akram
 * Author URI:  https://github.com/waseemakramdev
 * License:     GPL-2.0+
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: gareen-engine-for-woocommerce
 * Requires at least: 5.0
 * Requires PHP: 7.4
 * WC requires at least: 6.0
 * WC tested up to: 9.0
 * Requires Plugins: woocommerce
 */

if ( ! defined( 'ABSPATH' ) ) exit; // Exit if accessed directly

add_action( 'before_woocommerce_init', function () {
    if ( class_exists( '\\Automattic\\WooCommerce\\Utilities\\FeaturesUtil' ) ) {
        \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
    }
} );

// ── Settings ──────────────────────────────────────────────────────────────────
add_action( 'admin_init', function () {
    foreach ( [ 'gareen_base_url', 'gareen_api_key', 'gareen_instance_id' ] as $key ) {
        register_setting( 'gareen_engine', $key, [ 'sanitize_callback' => 'sanitize_text_field' ] );
    }
} );

add_action( 'admin_menu', function () {
    add_options_page(
        __( 'Gareen Engine Settings', 'gareen-engine-for-woocommerce' ),
        __( 'Gareen Engine', 'gareen-engine-for-woocommerce' ),
        'manage_options',
        'gareen-engine-for-woocommerce',
        'gareen_engine_settings_page'
    );
} );

function gareen_engine_settings_page() {
    ?>
    <div class="wrap">
        <h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
        <form method="post" action="options.php">
            <?php settings_fields( 'gareen_engine' ); ?>
            <table class="form-table" role="presentation">
                <tr>
                    <th scope="row"><label for="gareen_base_url"><?php esc_html_e( 'Gareen Base URL', 'gareen-engine-for-woocommerce' ); ?></label></th>
                    <td><input class="regular-text" type="url" id="gareen_base_url" name="gareen_base_url" value="<?php echo esc_attr( get_option( 'gareen_base_url', 'http://localhost:3001' ) ); ?>"></td>
                </tr>
                <tr>
                    <th scope="row"><label for="gareen_api_key"><?php esc_html_e( 'API Key', 'gareen-engine-for-woocommerce' ); ?></label></th>
                    <td><input class="regular-text" type="password" id="gareen_api_key" name="gareen_api_key" value="<?php echo esc_attr( get_option( 'gareen_api_key' ) ); ?>"></td>
                </tr>
                <tr>
                    <th scope="row"><label for="gareen_instance_id"><?php esc_html_e( 'Instance ID', 'gareen-engine-for-woocommerce' ); ?></label></th>
                    <td><input class="regular-text" id="gareen_instance_id" name="gareen_instance_id" value="<?php echo esc_attr( get_option( 'gareen_instance_id' ) ); ?>"></td>
                </tr>
            </table>
            <?php submit_button(); ?>
        </form>
    </div>
    <?php
}

// ── Order Notification ─────────────────────────────────────────────────────────
function gareen_send_order_notification( $order_id, $old_status = '', $new_status = '' ) {
    if ( ! function_exists( 'wc_get_order' ) ) return;

    $order = wc_get_order( $order_id );
    if ( ! $order ) return;

    $phone = preg_replace( '/\D+/', '', $order->get_billing_phone() );
    if ( ! $phone ) return;

    $base     = rtrim( (string) get_option( 'gareen_base_url' ), '/' );
    $key      = (string) get_option( 'gareen_api_key' );
    $instance = (string) get_option( 'gareen_instance_id' );

    if ( ! $base || ! $key || ! $instance ) return;

    $message = sprintf(
        /* translators: 1: customer name, 2: order number, 3: order status, 4: order total */
        __( 'Hi %1$s, your order #%2$s is now %3$s. Total: %4$s', 'gareen-engine-for-woocommerce' ),
        $order->get_billing_first_name(),
        $order->get_order_number(),
        $new_status ?: $order->get_status(),
        wp_strip_all_tags( $order->get_formatted_order_total() )
    );

    wp_remote_post(
        $base . '/api/v1/instances/' . rawurlencode( $instance ) . '/messages/text',
        [
            'timeout' => 20,
            'headers' => [
                'x-api-key'    => $key,
                'content-type' => 'application/json',
            ],
            'body' => wp_json_encode( [ 'to' => $phone, 'content' => $message ] ),
        ]
    );
}
add_action( 'woocommerce_order_status_changed', 'gareen_send_order_notification', 10, 3 );
