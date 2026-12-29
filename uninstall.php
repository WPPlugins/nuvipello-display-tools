<?php
/**
 * Display Tools uninstall.
 *
 * Removes the Display Tools setting (lbab_options) on the current site. The setting is kept when a LittleBloom Access
 * Bubble copy (the older version of Display Tools, which uses the same setting) is still installed. Display Tools Pro
 * data, Freemius account data shared with other products and visitors' browser-stored notes and preferences are
 * never touched.
 */
if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
    exit;
}
if ( ! function_exists( 'get_plugins' ) ) {
    require_once ABSPATH . 'wp-admin/includes/plugin.php';
}
$lbab_keep_settings = false;
foreach ( get_plugins() as $lbab_plugin_file => $lbab_plugin_data ) {
    if ( $lbab_plugin_file === WP_UNINSTALL_PLUGIN || 0 === strpos( $lbab_plugin_file, 'display-tools-pro/' ) ) {
        continue;
    }
    // Retain shared preferences while another Free build is installed.
    if ( in_array( $lbab_plugin_file, array( 'display-tools/display-tools.php', 'nuvipello-display-tools/display-tools.php' ), true ) ) {
        $lbab_keep_settings = true;
        break;
    }
    if ( preg_match( '/access\s*bubble/i', (string) $lbab_plugin_data['Name'] )
        || preg_match( '/access-bubble|^lbab$/i', (string) $lbab_plugin_data['TextDomain'] )
        || preg_match( '/access-bubble|littlebloom-access|^lbab[\/-]/i', (string) $lbab_plugin_file ) ) {
        $lbab_keep_settings = true;
        break;
    }
}
if ( ! $lbab_keep_settings ) {
    delete_option( 'lbab_options' );
}
// Technical marker written only by the 0.9.48-rc6 test build.
delete_site_option( 'dt_fs_update_routing' );
