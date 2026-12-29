<?php
/**
 * WordPress administration: Settings > Display Tools.
 * One form, six sections (tabs). Options live in the existing "lbab_options" option.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

function lbab_sanitize_options( $input ) {
    $input   = is_array( $input ) ? $input : array();
    $default = lbab_defaults();
    $side    = isset( $input['side'] ) && is_string( $input['side'] ) ? sanitize_key( $input['side'] ) : $default['side'];
    $accent  = isset( $input['accent'] ) && is_string( $input['accent'] ) ? sanitize_hex_color( $input['accent'] ) : false;
    $compat  = isset( $input['compat'] ) && is_string( $input['compat'] ) ? sanitize_key( $input['compat'] ) : $default['compat'];
    $voices  = isset( $input['voices'] ) && is_string( $input['voices'] ) ? sanitize_key( $input['voices'] ) : $default['voices'];
    $stmt    = isset( $input['statement_url'] ) && is_string( $input['statement_url'] ) ? esc_url_raw( trim( (string) $input['statement_url'] ) ) : '';
    return array(
        'toolbar_theme'  => lbab_toolbar_theme_name( is_string( $input['toolbar_theme'] ?? null ) ? $input['toolbar_theme'] : $default['toolbar_theme'] ),
        'toolbar_style'  => in_array( $input['toolbar_style'] ?? '', array('matte','soft','glass'), true ) ? $input['toolbar_style'] : $default['toolbar_style'],
        'compat'         => in_array( $compat, array( 'auto', 'on', 'off' ), true ) ? $compat : $default['compat'],
        'statement_url'  => $stmt,
        'voices'         => in_array( $voices, array( 'visitor', 'local' ), true ) ? $voices : $default['voices'],
        'enabled'        => empty( $input['enabled'] ) ? 0 : 1,
        'show_on_mobile' => empty( $input['show_on_mobile'] ) ? 0 : 1,
        'side'           => in_array( $side, array( 'left', 'right' ), true ) ? $side : $default['side'],
        'accent'         => $accent ? $accent : $default['accent'],
    );
}

add_action( 'admin_init', function () {
    register_setting( 'lbab_options_group', 'lbab_options', array(
        'type' => 'array', 'sanitize_callback' => 'lbab_sanitize_options', 'default' => lbab_defaults(),
    ) );
} );

add_action( 'admin_menu', function () {
    add_options_page(
        LBAB_PRODUCT_NAME,
        LBAB_PRODUCT_NAME,
        'manage_options', 'display-tools', 'lbab_settings_page'
    );
} );

add_action( 'admin_enqueue_scripts', function ( $hook ) {
    if ( 'settings_page_display-tools' !== $hook ) {
        return;
    }
    wp_enqueue_style( 'lbab-admin', LBAB_URL . 'assets/css/admin.css', array(), LBAB_VERSION );
    wp_enqueue_script( 'lbab-admin', LBAB_URL . 'assets/js/admin.js', array(), LBAB_VERSION, true );
} );

/** "Free" / "Pro" label for a feature. */
function lbab_tier_label( $feature ) {
    return 'pro' === lbab_feature_tier( $feature ) ? __( 'Pro', 'nuvipello-display-tools' ) : __( 'Free', 'nuvipello-display-tools' );
}

/** What can honestly be said about a feature in this build. */
function lbab_feature_status( $feature ) {
    if ( ! lbab_feature_available( $feature ) ) {
        if ( in_array( $feature, array( 'kids_learning', 'accessibility_centre' ), true ) ) {
            return __( 'Planned, not available yet', 'nuvipello-display-tools' );
        }
        return 'pro' === lbab_feature_tier( $feature ) ? __( 'Separate add-on required', 'nuvipello-display-tools' ) : __( 'Not available', 'nuvipello-display-tools' );
    }
    return lbab_feature_enabled( $feature ) ? __( 'Available', 'nuvipello-display-tools' ) : __( 'Pro plan only', 'nuvipello-display-tools' );
}

