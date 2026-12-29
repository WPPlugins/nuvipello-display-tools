<?php
/**
 * Plugin Name: Nuvipello Display Tools
 * Description: Visitor-controlled reading and display tools for low vision, reading difficulties, motion sensitivity and hearing, with read aloud. Works with any theme.
 * Version: 0.9.52
 * Requires at least: 6.3
 * Requires PHP: 7.4
 * Author: Nuvipello
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: nuvipello-display-tools
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// An active pre-directory build owns the same global functions. Leave its state alone.
if ( function_exists( 'nuvipello_dt_restore_pro_uninstall_hook' ) || ( defined( 'LBAB_FILE' ) && 'display-tools/display-tools.php' === plugin_basename( LBAB_FILE ) ) ) {
    $nuvipello_dt_duplicate_notice = static function () {
        if ( current_user_can( 'activate_plugins' ) ) {
            echo '<div class="notice notice-warning"><p>';
            esc_html_e( 'Nuvipello Display Tools is paused. Deactivate the older Display Tools copy before using this version.', 'nuvipello-display-tools' );
            echo '</p></div>';
        }
    };
    add_action( 'admin_notices', $nuvipello_dt_duplicate_notice );
    add_action( 'network_admin_notices', $nuvipello_dt_duplicate_notice );
    unset( $nuvipello_dt_duplicate_notice );
    return;
}

/*
 * Parallel-activation uninstall compatibility. The SDK can remove both stored uninstall callbacks on a code-type
 * change. Restore only the explicit callback advertised by a compatible, installed Pro package, after SDK hooks.
 * This never loads Pro, deletes data, or changes update information. Older Pro packages are left alone.
 */
if ( ! function_exists( 'nuvipello_dt_restore_pro_uninstall_hook' ) ) {
    function nuvipello_dt_restore_pro_uninstall_hook() {
        $file = WP_PLUGIN_DIR . '/display-tools-pro/display-tools-pro.php';
        if ( ! is_readable( $file ) ) {
            return;
        }
        $hooks = (array) get_option( 'uninstall_plugins', array() );
        $basename = plugin_basename( $file );
        if ( ( $hooks[ $basename ] ?? null ) === 'dtp_wp_uninstall' ) {
            return;
        }
        $header = get_file_data( $file, array( 'uninstall_hook' => 'DTP Uninstall Hook' ) );
        if ( '1' === $header['uninstall_hook'] ) {
            register_uninstall_hook( $file, 'dtp_wp_uninstall' );
        }
    }
}
add_action( 'init', 'nuvipello_dt_restore_pro_uninstall_hook', PHP_INT_MAX );
add_action( 'admin_init', 'nuvipello_dt_restore_pro_uninstall_hook', PHP_INT_MAX );
add_action( 'activate_' . plugin_basename( __FILE__ ), 'nuvipello_dt_restore_pro_uninstall_hook', PHP_INT_MAX );
add_action( 'deactivate_' . plugin_basename( __FILE__ ), 'nuvipello_dt_restore_pro_uninstall_hook', PHP_INT_MAX );

/*
 * Compatibility with LittleBloom Access Bubble, the retired predecessor of Display Tools. Both use the same lbab_ function
 * names, LBAB_ constants and the lbab_options setting. When an Access Bubble copy is active, Display Tools pauses itself
 * (its lbab_ code in includes/core.php is not loaded) and shows an administrator notice. It never deactivates or deletes
 * the other plugin and never changes lbab_options.
 */
