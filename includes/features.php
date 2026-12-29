<?php
/**
 * Feature entitlements: one place that says which features are Free, which are Pro,
 * and which exist in this build at all.
 *
 * This free plugin has no licence system and contains no Pro code. Pro features live in the separate
 * Display Tools Pro add-on, which reports its plan and features through two filters
 * (lbab_plan and lbab_pro_feature_enabled). Nothing here contacts a server or accepts a licence key.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

/**
 * Every feature the product describes.
 *   tier      'free' or 'pro'
 *   available true when the feature is built into this version. A feature that is not
 *             built yet is never reported as enabled, whatever the plan.
 */
function lbab_feature_registry() {
    $registry = array(
        'audience_manager' => array( 'tier' => 'pro', 'available' => false ),
        'english_dictionary' => array( 'tier' => 'free', 'available' => true ),
        'smart_profiles'      => array( 'tier' => 'free', 'available' => true ),
        'visitor_tools'       => array( 'tier' => 'free', 'available' => true ),
        'read_aloud'          => array( 'tier' => 'free', 'available' => true ),
        'image_reader'        => array( 'tier' => 'free', 'available' => true ),
        'study_mode'          => array( 'tier' => 'free', 'available' => true ),
        'notes_copy'          => array( 'tier' => 'free', 'available' => true ),
        'notes_txt'           => array( 'tier' => 'free', 'available' => true ),
        'privacy_settings'    => array( 'tier' => 'free', 'available' => true ),
        'notes_docx'          => array( 'tier' => 'pro', 'available' => false ),
        'notes_xlsx'          => array( 'tier' => 'pro', 'available' => false ),
        'custom_profiles'     => array( 'tier' => 'pro', 'available' => false ),
        'profile_ordering'    => array( 'tier' => 'pro', 'available' => false ),
        'sector_templates'    => array( 'tier' => 'pro', 'available' => false ),
        'page_profiles'       => array( 'tier' => 'pro', 'available' => false ),
        'advanced_branding'   => array( 'tier' => 'pro', 'available' => false ),
        'settings_transfer'   => array( 'tier' => 'pro', 'available' => false ),
        'reading_studio'      => array( 'tier' => 'pro', 'available' => false ),
        'study_studio'        => array( 'tier' => 'pro', 'available' => false ),
        'content_builder' => array( 'tier' => 'pro', 'available' => false ),
        'visual_dictionary' => array( 'tier' => 'pro', 'available' => false ),
        'kids_learning' => array( 'tier' => 'pro', 'available' => false ),
        'language_centre' => array( 'tier' => 'pro', 'available' => false ),
        'accessibility_centre' => array( 'tier' => 'pro', 'available' => false ),
    );
    // The Pro add-on marks the Pro features it really contains as available; it cannot add Free features.
    $filtered = apply_filters( 'lbab_feature_registry', $registry );
    if ( is_array( $filtered ) ) {
        foreach ( $registry as $key => $entry ) {
            if ( 'pro' === $entry['tier'] && isset( $filtered[ $key ]['available'] ) ) {
                $registry[ $key ]['available'] = true === $filtered[ $key ]['available'];
            }
        }
    }
    return $registry;
}

/** Display names for the registry (kept in a function so they can be translated). */
function lbab_feature_labels() {
    return array(
        'audience_manager' => __( 'Audience & sector experience management', 'nuvipello-display-tools' ),
        'english_dictionary' => __( 'English starter dictionary', 'nuvipello-display-tools' ),
        'smart_profiles'    => __( 'Ten Smart Profiles', 'nuvipello-display-tools' ),
        'visitor_tools'     => __( 'Visitor display and reading tools', 'nuvipello-display-tools' ),
        'read_aloud'        => __( 'Read aloud', 'nuvipello-display-tools' ),
        'image_reader'      => __( 'Image reader', 'nuvipello-display-tools' ),
        'study_mode'        => __( 'Study Mode', 'nuvipello-display-tools' ),
        'notes_copy'        => __( 'My notes: copy', 'nuvipello-display-tools' ),
        'notes_txt'         => __( 'My notes: Notepad (.txt) export', 'nuvipello-display-tools' ),
        'privacy_settings'  => __( 'Privacy settings (local voices only)', 'nuvipello-display-tools' ),
        'notes_docx'        => __( 'My notes: Word (.docx) export', 'nuvipello-display-tools' ),
        'notes_xlsx'        => __( 'My notes: Excel (.xlsx) export', 'nuvipello-display-tools' ),
        'custom_profiles'   => __( 'Custom profile builder', 'nuvipello-display-tools' ),
        'profile_ordering'  => __( 'Profile ordering', 'nuvipello-display-tools' ),
        'sector_templates'  => __( 'Sector templates', 'nuvipello-display-tools' ),
        'page_profiles'     => __( 'Default profiles for chosen pages', 'nuvipello-display-tools' ),
        'advanced_branding' => __( 'Advanced branding', 'nuvipello-display-tools' ),
        'settings_transfer' => __( 'Settings import and export', 'nuvipello-display-tools' ),
        'reading_studio'    => __( 'Reading Studio (full-screen reading view)', 'nuvipello-display-tools' ),
        'study_studio'      => __( 'Study & Research Studio (saved highlights, folders and tags)', 'nuvipello-display-tools' ),
        'content_builder' => __( 'Accessible Content Builder', 'nuvipello-display-tools' ),
        'visual_dictionary' => __( 'Visual Dictionary Manager', 'nuvipello-display-tools' ),
        'kids_learning' => __( 'Visual Learning Centre', 'nuvipello-display-tools' ),
        'language_centre' => __( 'Language & Communication Centre', 'nuvipello-display-tools' ),
        'accessibility_centre' => __( 'Accessibility Centre', 'nuvipello-display-tools' ),
    );
}

/**
 * The current plan: 'free' or 'pro'.
 *
 * This free plugin never decides that a site is on the Pro plan. Only the separate Display Tools Pro
 * add-on can say so, through the "lbab_plan" filter, once its own licence check passes. Without that
 * add-on the plan is "free".
 */
function lbab_plan() {
    return 'pro' === apply_filters( 'lbab_plan', 'free' ) ? 'pro' : 'free';
}

/** True when Display Tools Pro is installed and active on this site (licensed or not). */
function lbab_pro_installed() {
    return defined( 'DTP_VERSION' );
}

function lbab_feature_tier( $feature ) {
    $registry = lbab_feature_registry();
    return isset( $registry[ $feature ] ) ? $registry[ $feature ]['tier'] : '';
}

/** True when the feature is part of the product (in this plugin, or in the Pro add-on). */
function lbab_feature_available( $feature ) {
    $registry = lbab_feature_registry();
    return isset( $registry[ $feature ] ) && ! empty( $registry[ $feature ]['available'] );
}

/**
 * True when the feature can be used on this site.
 * Free features: always. Pro features: only when the Pro add-on reports, through the
 * "lbab_pro_feature_enabled" filter, that it contains the feature and the licence is valid.
 * The Pro code itself is not in this plugin, so there is nothing here to unlock.
 */
function lbab_feature_enabled( $feature ) {
    if ( ! lbab_feature_available( $feature ) ) {
        return false;
    }
    if ( 'free' === lbab_feature_tier( $feature ) ) {
        return true;
    }
    // The extension alone determines whether its separately supplied functionality is available.
    return true === apply_filters( 'lbab_pro_feature_enabled', false, $feature );
}