/** One plain sentence for each feature, shown on its card. */
function lbab_feature_descriptions() {
    return array(
        'english_dictionary' => __( 'Eight illustrated English starter words, with lookup and speech.', 'nuvipello-display-tools' ),
        'language_centre' => __( 'Install multilingual vocabulary packs and use bilingual learning and practice.', 'nuvipello-display-tools' ),
        'smart_profiles'    => __( 'Ten ready-made profiles that switch on a set of ordinary tools.', 'nuvipello-display-tools' ),
        'visitor_tools'     => __( 'Text size, spacing, contrast, colours, links and motion controls.', 'nuvipello-display-tools' ),
        'read_aloud'        => __( 'Reads the selected text or the page with the visitor\'s own browser voice.', 'nuvipello-display-tools' ),
        'image_reader'      => __( 'Reads existing image descriptions and captions. No AI image recognition is used. Online browser voices may process the spoken text.', 'nuvipello-display-tools' ),
        'study_mode'        => __( 'Reading, highlighting and notes together.', 'nuvipello-display-tools' ),
        'notes_copy'        => __( 'Copy all notes in one step.', 'nuvipello-display-tools' ),
        'notes_txt'         => __( 'Save notes as a Notepad file.', 'nuvipello-display-tools' ),
        'privacy_settings'  => __( 'Limit read aloud to voices on the visitor\'s device.', 'nuvipello-display-tools' ),
        'notes_docx'        => __( 'Save notes as a Word document.', 'nuvipello-display-tools' ),
        'notes_xlsx'        => __( 'Save notes as an Excel sheet.', 'nuvipello-display-tools' ),
        'custom_profiles'   => __( 'Build your own Smart Profiles.', 'nuvipello-display-tools' ),
        'profile_ordering'  => __( 'Choose which profiles come first, and in what order.', 'nuvipello-display-tools' ),
        'audience_manager' => __( 'Configure visitor experiences and their default presentation.', 'nuvipello-display-tools' ),
        'sector_templates'  => __( 'Suggest a few profiles first for your type of site.', 'nuvipello-display-tools' ),
        'page_profiles'     => __( 'Start chosen pages with a profile already on.', 'nuvipello-display-tools' ),
        'advanced_branding' => __( 'Your own panel name, logo and brand colour.', 'nuvipello-display-tools' ),
        'settings_transfer' => __( 'Move settings from one site to another.', 'nuvipello-display-tools' ),
    );
}

/** A status chip: green when usable, amber when it needs the Pro plan, grey when not built yet. */
function lbab_status_chip( $feature ) {
    if ( ! lbab_feature_available( $feature ) ) {
        $class = 'lbab-chip-planned';
    } elseif ( lbab_feature_enabled( $feature ) ) {
        $class = 'lbab-chip-ok';
    } else {
        $class = 'lbab-chip-pro';
    }
    echo '<span class="lbab-chip ' . esc_attr( $class ) . '">' . esc_html( lbab_feature_status( $feature ) ) . '</span>';
}

/** A grid of feature cards. */
function lbab_feature_cards( array $keys ) {
    $labels = lbab_feature_labels();
    $text   = lbab_feature_descriptions();
    echo '<ul class="lbab-feature-grid">';
    foreach ( $keys as $key ) {
        echo '<li class="lbab-feature-card"><strong>' . esc_html( $labels[ $key ] ) . '</strong>';
        if ( isset( $text[ $key ] ) ) {
            echo '<span class="lbab-muted">' . esc_html( $text[ $key ] ) . '</span>';
        }
        lbab_status_chip( $key );
        echo '</li>';
    }
    echo '</ul>';
}