if ( ! function_exists( 'nuvipello_dt_legacy_conflict' ) ) {
    /**
     * Name of an active Access Bubble copy, or '' when there is none.
     *
     * @return string
     */
    function nuvipello_dt_legacy_conflict() {
        static $found = null;
        if ( null !== $found ) {
            return $found;
        }
        $found = '';
        // Already loaded: it was included first (for example while Display Tools is being activated).
        if ( defined( 'LBAB_VERSION' ) || function_exists( 'lbab_options' ) || function_exists( 'lbab_icon' ) ) {
            $found = 'LittleBloom Access Bubble' . ( defined( 'LBAB_VERSION' ) ? ' ' . LBAB_VERSION : '' );
            return $found;
        }
        // Also check active plugins that WordPress has not loaded yet.
        $active = (array) get_option( 'active_plugins', array() );
        if ( is_multisite() ) {
            $active = array_merge( $active, array_keys( (array) get_site_option( 'active_sitewide_plugins', array() ) ) );
        }
        foreach ( $active as $basename ) {
            $name = nuvipello_dt_legacy_plugin_name( $basename );
            if ( '' !== $name ) {
                $found = $name;
                break;
            }
        }
        return $found;
    }

    /**
     * Name of the plugin when the given plugin file is a LittleBloom Access Bubble copy, else ''.
     * Matches the plugin header name or text domain, or the plugin folder name.
     *
     * @param string $basename Plugin basename, for example folder/file.php.
     * @return string
     */
    function nuvipello_dt_legacy_plugin_name( $basename ) {
        if ( ! is_string( $basename ) || '' === $basename || 0 === strpos( $basename, 'nuvipello-display-tools/' ) || 0 === strpos( $basename, 'display-tools/' ) || 0 === strpos( $basename, 'display-tools-pro/' ) ) {
            return '';
        }
        $file = WP_PLUGIN_DIR . '/' . $basename;
        if ( ! is_readable( $file ) ) {
            return '';
        }
        $data = get_file_data( $file, array( 'name' => 'Plugin Name', 'version' => 'Version', 'domain' => 'Text Domain' ) );
        $is_legacy = (bool) preg_match( '/access\s*bubble/i', $data['name'] )
            || (bool) preg_match( '/access-bubble|^lbab$/i', $data['domain'] )
            || (bool) preg_match( '/access-bubble|littlebloom-access|^lbab[\/-]/i', $basename );
        if ( $is_legacy ) {
            $name = '' !== $data['name'] ? $data['name'] : 'LittleBloom Access Bubble';
            return trim( $name . ( '' !== $data['version'] ? ' ' . $data['version'] : '' ) );
        }
        return '';
    }
}
if ( '' !== nuvipello_dt_legacy_conflict() ) {
    if ( ! defined( 'NUVIPELLO_DT_PAUSED' ) ) {
        define( 'NUVIPELLO_DT_PAUSED', nuvipello_dt_legacy_conflict() );
    }
    add_action( 'admin_notices', 'nuvipello_dt_legacy_notice' );
    add_action( 'network_admin_notices', 'nuvipello_dt_legacy_notice' );
    if ( ! function_exists( 'nuvipello_dt_legacy_notice' ) ) {
        function nuvipello_dt_legacy_notice() {
            if ( ! current_user_can( 'activate_plugins' ) ) {
                return;
            }
            $message = sprintf(
                /* translators: %s: name and version of the older plugin, for example LittleBloom Access Bubble 0.4.6. */
                __( 'Display Tools is paused because %s is active. It is an older version of Display Tools and uses the same internal names, so both cannot run together. Deactivate it on the Plugins screen to use Display Tools. Your saved settings are kept.', 'nuvipello-display-tools' ),
                NUVIPELLO_DT_PAUSED
            );
            echo '<div class="notice notice-error"><p>' . esc_html( $message ) . '</p></div>';
        }
    }
    return;
}

/*
 * Freemius identity (both packages, defined once). The Freemius SDK keeps one identity per product and caches that
 * identity's main file. Free and Pro share product 48874, so the identity is Pro while Pro is active and Free otherwise.
 * "fs_{id}_caller_main_file_and_type" is the SDK's own WordPress filter, applied whenever the SDK (re)detects the
 * main file; it is registered here, before nuvipello_dt_fs() is created. It does not touch WordPress update data.
 */
if ( ! function_exists( 'nuvipello_dt_fs_caller_main_file' ) ) {
    function nuvipello_dt_fs_caller_main_file( $caller ) {
        if ( ! is_object( $caller ) ) {
            return $caller;
        }
        $active = (array) get_option( 'active_plugins', array() );
        if ( is_multisite() ) {
            $active = array_merge( $active, array_keys( (array) get_site_option( 'active_sitewide_plugins', array() ) ) );
        }
        $free = plugin_basename( __FILE__ );
        if ( in_array( 'display-tools-pro/display-tools-pro.php', $active, true ) && file_exists( WP_PLUGIN_DIR . '/display-tools-pro/display-tools-pro.php' ) ) {
            $caller->module_type = 'plugin';
            $caller->path        = 'display-tools-pro/display-tools-pro.php';
        } elseif ( in_array( $free, $active, true ) ) {
            $caller->module_type = 'plugin';
            $caller->path        = $free;
        }
        return $caller;
    }
    add_filter( 'fs_48874_caller_main_file_and_type', 'nuvipello_dt_fs_caller_main_file' );
}

/*
 * Freemius (SDK 2.13.5, product 48874). Free and Pro are separate plugins that stay active together
 * ("parallel activation"). Both bundle the same SDK and declare the same product; whichever plugin loads first
 * creates nuvipello_dt_fs() and the other one only registers its own basename. Free never needs an opt-in, payment
 * or connection to work; the Freemius screens live under Settings > Display Tools in the admin area only.
 * The WordPress.org Free package intentionally has no wp_org_gatekeeper entry (it contains no premium code).
 * Display Tools 0.9.48-rc4 to rc7 and Display Tools Pro 0.14.9 to 0.14.12 named this helper dt_fs(); a plugin of that
 * generation may have created the SDK instance already, so dt_fs() is reused when it exists.
 */
