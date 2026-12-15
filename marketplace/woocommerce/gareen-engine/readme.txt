=== Gareen Engine for WooCommerce ===
Contributors: waseemakramdev
Tags: woocommerce, whatsapp, notifications, messaging, orders
Requires at least: 5.0
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPL-2.0+
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: gareen-engine-for-woocommerce

Sends WooCommerce order notifications to customers via WhatsApp using the Gareen Engine self-hosted gateway.

== Description ==

**Gareen Engine for WooCommerce** automatically sends WhatsApp messages to your customers when their order status changes — no third-party SaaS dependency required.

= How it works =

1. Install and activate the plugin
2. Enter your Gareen Engine Base URL, API Key, and Instance ID in **Settings → Gareen Engine**
3. When a WooCommerce order status changes, the plugin sends a WhatsApp notification to the customer's billing phone number

= Features =

* Automatic WhatsApp notifications on order status change
* Self-hosted — your data stays on your server
* Simple settings page inside WordPress admin
* Compatible with any Gareen Engine / Green-API compatible gateway

= Requirements =

* WordPress 5.0+
* WooCommerce 6.0+
* A running [Gareen Engine](https://github.com/waseemakramdev/gareen-engine) instance

== Installation ==

1. Upload the `gareen-engine` folder to `/wp-content/plugins/`
2. Activate the plugin through the **Plugins** menu in WordPress
3. Go to **Settings → Gareen Engine** and fill in your API credentials

== Frequently Asked Questions ==

= Where do I get the API Key and Instance ID? =

From your Gareen Engine dashboard at your self-hosted server URL.

= Does this work without WooCommerce? =

No, this plugin requires WooCommerce to be active.

= Is this free? =

Yes, the plugin is free. You need your own Gareen Engine server running.

== Screenshots ==

1. Settings page inside WordPress admin

== Changelog ==

= 1.0.0 =
* Initial release

== Upgrade Notice ==

= 1.0.0 =
Initial release.