/** A switch row: a checkbox that looks like a toggle, with a title and a help line. */
function lbab_switch_row( $name, $checked, $title, $help = '' ) {
    ?>
    <label class="lbab-switch-row">
        <span class="lbab-sw"><input type="checkbox" name="<?php echo esc_attr( $name ); ?>" value="1" <?php checked( $checked ); ?> /><span class="lbab-sw-track" aria-hidden="true"></span></span>
        <span class="lbab-sw-text"><strong><?php echo esc_html( $title ); ?></strong><?php if ( $help ) : ?><span class="lbab-muted"><?php echo esc_html( $help ); ?></span><?php endif; ?></span>
    </label>
    <?php
}

/** A choice card: a radio button that looks like a card. */
function lbab_choice_card( $name, $value, $checked, $title, $help = '' ) {
    ?>
    <label class="lbab-choice-card">
        <input type="radio" name="<?php echo esc_attr( $name ); ?>" value="<?php echo esc_attr( $value ); ?>" <?php checked( $checked ); ?> />
        <span class="lbab-cc-body"><strong><?php echo esc_html( $title ); ?></strong><?php if ( $help ) : ?><span class="lbab-muted"><?php echo esc_html( $help ); ?></span><?php endif; ?></span>
    </label>
    <?php
}

/** Colours that keep white text readable on buttons (contrast at least 4.5:1). */
function lbab_accent_swatches() {
    return array(
        '#377c70' => __( 'Green', 'nuvipello-display-tools' ),
        '#2f5fb3' => __( 'Blue', 'nuvipello-display-tools' ),
        '#6b46c1' => __( 'Purple', 'nuvipello-display-tools' ),
        '#b45309' => __( 'Amber', 'nuvipello-display-tools' ),
        '#334155' => __( 'Slate', 'nuvipello-display-tools' ),
        '#a1303f' => __( 'Berry', 'nuvipello-display-tools' ),
    );
}

/**
 * One honest sentence about where Pro features stand on this site. It follows the real state:
 * Pro not installed, Pro installed without a licence, or Pro active. Features the installed Pro does not contain yet are named.
 */
function lbab_pro_note( array $features ) {
    $labels  = lbab_feature_labels();
    $missing = array();
    foreach ( $features as $feature ) {
        // Without the add-on, "not available" only means it is not installed. Once it is installed, a missing feature is one it does not contain yet.
        if ( lbab_pro_installed() && ! lbab_feature_available( $feature ) && isset( $labels[ $feature ] ) ) {
            $missing[] = $labels[ $feature ];
        }
    }
    if ( 'pro' === lbab_plan() ) {
        $text = __( 'Manage these in the Pro tabs of this page.', 'nuvipello-display-tools' );
    } elseif ( lbab_pro_installed() ) {
        $text = lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( '%s is installed, but no licence is active on this site, so these Pro features are not applied.', 'nuvipello-display-tools' ), '%s is installed, but no licence is active on this site, so these Pro features are not applied.', LBAB_PRO_PRODUCT_NAME );
    } else {
        $text = lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( 'These come with %s, a separate add-on that is not installed on this site.', 'nuvipello-display-tools' ), 'These come with %s, a separate add-on that is not installed on this site.', LBAB_PRO_PRODUCT_NAME );
    }
    if ( $missing ) {
        /* translators: %s: comma-separated list of feature names */
        $text .= ' ' . sprintf( __( 'Not built yet: %s.', 'nuvipello-display-tools' ), implode( ', ', $missing ) );
    }
    return $text;
}