if ( function_exists( 'nuvipello_dt_fs' ) || function_exists( 'dt_fs' ) ) {
    if ( ! function_exists( 'nuvipello_dt_fs' ) ) {
        function nuvipello_dt_fs() {
            return dt_fs();
        }
    }
    // Pro loaded first: tell the shared SDK where Free lives.
    nuvipello_dt_fs()->set_basename( false, __FILE__ );
} else {
    function nuvipello_dt_fs() {
        global $nuvipello_dt_fs;

        if ( ! isset( $nuvipello_dt_fs ) ) {
            require_once dirname( __FILE__ ) . '/vendor/freemius/start.php';

            $nuvipello_dt_fs = fs_dynamic_init( array(
                'id'                  => '48874',
                'slug'                => 'nuvipello-display-tools',
                'premium_slug'        => 'display-tools-pro',
                'type'                => 'plugin',
                'public_key'          => 'pk_56874c4cd0194101aa909a606ebe8',
                'is_premium'          => false,
                'premium_suffix'      => 'Pro',
                'has_premium_version' => true,
                'has_addons'          => false,
                'has_paid_plans'      => true,
                'is_org_compliant'    => true,
                'trial'               => array(
                    'days'               => 14,
                    'is_require_payment' => false,
                ),
                'parallel_activation' => array(
                    'enabled'                  => true,
                    'premium_version_basename' => 'display-tools-pro/display-tools-pro.php',
                ),
                'menu'                => array(
                    'slug'    => 'display-tools',
                    'account' => true,
                    'contact' => true,
                    'support' => false,
                    'parent'  => array(
                        'slug' => 'options-general.php',
                    ),
                ),
            ) );
        }

        return $nuvipello_dt_fs;
    }

    nuvipello_dt_fs();
    // Register Free's basename explicitly too, so it never depends on the SDK's cached main file.
    nuvipello_dt_fs()->set_basename( false, __FILE__ );
    do_action( 'nuvipello_dt_fs_loaded' );
}
if ( ! function_exists( 'nuvipello_dt_fs_shared_setup' ) ) {
    /** Shared by Free and Pro (whichever loads first defines it): keep both plugins active and report Pro's version for premium updates. */
    function nuvipello_dt_fs_shared_setup() {
        static $done = false;
        if ( $done || ! function_exists( 'nuvipello_dt_fs' ) ) {
            return;
        }
        $done = true;
        // Never deactivate the other plugin: Free is the core, Pro is an extension of it.
        nuvipello_dt_fs()->add_filter( 'deactivate_on_activation', '__return_false' );
        // Premium update checks compare against the installed Pro version, whichever plugin created the SDK instance.
        nuvipello_dt_fs()->add_filter( 'plugin_version', 'nuvipello_dt_fs_premium_version' );
        // Nuvipello Display Tools icon on the Freemius opt-in, licence, pricing and trial screens (admin only).
        nuvipello_dt_fs()->add_filter( 'plugin_icon', 'nuvipello_dt_fs_plugin_icon' );
    }
    /** Absolute local path to the 300 x 300 product icon shipped in both packages; the SDK default is kept if it is missing. */
    function nuvipello_dt_fs_plugin_icon( $icon ) {
        $file = dirname( __FILE__ ) . '/assets/images/display-tools-icon.png';
        return is_readable( $file ) ? $file : $icon;
    }
    /**
     * Version the SDK compares with Freemius releases: Display Tools Pro's version whenever Pro is installed, active or
     * not. Before 0.9.48-rc8 / 0.14.13 an inactive Pro was compared using the free plugin's version (0.9.48), so the
     * installed Pro release looked newer than itself: "update 0.14.12 to 0.14.12", a purchase prompt on that row and
     * "Requires: Display Tools Pro" under Pro. Without Pro the free plugin's own version is kept.
     */
    function nuvipello_dt_fs_premium_version( $version ) {
        static $installed = null;
        if ( defined( 'DTP_VERSION' ) ) {
            return DTP_VERSION;
        }
        if ( null === $installed ) {
            $installed = '';
            $file      = defined( 'WP_PLUGIN_DIR' ) ? WP_PLUGIN_DIR . '/display-tools-pro/display-tools-pro.php' : '';
            if ( '' !== $file && function_exists( 'get_file_data' ) && is_readable( $file ) ) {
                $data      = get_file_data( $file, array( 'Version' => 'Version' ) );
                $installed = ! empty( $data['Version'] ) ? (string) $data['Version'] : '';
            }
        }
        return '' !== $installed ? $installed : $version;
    }
}
nuvipello_dt_fs_shared_setup();

define( 'LBAB_FILE', __FILE__ );
require_once __DIR__ . '/includes/core.php';