function lbab_settings_page() {
    if ( ! current_user_can( 'manage_options' ) ) {
        return;
    }
    $options = lbab_options();
    $tabs    = array(
        'general'    => __( 'General', 'nuvipello-display-tools' ),
        'profiles'   => __( 'Smart Profiles', 'nuvipello-display-tools' ),
        'tools'      => __( 'Tools', 'nuvipello-display-tools' ),
        'privacy'    => __( 'Privacy', 'nuvipello-display-tools' ),
        'appearance' => __( 'Appearance', 'nuvipello-display-tools' ),
    );
    // Add-ons (Display Tools Pro) can add their own sections before "License" through this filter.
    $extra = apply_filters( 'lbab_admin_tabs', array() );
    $extra = is_array( $extra ) ? $extra : array();
    foreach ( $extra as $id => $label ) {
        if ( is_string( $id ) && is_string( $label ) && sanitize_key( $id ) === $id && ! isset( $tabs[ $id ] ) && 'license' !== $id ) {
            $tabs[ $id ] = $label;
        }
    }
    $extra_ids = array_diff( array_keys( $tabs ), array( 'general', 'profiles', 'tools', 'privacy', 'appearance' ) );
    $pro_tabs = $extra_ids;
    $tabs['license'] = __( 'License', 'nuvipello-display-tools' );
    $groups = array(
        __( 'Workspace', 'nuvipello-display-tools' ) => array('modules','visitor-test'),
        __( 'Visitor experience', 'nuvipello-display-tools' ) => array('audience','profiles','tools','reader','content','dictionary','languages'),
        __( 'Customisation', 'nuvipello-display-tools' ) => array('sector','custom','pages','brand','appearance'),
        __( 'Settings', 'nuvipello-display-tools' ) => array('general','privacy','transfer','license'),
    );
    $ordered = array(); $group_labels = array();
    foreach ( $groups as $label => $ids ) {
        $first = true;
        foreach ( $ids as $id ) if ( isset( $tabs[$id] ) ) {
            if ( $first ) { $group_labels[$id] = $label; $first = false; }
            $ordered[$id] = $tabs[$id];
        }
    }
    $tabs = $ordered + $tabs;

    // Sections with nothing to save hide the Save button.
    $no_save = apply_filters( 'lbab_admin_tabs_no_save', array() );
    $no_save = array_merge( array( 'profiles', 'tools', 'license' ), is_array( $no_save ) ? array_filter( $no_save, 'is_string' ) : array() );

    $plan = lbab_plan();
    if ( 'pro' === $plan ) {
        $plan_name = __( 'Pro', 'nuvipello-display-tools' );
        $plan_text = lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( '%s is active on this site.', 'nuvipello-display-tools' ), '%s is active on this site.', LBAB_PRO_PRODUCT_NAME );
        $plan_chip = 'lbab-chip-ok';
    } elseif ( lbab_pro_installed() ) {
        $plan_name = __( 'Free', 'nuvipello-display-tools' );
        $plan_text = lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( '%s is installed, but no licence is active on this site.', 'nuvipello-display-tools' ), '%s is installed, but no licence is active on this site.', LBAB_PRO_PRODUCT_NAME );
        $plan_chip = 'lbab-chip-pro';
    } else {
        $plan_name = __( 'Free', 'nuvipello-display-tools' );
        $plan_text = lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( 'Pro features come from a separate add-on, %s, which is not installed. Features marked Pro are not included in this plugin.', 'nuvipello-display-tools' ), 'Pro features come from a separate add-on, %s, which is not installed. Features marked Pro are not included in this plugin.', LBAB_PRO_PRODUCT_NAME );
        $plan_chip = 'lbab-chip-planned';
    }
    ?>
    <div class="wrap lbab-admin" id="lbab-admin">
        <header class="lbab-adm-hero">
            <span class="lbab-adm-mark" aria-hidden="true">Aa</span>
            <div class="lbab-adm-hero-text">
                <h1><?php echo esc_html( LBAB_PRODUCT_NAME ); ?></h1>
                <p><?php echo esc_html( lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( 'A draggable, always-visible %s button. Visitors can change their own reading and visual preferences.', 'nuvipello-display-tools' ), 'A draggable, always-visible %s button. Visitors can change their own reading and visual preferences.', LBAB_PRODUCT_NAME ) ); ?></p>
            </div>
            <div class="lbab-adm-hero-meta">
                <span class="lbab-chip <?php echo esc_attr( 'pro' === $plan ? 'lbab-chip-ok' : 'lbab-chip-planned' ); ?>"><?php echo esc_html( sprintf( /* translators: %s: plan name, Free or Pro */ __( '%s plan', 'nuvipello-display-tools' ), $plan_name ) ); ?></span>
                <span class="lbab-muted"><?php echo esc_html( sprintf( /* translators: %s: version number */ __( 'Version %s', 'nuvipello-display-tools' ), LBAB_VERSION ) ); ?></span>
            </div>
        </header>
        <div class="lbab-adm-layout">
        <div role="tablist" aria-orientation="vertical" class="lbab-adm-tabs lbab-admin-tablist" aria-label="<?php echo esc_attr( lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( '%s settings sections', 'nuvipello-display-tools' ), '%s settings sections', LBAB_PRODUCT_NAME ) ); ?>">
            <?php foreach ( $tabs as $id => $label ) : ?>
                <?php if ( isset($group_labels[$id]) ) : ?><span class="lbab-adm-group" role="presentation"><?php echo esc_html($group_labels[$id]); ?></span><?php endif; ?>
                <button type="button" class="nav-tab lbab-adm-tab" role="tab" id="lbab-admt-<?php echo esc_attr( $id ); ?>" aria-controls="lbab-adm-<?php echo esc_attr( $id ); ?>" aria-selected="false" data-lbab-admin-tab="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $label ); ?><?php if ( in_array( $id, $pro_tabs, true ) ) : ?> <span class="lbab-tab-pro"><?php esc_html_e( 'Pro', 'nuvipello-display-tools' ); ?></span><?php endif; ?></button>
            <?php endforeach; ?>
        </div>
        <form action="options.php" method="post" class="lbab-adm-form">
            <?php settings_fields( 'lbab_options_group' ); ?>
            <div class="lbab-adm-navigation" data-lbab-admin-navigation hidden role="group" aria-label="<?php esc_attr_e( 'Settings navigation', 'nuvipello-display-tools' ); ?>">
                <div class="lbab-adm-nav-buttons">
                    <button type="button" class="button" data-lbab-admin-back disabled><span aria-hidden="true">←</span> <?php esc_html_e( 'Back', 'nuvipello-display-tools' ); ?></button>
                    <button type="button" class="button" data-lbab-admin-forward disabled><span aria-hidden="true">→</span> <?php esc_html_e( 'Forward', 'nuvipello-display-tools' ); ?></button>
                    <button type="button" class="button" data-lbab-admin-home><?php esc_html_e( 'Dashboard', 'nuvipello-display-tools' ); ?></button>
                </div>
                <div class="lbab-adm-nav-meta">
                    <span class="lbab-adm-crumb" aria-live="polite"><?php echo esc_html( LBAB_PRODUCT_NAME ); ?> / <span data-lbab-admin-current></span></span>
                    <span class="lbab-adm-dirty" data-lbab-admin-dirty role="status" hidden><?php esc_html_e( 'Unsaved changes — save before leaving settings.', 'nuvipello-display-tools' ); ?></span>
                </div>
            </div>


            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-general" aria-labelledby="lbab-admt-general" tabindex="0"<?php echo in_array( 'general', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'On the public site', 'nuvipello-display-tools' ); ?></h2>
                    <?php lbab_switch_row( 'lbab_options[enabled]', ! empty( $options['enabled'] ), lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( 'Show the %s button', 'nuvipello-display-tools' ), 'Show the %s button', LBAB_PRODUCT_NAME ), __( 'Turn this off to hide the button for all visitors.', 'nuvipello-display-tools' ) ); ?>
                    <?php lbab_switch_row( 'lbab_options[show_on_mobile]', ! empty( $options['show_on_mobile'] ), __( 'Show it on small screens', 'nuvipello-display-tools' ), __( 'Phones and small tablets.', 'nuvipello-display-tools' ) ); ?>
                </div>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'Default side', 'nuvipello-display-tools' ); ?></h2>
                    <p class="lbab-muted"><?php esc_html_e( 'Visitors can drag the button with a mouse or touch; its position stays fixed as the page scrolls.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-choice-row" role="radiogroup" aria-label="<?php esc_attr_e( 'Default side', 'nuvipello-display-tools' ); ?>">
                        <?php lbab_choice_card( 'lbab_options[side]', 'right', 'right' === $options['side'], __( 'Right', 'nuvipello-display-tools' ) ); ?>
                        <?php lbab_choice_card( 'lbab_options[side]', 'left', 'left' === $options['side'], __( 'Left', 'nuvipello-display-tools' ) ); ?>
                    </div>
                </div>
                <div class="lbab-adm-card">
                    <h2><label for="lbab-statement"><?php esc_html_e( 'Accessibility statement link', 'nuvipello-display-tools' ); ?></label></h2>
                    <input type="url" class="lbab-input" name="lbab_options[statement_url]" id="lbab-statement" value="<?php echo esc_attr( $options['statement_url'] ); ?>" placeholder="https://" />
                    <p class="lbab-muted"><?php esc_html_e( 'Optional. If you publish an accessibility statement, its link appears at the bottom of the panel.', 'nuvipello-display-tools' ); ?></p>
                </div>
            </section>

            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-profiles" aria-labelledby="lbab-admt-profiles" tabindex="0"<?php echo in_array( 'profiles', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'Smart Profiles', 'nuvipello-display-tools' ); ?></h2>
                    <p class="lbab-muted"><?php echo esc_html( lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( 'All ten Smart Profiles are available to every visitor. %s adds custom profiles, profile ordering, sector templates and page profiles. Suggested profiles come first; the rest always stay available.', 'nuvipello-display-tools' ), 'All ten Smart Profiles are available to every visitor. %s adds custom profiles, profile ordering, sector templates and page profiles. Suggested profiles come first; the rest always stay available.', LBAB_PRO_PRODUCT_NAME ) ); ?> <?php echo esc_html( lbab_pro_note( array( 'custom_profiles', 'profile_ordering', 'sector_templates', 'page_profiles' ) ) ); ?></p>
                    <?php foreach ( lbab_profile_catalog() as $group ) : ?>
                        <h3><?php echo esc_html( $group['title'] ); ?></h3>
                        <ul class="lbab-profile-grid">
                            <?php foreach ( $group['items'] as $item ) : ?>
                                <li class="lbab-profile-card"><span class="lbab-profile-icon"><?php echo wp_kses( lbab_icon( $item[0] ), lbab_svg_allowed_html() ); ?></span><span><strong><?php echo esc_html( $item[1] ); ?></strong><span class="lbab-muted"><?php echo esc_html( $item[2] ); ?></span></span></li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endforeach; ?>
                </div>
            </section>

            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-tools" aria-labelledby="lbab-admt-tools" tabindex="0"<?php echo in_array( 'tools', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'Tools', 'nuvipello-display-tools' ); ?></h2>
                    <p class="lbab-muted"><?php esc_html_e( 'The tools visitors can use, and whether this plan includes them.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_feature_cards( array( 'english_dictionary', 'visitor_tools', 'read_aloud', 'image_reader', 'study_mode', 'notes_copy', 'notes_txt', 'notes_docx', 'notes_xlsx' ) ); ?>
                </div>
            </section>

            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-privacy" aria-labelledby="lbab-admt-privacy" tabindex="0"<?php echo in_array( 'privacy', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'Read aloud voices', 'nuvipello-display-tools' ); ?></h2>
                    <p class="lbab-muted"><?php esc_html_e( 'Some browsers offer online voices that may send the text being read to the browser maker\'s speech service. This plugin sends nothing itself. Choose the second option to stop online voices on this site, for example for schools or children\'s sites. If a device has no suitable voice, reading stops with a message.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-choice-col" role="radiogroup" aria-label="<?php esc_attr_e( 'Read aloud voices', 'nuvipello-display-tools' ); ?>">
                        <?php lbab_choice_card( 'lbab_options[voices]', 'visitor', 'visitor' === $options['voices'], __( 'Visitors choose', 'nuvipello-display-tools' ), __( 'Visitors can pick any voice their browser offers, including online voices.', 'nuvipello-display-tools' ) ); ?>
                        <?php lbab_choice_card( 'lbab_options[voices]', 'local', 'local' === $options['voices'], __( 'Only voices on the visitor\'s device', 'nuvipello-display-tools' ), __( 'Online voices are never used on this site.', 'nuvipello-display-tools' ) ); ?>
                    </div>
                </div>
            </section>

            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-appearance" aria-labelledby="lbab-admt-appearance" tabindex="0"<?php echo in_array( 'appearance', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card">
                    <h2><label for="lbab-toolbar-theme"><?php esc_html_e('Default toolbar theme','nuvipello-display-tools'); ?></label></h2>
                    <select name="lbab_options[toolbar_theme]" id="lbab-toolbar-theme" class="lbab-input">
                    <?php foreach (lbab_toolbar_themes() as $theme) : ?><option value="<?php echo esc_attr($theme); ?>" <?php selected(lbab_toolbar_theme_name($options['toolbar_theme']),$theme); ?>><?php echo esc_html($theme); ?></option><?php endforeach; ?>
                    </select>
                    <h2><label for="lbab-toolbar-style"><?php esc_html_e('Default button style','nuvipello-display-tools'); ?></label></h2>
                    <select name="lbab_options[toolbar_style]" id="lbab-toolbar-style" class="lbab-input">
                    <?php foreach (array('matte'=>'Matte','soft'=>'Soft 3D','glass'=>'Glass 3D') as $key=>$label) : ?><option value="<?php echo esc_attr($key); ?>" <?php selected($options['toolbar_style'],$key); ?>><?php echo esc_html($label); ?></option><?php endforeach; ?>
                    </select>
                    <p class="lbab-muted"><?php esc_html_e('Visitors can override these defaults in My Appearance.','nuvipello-display-tools'); ?></p>
                    <h2><label for="lbab-accent"><?php esc_html_e( 'Button colour', 'nuvipello-display-tools' ); ?></label></h2>
                    <p class="lbab-muted"><?php esc_html_e( 'These colours keep the white text on the button easy to read. You can also pick any other colour.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-swatches">
                        <?php foreach ( lbab_accent_swatches() as $hex => $name ) : ?>
                            <button type="button" class="lbab-swatch" data-lbab-swatch="<?php echo esc_attr( $hex ); ?>" style="--lbab-sw:<?php echo esc_attr( $hex ); ?>" aria-label="<?php echo esc_attr( $name ); ?>" aria-pressed="<?php echo strtolower( $options['accent'] ) === $hex ? 'true' : 'false'; ?>"></button>
                        <?php endforeach; ?>
                        <input type="color" name="lbab_options[accent]" id="lbab-accent" class="lbab-color" value="<?php echo esc_attr( $options['accent'] ); ?>" />
                    </div>
                </div>
                <div class="lbab-adm-card">
                    <h2><label for="lbab-compat"><?php esc_html_e( 'Nuvipello theme layout', 'nuvipello-display-tools' ); ?></label></h2>
                    <select name="lbab_options[compat]" id="lbab-compat" class="lbab-input">
                        <option value="auto" <?php selected( $options['compat'], 'auto' ); ?>><?php esc_html_e( 'Automatic (compatible Nuvipello themes)', 'nuvipello-display-tools' ); ?></option>
                        <option value="on" <?php selected( $options['compat'], 'on' ); ?>><?php esc_html_e( 'Always on', 'nuvipello-display-tools' ); ?></option>
                        <option value="off" <?php selected( $options['compat'], 'off' ); ?>><?php esc_html_e( 'Off', 'nuvipello-display-tools' ); ?></option>
                    </select>
                    <p class="lbab-muted"><?php esc_html_e( 'Extra layout rules for compatible Nuvipello themes when visitors enlarge text. Legacy theme layouts are supported too.', 'nuvipello-display-tools' ); ?></p>
                </div>
                <p class="lbab-muted"><?php echo esc_html( lbab_brand_format( /* translators: %s: name of the Pro add-on, Display Tools Pro. */ __( '%s offers additional site-owner branding controls.', 'nuvipello-display-tools' ), '%s offers additional site-owner branding controls.', LBAB_PRO_PRODUCT_NAME ) ); ?> <?php echo esc_html( lbab_pro_note( array( 'advanced_branding' ) ) ); ?></p>
            </section>

            <?php foreach ( $extra_ids as $id ) : ?>
            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-<?php echo esc_attr( $id ); ?>" aria-labelledby="lbab-admt-<?php echo esc_attr( $id ); ?>" tabindex="0"<?php echo in_array( $id, $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <?php do_action( 'lbab_admin_tab_' . $id, $options ); ?>
            </section>
            <?php endforeach; ?>

            <section class="lbab-admin-panel" role="tabpanel" id="lbab-adm-license" aria-labelledby="lbab-admt-license" tabindex="0"<?php echo in_array( 'license', $no_save, true ) ? ' data-lbab-nosave' : ''; ?>>
                <div class="lbab-adm-card lbab-plan-card">
                    <div>
                        <p class="lbab-muted lbab-plan-label"><?php esc_html_e( 'Current plan', 'nuvipello-display-tools' ); ?></p>
                        <p class="lbab-plan-name"><?php echo esc_html( $plan_name ); ?></p>
                    </div>
                    <span class="lbab-chip <?php echo esc_attr( $plan_chip ); ?>"><?php echo esc_html( 'pro' === $plan ? __( 'Active', 'nuvipello-display-tools' ) : ( lbab_pro_installed() ? __( 'No licence', 'nuvipello-display-tools' ) : __( 'Pro not installed', 'nuvipello-display-tools' ) ) ); ?></span>
                    <p class="lbab-plan-text"><?php echo esc_html( $plan_text ); ?></p>
                </div>
                <div class="lbab-adm-card">
                    <h2><?php esc_html_e( 'Included in Free', 'nuvipello-display-tools' ); ?></h2>
                    <?php lbab_feature_cards( array( 'english_dictionary', 'smart_profiles', 'visitor_tools', 'read_aloud', 'image_reader', 'study_mode', 'notes_copy', 'notes_txt', 'privacy_settings' ) ); ?>
                </div>
                <div class="lbab-adm-card">
                    <h2><?php echo esc_html( LBAB_PRO_PRODUCT_NAME ); ?></h2>
                    <?php lbab_feature_cards( array( 'audience_manager', 'notes_docx', 'notes_xlsx', 'sector_templates', 'profile_ordering', 'advanced_branding', 'custom_profiles', 'page_profiles', 'settings_transfer', 'reading_studio', 'study_studio', 'content_builder', 'visual_dictionary', 'kids_learning', 'language_centre', 'accessibility_centre' ) ); ?>
                </div>
            </section>

            <p class="submit lbab-admin-submit"><?php submit_button( null, 'primary', 'submit', false ); ?></p>
        </form>
        </div>
        <p class="lbab-muted lbab-adm-note"><strong><?php esc_html_e( 'Accessibility note:', 'nuvipello-display-tools' ); ?></strong> <?php esc_html_e( 'This preference widget does not certify or automatically make a site WCAG-compliant. Test the underlying theme, keyboard navigation, media, forms and text scaling separately.', 'nuvipello-display-tools' ); ?></p>
    </div>
    <?php
}
