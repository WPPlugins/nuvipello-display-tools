<?php
/**
 * Display Tools core: settings, toolbar markup, assets and hooks.
 *
 * Loaded from display-tools.php only after the LittleBloom Access Bubble compatibility check has passed. PHP declares a
 * file's top-level functions as soon as the file is loaded, so these lbab_ declarations must not sit in the main
 * plugin file: an active Access Bubble copy declares the same names and would cause a fatal error.
 */
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
if ( ! defined( 'LBAB_FILE' ) ) {
    exit;
}

define( 'LBAB_VERSION', '0.9.52' );
define( 'LBAB_PRODUCT_NAME', 'Display Tools' );
define( 'LBAB_PRO_PRODUCT_NAME', LBAB_PRODUCT_NAME . ' Pro' );

/** Insert the immutable product name after translation; malformed formats fall back to English. */
function lbab_brand_format( $translated, $source, $name = LBAB_PRODUCT_NAME ) {
    if ( substr_count( $translated, '%s' ) !== 1 || preg_match( '/%(?!s)/', $translated ) ) {
        $translated = $source;
    }
    return str_replace( '%s', $name, $translated );
}
define( 'LBAB_URL', plugin_dir_url( LBAB_FILE ) );

require_once __DIR__ . '/features.php';
require_once __DIR__ . '/dictionary.php';
require_once __DIR__ . '/audience.php';
require_once __DIR__ . '/admin.php';

function lbab_toolbar_themes() { return array('Butter','Peach','Sand','Lemon & Navy','Sage','Seafoam','Sky','Lavender','Blush','Terracotta','Deep Teal','Charcoal Mint','High Contrast'); }

/** Map a theme name saved by an earlier version to the nearest current family. */
function lbab_toolbar_theme_name( $name ) {
    $legacy = array( 'Cloud' => 'Sky', 'Mint' => 'Sage', 'Pearl' => 'Sand', 'Slate' => 'Charcoal Mint', 'Ocean' => 'Sky', 'Midnight' => 'Deep Teal', 'Forest' => 'Sage', 'Plum' => 'Lavender', 'Warm Sand' => 'Sand', 'Light' => 'Sky', 'Sunflower' => 'Butter', 'Lagoon' => 'Seafoam', 'Rose & Sage' => 'Blush', 'Sky & Cream' => 'Sky' );
    $name   = isset( $legacy[ $name ] ) ? $legacy[ $name ] : $name;
    return in_array( $name, lbab_toolbar_themes(), true ) ? $name : 'Sage';
}

function lbab_defaults() {
    return array(
        'enabled'        => 1,
        'show_on_mobile' => 1,
        'side'           => 'right',
        'accent'         => '#377c70',
        'compat'         => 'auto',
        'statement_url'  => '',
        'voices'         => 'visitor',
        'toolbar_theme'  => 'Sage',
        'toolbar_style'  => 'soft',
    );
}

/**
 * Optional Nuvipello layout compatibility (large-text reflow for supported themes).
 * 'auto' enables it for Nuvipello and legacy theme identifiers.
 */
function lbab_compat_enabled() {
    $options = lbab_options();
    if ( 'on' === $options['compat'] ) {
        return true;
    }
    if ( 'off' === $options['compat'] ) {
        return false;
    }
    $theme = wp_get_theme();
    $haystack = $theme->get( 'Name' ) . ' ' . get_stylesheet() . ' ' . get_template();
    return false !== stripos( $haystack, 'nuvipello' ) || false !== stripos( $haystack, 'littlebloom' );
}

function lbab_options() {
    $saved = get_option( 'lbab_options', array() );
    return lbab_sanitize_options( wp_parse_args( is_array( $saved ) ? $saved : array(), lbab_defaults() ) );
}

/**
 * Clean up discontinued automatic-translation settings from v0.3.0.
 * No translation provider, visitor content or credentials are used by this release.
 */
add_action( 'init', function () {
    $saved = get_option( 'lbab_options', array() );
    if ( ! is_array( $saved ) ) {
        return;
    }
    $old_keys = array( 'translate_enabled', 'deepl_key', 'deepl_endpoint', 'daily_limit' );
    $changed = false;
    foreach ( $old_keys as $old_key ) {
        if ( array_key_exists( $old_key, $saved ) ) {
            unset( $saved[ $old_key ] );
            $changed = true;
        }
    }
    if ( $changed ) {
        update_option( 'lbab_options', $saved );
    }
}, 5 );

/**
 * Branding of the visitor panel. Display Tools Pro can change these through the "lbab_brand" filter
 * (site-owner panel name, logo and colour). No developer attribution is printed.
 */
function lbab_brand() {
    $defaults = array( 'eyebrow' => '', 'title' => '', 'logo' => '', 'accent' => '' );
    $brand    = apply_filters( 'lbab_brand', $defaults );
    $brand    = is_array( $brand ) ? array_merge( $defaults, $brand ) : $defaults;
    $logo     = esc_url_raw( is_string( $brand['logo'] ) ? $brand['logo'] : '', array( 'http', 'https' ) );
    $accent   = sanitize_hex_color( is_string( $brand['accent'] ) ? $brand['accent'] : '' );
    $title    = is_string( $brand['title'] ) ? sanitize_text_field( $brand['title'] ) : '';
    return array(
        'eyebrow' => '', // Retained for old extension API compatibility; never printed.
        'title'   => function_exists( 'mb_substr' ) ? mb_substr( $title, 0, 30 ) : substr( $title, 0, 30 ),
        'logo'    => $logo ? $logo : '',
        'accent'  => $accent ? $accent : '',
    );
}

/**
 * The ten Smart Profiles, in their three groups. Each profile: icon, name, one-line description.
 */
function lbab_profile_catalog() {
    return array(
        'learn'  => array(
            'title' => __( 'Reading & learning', 'nuvipello-display-tools' ),
            'items' => array(
                'kids'     => array( 'palette', __( 'Visual Guide', 'nuvipello-display-tools' ), __( 'Large, simple visual layout', 'nuvipello-display-tools' ) ),
                'dyslexia' => array( 'font', __( 'Reading Comfort', 'nuvipello-display-tools' ), __( 'Reading layout and spacing', 'nuvipello-display-tools' ) ),
                'reading'  => array( 'book', __( 'Reading Support', 'nuvipello-display-tools' ), __( 'Read aloud and reading aids', 'nuvipello-display-tools' ) ),
                'study'    => array( 'note', __( 'Study Mode', 'nuvipello-display-tools' ), __( 'Read, highlight and take notes', 'nuvipello-display-tools' ) ),
            ),
        ),
        'access' => array(
            'title' => __( 'Seeing, hearing & movement', 'nuvipello-display-tools' ),
            'items' => array(
                'visibility'   => array( 'eye', __( 'Low Vision', 'nuvipello-display-tools' ), __( 'Big text, strong contrast', 'nuvipello-display-tools' ) ),
                'motor'        => array( 'click', __( 'Motor Support', 'nuvipello-display-tools' ), __( 'Easier clicking and focus', 'nuvipello-display-tools' ) ),
                'colourvision' => array( 'color', __( 'Colour Vision', 'nuvipello-display-tools' ), __( 'Cues beyond colour', 'nuvipello-display-tools' ) ),
                'hearing'      => array( 'bell', __( 'Hearing', 'nuvipello-display-tools' ), __( 'Captions and sound alerts', 'nuvipello-display-tools' ) ),
            ),
        ),
        'calm'   => array(
            'title' => __( 'Focus & comfort', 'nuvipello-display-tools' ),
            'items' => array(
                'focus'   => array( 'mask', __( 'Focus', 'nuvipello-display-tools' ), __( 'Fewer distractions', 'nuvipello-display-tools' ) ),
                'comfort' => array( 'leaf', __( 'Comfort', 'nuvipello-display-tools' ), __( 'Larger text, darker text', 'nuvipello-display-tools' ) ),
            ),
        ),
    );
}

/**
 * Tools a custom profile may switch on, with the same names the visitor sees in the panel.
 * Contrast style and colour adjustments are chosen separately. Keys match the panel's own settings.
 */
function lbab_custom_profile_tools() {
    return array(
        'font'        => __( 'Readable font', 'nuvipello-display-tools' ),
        'spacing'     => __( 'More line spacing', 'nuvipello-display-tools' ),
        'textspacing' => __( 'Letter & word spacing', 'nuvipello-display-tools' ),
        'align'       => __( 'Left-align text', 'nuvipello-display-tools' ),
        'guide'       => __( 'Reading line (visitor-controlled; legacy setting)', 'nuvipello-display-tools' ),
        'mask'        => __( 'Reading mask', 'nuvipello-display-tools' ),
        'zoom'        => __( 'Text magnifier', 'nuvipello-display-tools' ),
        'darktext'    => __( 'Darken grey text', 'nuvipello-display-tools' ),
        'underline'   => __( 'Underline links', 'nuvipello-display-tools' ),
        'highlight'   => __( 'Highlight links', 'nuvipello-display-tools' ),
        'cursor'      => __( 'Large cursor', 'nuvipello-display-tools' ),
        'focus'       => __( 'Stronger keyboard focus', 'nuvipello-display-tools' ),
        'bigtargets'  => __( 'Larger click targets', 'nuvipello-display-tools' ),
        'motion'      => __( 'Reduce animations', 'nuvipello-display-tools' ),
        'calm'        => __( 'Calm view', 'nuvipello-display-tools' ),
        'grayscale'   => __( 'Grayscale images', 'nuvipello-display-tools' ),
        'images'      => __( 'Hide images', 'nuvipello-display-tools' ),
        'clickread'   => __( 'Click a paragraph to read it', 'nuvipello-display-tools' ),
        'imagereader' => __( 'Click an image to hear about it', 'nuvipello-display-tools' ),
        'soundalert'  => __( 'Visual media alerts', 'nuvipello-display-tools' ),
        'captions'    => __( 'Show captions when available', 'nuvipello-display-tools' ),
        'mute'        => __( 'Mute page sounds', 'nuvipello-display-tools' ),
        'stopauto'    => __( 'Stop autoplay', 'nuvipello-display-tools' ),
    );
}

/** Contrast styles and colour adjustments a custom profile may use (keys match the panel). */
function lbab_custom_profile_contrasts() {
    return array(
        'off'    => __( 'Original', 'nuvipello-display-tools' ),
        'bw'     => __( 'Black & white', 'nuvipello-display-tools' ),
        'yellow' => __( 'Yellow on black', 'nuvipello-display-tools' ),
        'cream'  => __( 'Cream & navy', 'nuvipello-display-tools' ),
    );
}

function lbab_custom_profile_colours() {
    return array(
        'off'    => __( 'Normal', 'nuvipello-display-tools' ),
        'soft'   => __( 'Soft colours', 'nuvipello-display-tools' ),
        'gray'   => __( 'Grayscale', 'nuvipello-display-tools' ),
        'invert' => __( 'Dark invert', 'nuvipello-display-tools' ),
        'prot'   => __( 'Red-weak mix', 'nuvipello-display-tools' ),
        'deut'   => __( 'Green-weak mix', 'nuvipello-display-tools' ),
        'trit'   => __( 'Blue-weak mix', 'nuvipello-display-tools' ),
    );
}

/** Bundled icons a custom profile may use (keys of lbab_icon()). */
function lbab_custom_profile_icons() {
    return array(
        'palette' => __( 'Palette', 'nuvipello-display-tools' ),
        'book'    => __( 'Book', 'nuvipello-display-tools' ),
        'note'    => __( 'Note', 'nuvipello-display-tools' ),
        'eye'     => __( 'Eye', 'nuvipello-display-tools' ),
        'click'   => __( 'Pointer', 'nuvipello-display-tools' ),
        'bell'    => __( 'Bell', 'nuvipello-display-tools' ),
        'mask'    => __( 'Reading mask', 'nuvipello-display-tools' ),
        'leaf'    => __( 'Leaf', 'nuvipello-display-tools' ),
        'font'    => __( 'Font', 'nuvipello-display-tools' ),
        'volume'  => __( 'Speaker', 'nuvipello-display-tools' ),
        'zoom'    => __( 'Magnifier', 'nuvipello-display-tools' ),
        'keyboard' => __( 'Keyboard', 'nuvipello-display-tools' ),
    );
}

function lbab_text_limit( $text, $max ) {
    $text = sanitize_text_field( (string) $text );
    return function_exists( 'mb_substr' ) ? mb_substr( $text, 0, $max ) : substr( $text, 0, $max );
}

/**
 * Profiles a site owner built (Display Tools Pro). Each is cleaned here, so only known tools, sizes,
 * styles and icons ever reach the visitor panel. Keys are "cp1" to "cp6"; at most six.
 * Returns key => array( icon, name, description, size, tools[], contrast, colour ).
 */
function lbab_custom_profiles() {
    $raw = apply_filters( 'lbab_custom_profiles', array() );
    $out = array();
    if ( ! is_array( $raw ) ) {
        return $out;
    }
    $tools     = lbab_custom_profile_tools();
    $contrasts = lbab_custom_profile_contrasts();
    $colours   = lbab_custom_profile_colours();
    $icons     = lbab_custom_profile_icons();
    foreach ( $raw as $key => $p ) {
        if ( ! is_string( $key ) || ! preg_match( '/^cp[1-6]$/', $key ) || ! is_array( $p ) || count( $out ) >= 6 ) {
            continue;
        }
        $name = lbab_text_limit( isset( $p['name'] ) ? $p['name'] : '', 24 );
        if ( '' === $name ) {
            continue;
        }
        $picked = array();
        foreach ( isset( $p['tools'] ) && is_array( $p['tools'] ) ? $p['tools'] : array() as $tool ) {
            if ( is_string( $tool ) && isset( $tools[ $tool ] ) && ! in_array( $tool, $picked, true ) ) {
                $picked[] = $tool;
            }
        }
        if ( in_array( 'calm', $picked, true ) && ! in_array( 'motion', $picked, true ) ) {
            $picked = array_values( array_diff( $picked, array( 'calm' ) ) ); // Calm view only works together with Reduce animations
        }
        $size = isset( $p['size'] ) ? (int) $p['size'] : 100;
        $size = max( 100, min( 200, (int) ( round( $size / 10 ) * 10 ) ) );
        $out[ $key ] = array(
            'icon'     => isset( $p['icon'], $icons[ $p['icon'] ] ) ? $p['icon'] : 'palette',
            'name'     => $name,
            'desc'     => lbab_text_limit( isset( $p['desc'] ) ? $p['desc'] : '', 60 ),
            'size'     => $size,
            'tools'    => $picked,
            'contrast' => isset( $p['contrast'], $contrasts[ $p['contrast'] ] ) ? $p['contrast'] : 'off',
            'colour'   => isset( $p['colour'], $colours[ $p['colour'] ] ) ? $p['colour'] : 'off',
        );
    }
    return $out;
}

/** Keys of every profile a visitor can pick: the ten built in, then custom ones. */
function lbab_profile_keys() {
    $keys = array();
    foreach ( lbab_profile_catalog() as $group ) {
        $keys = array_merge( $keys, array_keys( $group['items'] ) );
    }
    return array_merge( $keys, array_keys( lbab_custom_profiles() ) );
}

/** The profile a page starts with, when Display Tools Pro sets one for this page. Empty when none. */
function lbab_page_profile() {
    $key = apply_filters( 'lbab_page_profile', '' );
    return is_string( $key ) && in_array( $key, lbab_profile_keys(), true ) ? $key : '';
}

/**
 * Profile keys an add-on wants shown first, in a "Suggested for this site" group (at most four).
 * Free sites suggest nothing. Unknown keys are ignored and no profile is ever hidden.
 */
function lbab_featured_profiles() {
    $wanted = apply_filters( 'lbab_featured_profiles', array() );
    $wanted = is_array( $wanted ) ? array_values( array_unique( array_filter( $wanted, 'is_string' ) ) ) : array();
    return array_slice( array_values( array_intersect( $wanted, lbab_profile_keys() ) ), 0, 4 );
}

function lbab_render_profile_group( $id, $title, array $items ) {
    if ( ! $items ) {
        return;
    }
    ?>
                    <div class="lbab-profile-group" role="group" aria-labelledby="<?php echo esc_attr( $id ); ?>">
                        <p class="lbab-group-title" id="<?php echo esc_attr( $id ); ?>"><?php echo esc_html( $title ); ?></p>
                        <div class="lbab-presets">
                            <?php foreach ( $items as $key => $item ) : ?>
                            <button type="button" data-lbab-preset="<?php echo esc_attr( $key ); ?>" aria-pressed="false" aria-expanded="false"><?php echo wp_kses( lbab_icon( $item[0] ), lbab_svg_allowed_html() ); ?><span><strong><?php echo esc_html( $item[1] ); ?></strong><small><?php echo esc_html( $item[2] ); ?></small></span></button>
                            <?php endforeach; ?>
                        </div>
                    </div>
    <?php
}

function lbab_render_profile_groups() {
    $catalog  = lbab_profile_catalog();
    $featured = lbab_featured_profiles();
    $by_key   = array();
    foreach ( $catalog as $group ) {
        $by_key += $group['items'];
    }
    $custom = array();
    foreach ( lbab_custom_profiles() as $key => $p ) {
        $custom[ $key ] = array( $p['icon'], $p['name'], $p['desc'] );
    }
    $by_key += $custom;
    if ( $featured ) {
        $items = array();
        foreach ( $featured as $key ) {
            $items[ $key ] = $by_key[ $key ];
        }
        lbab_render_profile_group( 'lbab-pg-featured', __( 'Suggested for this site', 'nuvipello-display-tools' ), $items );
    }
    lbab_render_profile_group( 'lbab-pg-custom', __( 'Made for this site', 'nuvipello-display-tools' ), array_diff_key( $custom, array_flip( $featured ) ) );
    foreach ( $catalog as $slug => $group ) {
        lbab_render_profile_group( 'lbab-pg-' . $slug, $group['title'], array_diff_key( $group['items'], array_flip( $featured ) ) );
    }
}

/**
 * Only constant, bundled SVG shapes are accepted here; no user-controlled SVG data.
 * Marked decorative because every control has a text or accessible label.
 */
/**
 * True when the visitor panel should offer the reading view: the Pro add-on provides it, the licence includes it,
 * and the site owner has not switched it off (through the "lbab_reading_studio_visible" filter).
 */
function lbab_reader_visible() {
    return lbab_feature_enabled( 'reading_studio' ) && false !== apply_filters( 'lbab_reading_studio_visible', true );
}

/**
 * Allowed markup for the bundled toolbar icons, for wp_kses(). Lists exactly the SVG elements and attributes that
 * lbab_icon() and the panel position buttons produce, so icons keep their paths, sizes, colours and aria-hidden/focusable attributes unchanged.
 * Attribute names are lower case because wp_kses() compares them in lower case; the original case (viewBox) is kept.
 */
function lbab_svg_allowed_html() {
    $paint = array(
        'fill'         => true,
        'stroke'       => true,
        'stroke-width' => true,
        'opacity'      => true,
    );
    return array(
        'svg'    => array(
            'class'           => true,
            'aria-hidden'     => true,
            'focusable'       => true,
            'viewbox'         => true,
            'width'           => true,
            'height'          => true,
            'fill'            => true,
            'stroke'          => true,
            'stroke-width'    => true,
            'stroke-linecap'  => true,
            'stroke-linejoin' => true,
        ),
        'path'   => array_merge( $paint, array( 'd' => true ) ),
        'circle' => array_merge( $paint, array( 'cx' => true, 'cy' => true, 'r' => true ) ),
        'rect'   => array_merge( $paint, array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true ) ),
    );
}

function lbab_icon( $name ) {
    $shapes = array(
        'type'     => '<path d="M4 19l5-14 5 14M6 14h6M16 7h5M18.5 4.5v5"/>',
        'contrast' => '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
        'link'     => '<path d="M10 13a5 5 0 0 0 7 .4l2.5-2.5a5 5 0 1 0-7.1-7.1L11 5.2M14 11a5 5 0 0 0-7-.4L4.5 13a5 5 0 1 0 7.1 7.1l1.5-1.5"/>',
        'highlight'=> '<path d="M4 19h16M7 15l7-9 4 3-7 9H7z"/><path d="M14 6l2-2 4 3-2 2"/>',
        'pause'    => '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
        'font'     => '<path d="M4 19V7h10M4 13h8M18 7v12M15 19h6"/>',
        'spacing'  => '<path d="M4 7h16M4 12h16M4 17h16M2 5v14M22 5v14"/>',
        'cursor'   => '<path d="M5 3l13 10-6 1-2 6z"/>',
        'color'    => '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18"/>',
        'moon'     => '<path d="M20 15.5A8 8 0 0 1 8.5 4 8 8 0 1 0 20 15.5z"/>',
        'reset'    => '<path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5"/>',
        'left'     => '<path d="M19 12H5m7-7-7 7 7 7"/>',
        'right'    => '<path d="M5 12h14m-7-7 7 7-7 7"/>',
        'book'     => '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
        'leaf'     => '<path d="M20 4C8 4 5 9 5 15a5 5 0 0 0 5 5c6 0 10-5 10-16zM5 20c3-5 7-9 12-12"/>',
        'eye'      => '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'guide'    => '<path d="M3 8h18M3 16h18M5 12h14"/>',
        'volume'   => '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
        'image'    => '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-9 9"/>',
        'mask'     => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M3 14.5h18" /><path d="M3 4h18v5.5H3zM3 14.5h18V20H3z" fill="currentColor" stroke="none" opacity=".25"/>',
        'zoom'     => '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8 10.5h5M10.5 8v5"/>',
        'align'    => '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
        'keyboard' => '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
        'play'     => '<path d="M8 5v14l11-7z"/>',
        'list'     => '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        'bell'     => '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
        'cc'       => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.2a2 2 0 1 0 0 3.6M17 10.2a2 2 0 1 0 0 3.6"/>',
        'mute'     => '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/>',
        'click'    => '<path d="M9 9l10 4-4.5 1.5L12 19 9 9z"/><path d="M5 4l1.5 2M3 9h2.5M8 3.5V6"/>',
        'palette'  => '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/><path d="M12 21c-1.6 0-2-1.2-2-2.2 0-1.6 2.2-1.6 2.2-3.2 0-1-.8-1.6-2.2-1.6"/>',
        'note'     => '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 12h8M8 16h8"/>',
        'sound'    => '<path d="M4 9v6h4l5 4V5L8 9H4z"/>',
        'stop'     => '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
    );
    if ( ! isset( $shapes[ $name ] ) ) {
        return '';
    }
    return '<svg class="lbab-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' . $shapes[ $name ] . '</svg>';
}

/** Render a toggle with visible label and an optional expandable help explanation. */
function lbab_toggle( $action, $label, $description, $icon ) {
    $help_id = 'lbab-help-' . $action;
    ?>
    <div class="lbab-option">
        <div class="lbab-option-line">
            <button type="button" class="lbab-choice" data-lbab-action="<?php echo esc_attr( $action ); ?>" aria-pressed="false">
                <span class="lbab-choice-text"><?php echo wp_kses( lbab_icon( $icon ), lbab_svg_allowed_html() ); ?> <span><?php echo esc_html( $label ); ?></span></span>
                <span class="lbab-switch" aria-hidden="true"></span>
            </button>
            <button type="button" class="lbab-info" data-lbab-info="<?php echo esc_attr( $action ); ?>" aria-expanded="false" aria-controls="<?php echo esc_attr( $help_id ); ?>" aria-label="<?php echo esc_attr( sprintf( /* translators: %s: name of a tool in the toolbar, for example Text size. */ __( 'About %s', 'nuvipello-display-tools' ), $label ) ); ?>">i</button>
        </div>
        <p class="lbab-option-help" id="<?php echo esc_attr( $help_id ); ?>" hidden><?php echo esc_html( $description ); ?></p>
    </div>
    <?php
}

function lbab_enqueue_front() {
    $options = lbab_options();
    if ( ! $options['enabled'] ) {
        return;
    }
    wp_enqueue_style( 'lbab-widget', LBAB_URL . 'assets/css/widget.css', array(), LBAB_VERSION );
    // Theme-folder names differ between development and installed sites.
    // Load a small compatibility stylesheet on public pages regardless of
    // the active theme slug. All selectors remain scoped to the supported themes'
    // distinctive markup and an active enlarged-text preference; on other
    // themes this stylesheet does not modify page layouts.
    if ( lbab_compat_enabled() ) {
        wp_enqueue_style( 'lbab-littlebloom-reflow', LBAB_URL . 'assets/css/littlebloom-reflow.css', array( 'lbab-widget' ), LBAB_VERSION );
    }
    wp_enqueue_script( 'lbab-widget', LBAB_URL . 'assets/js/widget.js', array(), LBAB_VERSION, array( 'strategy' => 'defer', 'in_footer' => true ) );
    lbab_dictionary_enqueue();
    wp_add_inline_script( 'lbab-widget', 'window.LBAB_CONFIG = ' . wp_json_encode( array(
        'side'    => $options['side'],
        'toolbarTheme' => lbab_toolbar_theme_name( $options['toolbar_theme'] ),
        'toolbarStyle' => $options['toolbar_style'],
        'audience' => lbab_audience_config(),
        'lab' => defined('DTP_VISITOR_LAB') && DTP_VISITOR_LAB,
        'localOnly' => 'local' === $options['voices'],
        'customProfiles' => (object) array_map( function ( $p ) {
            return array( 'size' => $p['size'], 'tools' => $p['tools'], 'contrast' => $p['contrast'], 'colour' => $p['colour'] );
        }, lbab_custom_profiles() ),
        'pageProfile' => lbab_page_profile(),
        'features' => array(
            'reading_studio' => lbab_reader_visible(),
        ),
        'mobile'  => (bool) $options['show_on_mobile'],
        'compat'  => lbab_compat_enabled(),
        'i18n'    => array(
            'hearAlert' => __( 'Media is playing with sound enabled.', 'nuvipello-display-tools' ),
            'hearVideo' => __( 'Video', 'nuvipello-display-tools' ),
            'hearAudio' => __( 'Audio', 'nuvipello-display-tools' ),
            'hearUnknownLanguage' => __( 'Unknown language', 'nuvipello-display-tools' ),
            'hearLanguage' => __( 'Caption language', 'nuvipello-display-tools' ),
            'hearLanguageDesc' => __( 'Choose an existing caption or subtitle language. Missing captions cannot be created.', 'nuvipello-display-tools' ),
            'hearAppearance' => __( 'Caption appearance', 'nuvipello-display-tools' ),
            'hearAppearanceDesc' => __( 'For native video captions where the browser supports styling.', 'nuvipello-display-tools' ),
            'hearSize' => __( 'Caption size', 'nuvipello-display-tools' ),
            'hearColour' => __( 'Caption colours', 'nuvipello-display-tools' ),
            'hearDark' => __( 'White on black', 'nuvipello-display-tools' ),
            'hearLight' => __( 'Black on white', 'nuvipello-display-tools' ),
            'hearYellow' => __( 'Yellow on black', 'nuvipello-display-tools' ),
            'hearPreview' => __( 'Caption preview', 'nuvipello-display-tools' ),
            'hearResetAppearance' => __( 'Reset caption appearance', 'nuvipello-display-tools' ),
            'hearVolume' => __( 'Media volume', 'nuvipello-display-tools' ),
            'hearVolumeDesc' => __( 'Adjust native media on this site. Some devices, including iPhone, may use system volume instead.', 'nuvipello-display-tools' ),
            'hearResetVolume' => __( 'Use original volume', 'nuvipello-display-tools' ),
            'hearOverview' => __( 'Media overview', 'nuvipello-display-tools' ),
            'hearOverviewDesc' => __( 'Find audio and video on this page. Embedded players may need their own controls.', 'nuvipello-display-tools' ),
            'hearChooseMedia' => __( 'Choose media', 'nuvipello-display-tools' ),
            'hearPlay' => __( 'Play media', 'nuvipello-display-tools' ),
            'hearPlayError' => __( 'Playback could not start. Use the media player controls.', 'nuvipello-display-tools' ),
            'hearPause' => __( 'Pause media', 'nuvipello-display-tools' ),
            'hearRefresh' => __( 'Refresh media list', 'nuvipello-display-tools' ),
            'hearTranscript' => __( 'Transcript viewer', 'nuvipello-display-tools' ),
            'hearTranscriptDesc' => __( 'Read text already supplied as captions or subtitles. No automatic transcription.', 'nuvipello-display-tools' ),
            'hearChooseTrack' => __( 'Choose caption track', 'nuvipello-display-tools' ),
            'hearLoad' => __( 'Show transcript', 'nuvipello-display-tools' ),
            'hearUnavailable' => __( 'No readable captions found for this track.', 'nuvipello-display-tools' ),
            'hearLoading' => __( 'Loading existing captions…', 'nuvipello-display-tools' ),
            'hearLimit' => __( 'Showing the first 2,000 captions.', 'nuvipello-display-tools' ),
            'hearReady' => __( 'Transcript ready.', 'nuvipello-display-tools' ),
            'hearPaused' => __( 'Paused', 'nuvipello-display-tools' ),
            'hearPlaying' => __( 'Playing', 'nuvipello-display-tools' ),
            'hearMuted' => __( 'Muted', 'nuvipello-display-tools' ),
            'hearTracks' => __( 'caption tracks', 'nuvipello-display-tools' ),
            'hearNoSelectedTracks' => __( 'No caption or subtitle track for the selected media.', 'nuvipello-display-tools' ),
            'hearNoMedia' => __( 'No native audio or video on this page.', 'nuvipello-display-tools' ),
            'hearEmbedded' => __( 'Embedded YouTube/Vimeo players found. Use their own controls; they will not be reloaded.', 'nuvipello-display-tools' ),
            'hearNotOnPage' => __( 'Not on this page', 'nuvipello-display-tools' ),
            'hearAuto' => __( 'Auto (page language)', 'nuvipello-display-tools' ),
            'hearCaptionOn' => __( 'Captions are enabled where available.', 'nuvipello-display-tools' ),
            'hearCaptionOff' => __( 'Turn on Show captions to apply these settings.', 'nuvipello-display-tools' ),
            'hearCaptionsTurnedOn' => __( 'Captions turned on', 'nuvipello-display-tools' ),
            'hearNativeCaptionNotice' => __( 'This video is showing its own default captions. Turn on Show captions to choose language and style.', 'nuvipello-display-tools' ),
            'hearEnableCaptions' => __( 'Turn on Show captions', 'nuvipello-display-tools' ),
            'hearNativeCaptionChoice' => __( 'A player’s own caption selection is active. Choose a language here to apply it to supported players.', 'nuvipello-display-tools' ),
            'hearNoCaptions' => __( 'No native caption tracks found.', 'nuvipello-display-tools' ),
            'hearOriginalVolume' => __( 'Original media volume', 'nuvipello-display-tools' ),

            'wsActive' => __( 'My active tools', 'nuvipello-display-tools' ),
            'wsActiveShort' => __( 'Active tools', 'nuvipello-display-tools' ),
            'wsActiveDesc' => __( 'Turn off individual display changes, or turn them all off. Undo restores your previous preferences.', 'nuvipello-display-tools' ),
            'wsNoActive' => __( 'No active display changes.', 'nuvipello-display-tools' ),
            'wsTurnOff' => __( 'Turn off', 'nuvipello-display-tools' ),
            'wsActiveChanged' => __( 'Display preferences updated. You can undo this change.', 'nuvipello-display-tools' ),
            'wsOffAll' => __( 'Turn off all display changes', 'nuvipello-display-tools' ),
            'wsActiveUndo' => __( 'Your notes, privacy settings and panel layout stay unchanged.', 'nuvipello-display-tools' ),
            'wsAutoFit' => __( 'Fit panel to content', 'nuvipello-display-tools' ),
            'wsSee' => __( 'See clearly', 'nuvipello-display-tools' ),
            'wsReading' => __( 'Read & understand', 'nuvipello-display-tools' ),
            'wsHear' => __( 'Hearing & captions', 'nuvipello-display-tools' ),
            'wsCalm' => __( 'Calm & focus', 'nuvipello-display-tools' ),
            'wsInteract' => __( 'Easy interaction', 'nuvipello-display-tools' ),
            'wsShortSee' => __( 'See', 'nuvipello-display-tools' ),
            'wsShortRead' => __( 'Read', 'nuvipello-display-tools' ),
            'wsShortHear' => __( 'Hear', 'nuvipello-display-tools' ),
            'wsShortCalm' => __( 'Focus', 'nuvipello-display-tools' ),
            'wsShortInteract' => __( 'Interact', 'nuvipello-display-tools' ),
            'wsLayout' => __( 'Layout', 'nuvipello-display-tools' ),
            'wsAll' => __( 'All tools', 'nuvipello-display-tools' ),
            'wsSearch' => __( 'Search tools', 'nuvipello-display-tools' ),
            'wsNoResults' => __( 'No matching tools.', 'nuvipello-display-tools' ),
            'wsShow' => __( 'Show tools', 'nuvipello-display-tools' ),
            'wsFull' => __( 'Full screen', 'nuvipello-display-tools' ),
            'wsExitFull' => __( 'Exit full screen', 'nuvipello-display-tools' ),
            'wsMove' => __( 'Move', 'nuvipello-display-tools' ),
            'wsMoveHelp' => __( 'Drag to an edge or click to choose a position.', 'nuvipello-display-tools' ),
            'wsMoveTitle' => lbab_brand_format( /* translators: %s: name of the toolbar button: Display Tools, or the custom title set under Branding. */ __( 'Move %s', 'nuvipello-display-tools' ), 'Move %s', lbab_brand()['title'] ?: LBAB_PRODUCT_NAME ),
            'wsMoveCancel' => __( 'Cancel', 'nuvipello-display-tools' ),
            'wsMoveChoose' => __( 'Choose where the tools appear.', 'nuvipello-display-tools' ),
            'wsMoveTop' => __( 'Top', 'nuvipello-display-tools' ),
            'wsMoveBottom' => __( 'Bottom', 'nuvipello-display-tools' ),
            'wsMoveLeft' => __( 'Left', 'nuvipello-display-tools' ),
            'wsMoveRight' => __( 'Right', 'nuvipello-display-tools' ),
            'wsMoveFloating' => __( 'Floating panel', 'nuvipello-display-tools' ),
            'wsMoveDone' => __( 'Tools moved.', 'nuvipello-display-tools' ),
            'wsResizeShort' => __( 'Resize', 'nuvipello-display-tools' ),
            'wsMoreBelow' => __( 'Scroll for more tools', 'nuvipello-display-tools' ),
            'wsResize' => __( 'Resize workspace', 'nuvipello-display-tools' ),
            'wsResizeHelp' => __( 'Drag to resize. Arrow keys adjust size. Home or double-click restores the default.', 'nuvipello-display-tools' ),
            'wsResetSize' => __( 'Reset workspace size', 'nuvipello-display-tools' ),
            'wsResetPanelSize' => __( 'Reset panel size', 'nuvipello-display-tools' ),
            'wsActiveEffects' => __( 'Active reading aids', 'nuvipello-display-tools' ),
            'wsEffectHint' => __( 'Hide tools to use these reading aids.', 'nuvipello-display-tools' ),
            'wsLineOff' => __( 'Turn off reading line', 'nuvipello-display-tools' ),
            'wsMaskOff' => __( 'Turn off reading mask', 'nuvipello-display-tools' ),
            'wsSimpleDesc' => __( 'Larger controls, fewer items at first.', 'nuvipello-display-tools' ),
            'wsStandardDesc' => __( 'A balanced set of everyday tools.', 'nuvipello-display-tools' ),
            'wsDetailedDesc' => __( 'More controls visible in each category.', 'nuvipello-display-tools' ),
            'wsReadAloud' => __( 'Read aloud', 'nuvipello-display-tools' ),
            'wsReadingTools' => __( 'Reading tools', 'nuvipello-display-tools' ),
            'wsReadingView' => __( 'Reading view', 'nuvipello-display-tools' ),
            'wsRead' => __( 'Read', 'nuvipello-display-tools' ),
            'wsStop' => __( 'Stop', 'nuvipello-display-tools' ),
            'wsDetailDesc' => __( 'Every control for this group.', 'nuvipello-display-tools' ),
            'wsForMe' => __( 'For me', 'nuvipello-display-tools' ),
            'wsSimple' => __( 'Simple', 'nuvipello-display-tools' ),
            'wsStandard' => __( 'Standard', 'nuvipello-display-tools' ),
            'wsDetailed' => __( 'Detailed', 'nuvipello-display-tools' ),
            'wsMyCreate' => __( 'Create your own panel', 'nuvipello-display-tools' ),
            'wsMyLayout' => __( 'Panel layout', 'nuvipello-display-tools' ),
            'wsMyGrouped' => __( 'By category', 'nuvipello-display-tools' ),
            'wsMyFlat' => __( 'All together', 'nuvipello-display-tools' ),
            'wsMyPanels' => __( 'My Panels', 'nuvipello-display-tools' ),
            'wsProfiles' => __( 'Profiles', 'nuvipello-display-tools' ),
            'wsForward' => __( 'Forward', 'nuvipello-display-tools' ),
            'wsToolbarAppearance' => __( 'Toolbar appearance', 'nuvipello-display-tools' ),
            'wsStyleSoft' => __( 'Soft Professional', 'nuvipello-display-tools' ),
            'wsTabLocation' => __( 'Panel location', 'nuvipello-display-tools' ),
            'wsTabAppearance' => __( 'Panel appearance', 'nuvipello-display-tools' ),
            'wsTabSize' => __( 'Panel size', 'nuvipello-display-tools' ),
            'wsTabBubble' => __( 'Bubble position', 'nuvipello-display-tools' ),
            'wsTabSections' => __( 'Workspace sections', 'nuvipello-display-tools' ),
            'wsStyleVibrant' => __( 'Vibrant 3D', 'nuvipello-display-tools' ),
            'wsStyleGlass' => __( 'Premium Glass 3D', 'nuvipello-display-tools' ),
            'wsDashboard' => __( 'Dashboard', 'nuvipello-display-tools' ),
            'wsMyUse' => __( 'Use panel', 'nuvipello-display-tools' ),
            'wsMyUpdate' => __( 'Update panel', 'nuvipello-display-tools' ),
            'wsMyDuplicate' => __( 'Duplicate', 'nuvipello-display-tools' ),
            'wsMyDelete' => __( 'Delete', 'nuvipello-display-tools' ),
            'wsMyDeleteConfirm' => __( 'Delete this saved panel?', 'nuvipello-display-tools' ),
            'wsMyLocal' => __( 'Saved in this browser. Other people using this browser profile can see these panels.', 'nuvipello-display-tools' ),
            'wsResizeWidth' => __( 'Drag to resize width', 'nuvipello-display-tools' ),
            'wsMyPanel' => __( 'My Panel', 'nuvipello-display-tools' ),
            'wsMySize' => __( 'Text size', 'nuvipello-display-tools' ),
            'wsMyReadSettings' => __( 'Reading settings', 'nuvipello-display-tools' ),
            'wsMyEdit' => __( 'Edit my panel', 'nuvipello-display-tools' ),
            'wsMyEmpty' => __( 'Choose tools to build your panel.', 'nuvipello-display-tools' ),
            'wsMyName' => __( 'Panel name', 'nuvipello-display-tools' ),
            'wsMySave' => __( 'Save panel', 'nuvipello-display-tools' ),
            'wsMyStorage' => __( 'Panel saved for this session only. Browser storage is unavailable.', 'nuvipello-display-tools' ),
            'wsMyOrder' => __( 'Arrange your tools', 'nuvipello-display-tools' ),
            'wsMyUp' => __( 'Move up', 'nuvipello-display-tools' ),
            'wsMyDown' => __( 'Move down', 'nuvipello-display-tools' ),
            'wsMySelected' => __( 'tools selected', 'nuvipello-display-tools' ),
            'wsMyHint' => __( 'Your chosen tools, ready to use.', 'nuvipello-display-tools' ),
            'wsDetailLevel' => __( 'Control detail level', 'nuvipello-display-tools' ),
            'wsPanelMode' => __( 'Panel mode', 'nuvipello-display-tools' ),
            'wsSpeechSettings' => __( 'Reading speed and voice', 'nuvipello-display-tools' ),
            'wsStudioDesc' => __( 'Open specialised reading and learning studios.', 'nuvipello-display-tools' ),
            'wsAdvancedLayout' => __( 'Advanced layout', 'nuvipello-display-tools' ),
            'wsPanelFour' => __( '4 cards', 'nuvipello-display-tools' ),
            'wsPanelFive' => __( '5 cards', 'nuvipello-display-tools' ),
            'wsPanelEight' => __( '8 cards', 'nuvipello-display-tools' ),
            'wsPanelFull' => __( 'Full panel', 'nuvipello-display-tools' ),
            'wsPanelTitle' => __( 'What would help you today?', 'nuvipello-display-tools' ),
            'wsPanelFourHint' => __( 'Four main cards, plus easy access to Interact.', 'nuvipello-display-tools' ),
            'wsPanelFiveHint' => __( 'All five main categories.', 'nuvipello-display-tools' ),
            'wsPanelEightHint' => __( 'Five categories and three useful shortcuts.', 'nuvipello-display-tools' ),
            'wsPanelFullHint' => __( 'All categories, shortcuts and quick adjustments.', 'nuvipello-display-tools' ),
            'wsPanelMore' => __( 'More — Interact', 'nuvipello-display-tools' ),
            'wsPanelDictionaryHint' => __( 'Look up words.', 'nuvipello-display-tools' ),
            'wsPanelProfilesHint' => __( 'Choose a personal setup.', 'nuvipello-display-tools' ),
            'wsPanelLayoutHint' => __( 'Change where tools appear.', 'nuvipello-display-tools' ),
            'wsPanelQuick' => __( 'Quick adjustments', 'nuvipello-display-tools' ),
            'wsPanelActiveHint' => __( 'Manage changes you have made.', 'nuvipello-display-tools' ),
            'wsPanelHome' => __( 'Main menu', 'nuvipello-display-tools' ),
            'wsDensityDesc' => __( 'Choose how much detail to show.', 'nuvipello-display-tools' ),
            'wsOpen' => __( 'Open', 'nuvipello-display-tools' ),
            'wsOn' => __( 'On', 'nuvipello-display-tools' ),
            'wsOff' => __( 'Off', 'nuvipello-display-tools' ),
            'wsQuick' => __( 'Quick fix', 'nuvipello-display-tools' ),
            'wsApply' => __( 'Apply quick fix', 'nuvipello-display-tools' ),
            'wsQuickDesc' => __( 'Keep text at least 120% and add line spacing. Larger text and existing font choices are kept.', 'nuvipello-display-tools' ),
            'wsApplied' => __( 'Quick fix applied. You can undo this change.', 'nuvipello-display-tools' ),
            'wsLayoutDesc' => __( 'Choose how the toolbar sits on the screen.', 'nuvipello-display-tools' ),
            'wsPassportDesc' => __( 'Move selected display preferences between compatible sites.', 'nuvipello-display-tools' ),
            'wsLearnDesc' => __( 'Explore reading and learning activities.', 'nuvipello-display-tools' ),
            'wsProfileDesc' => __( 'Choose a ready-made set of preferences.', 'nuvipello-display-tools' ),
            'wsAllDesc' => __( 'Explore all display and reading controls.', 'nuvipello-display-tools' ),
            'wsNavDesc' => __( 'Find headings, links and page sections.', 'nuvipello-display-tools' ),
            'wsNoteDesc' => __( 'Save and organise personal reading notes.', 'nuvipello-display-tools' ),
            'wsSpeechDesc' => __( 'Listen to text and control playback.', 'nuvipello-display-tools' ),
            'wsSizeDesc' => __( 'Increase or decrease the size of page text.', 'nuvipello-display-tools' ),
            'wsDictDesc' => __( 'Find word meanings and examples.', 'nuvipello-display-tools' ),
            'wsMoreDesc' => __( 'See all controls in this category.', 'nuvipello-display-tools' ),
            'wsFocusMoreDesc' => __( 'Find additional distraction controls.', 'nuvipello-display-tools' ),
            'wsAppearanceDesc' => __( 'Panel appearance and bubble position.', 'nuvipello-display-tools' ),
            'wsDensityHint' => __( 'All preferences remain available in All tools.', 'nuvipello-display-tools' ),
            'inlineSettings' => __( 'Toolbar settings', 'nuvipello-display-tools' ),
            'inlineBack' => __( 'Back', 'nuvipello-display-tools' ),
            'wsBrandHome' => __( 'Main menu', 'nuvipello-display-tools' ),
            'inlineDisplay' => __( 'Display', 'nuvipello-display-tools' ),
            'inlineReading' => __( 'Reading', 'nuvipello-display-tools' ),
            'inlineFocusGroup' => __( 'Focus', 'nuvipello-display-tools' ),
            'inlineInteract' => __( 'Interact', 'nuvipello-display-tools' ),
            'inlineFocus' => __( 'Bar hidden to show the focused control. Use the edge tab to reopen.', 'nuvipello-display-tools' ),
            'inlineUndo' => __( 'Undo', 'nuvipello-display-tools' ),
            'inlinePin' => __( 'Keep open', 'nuvipello-display-tools' ),
            'inlineSettingsShort' => __( 'Settings', 'nuvipello-display-tools' ),
            'inlineHide' => __( 'Hide', 'nuvipello-display-tools' ),
            'panelClose' => __( 'Close display tools', 'nuvipello-display-tools' ),
            'inlineDismiss' => __( 'Dismiss message', 'nuvipello-display-tools' ),
            'dockOpenEdge' => __( 'Open display and reading preferences from this edge.', 'nuvipello-display-tools' ),
            'dockOpenBalloon' => __( 'Open display and reading preferences. Drag to move.', 'nuvipello-display-tools' ),
            'dockExpand' => __( 'More controls', 'nuvipello-display-tools' ),
            'dockCompact' => __( 'Compact bar', 'nuvipello-display-tools' ),
            'dockOverlay' => __( 'Panel overlays the page to keep your chosen position.', 'nuvipello-display-tools' ),
            'dockFallback' => __( 'Using a horizontal dock to keep the page usable.', 'nuvipello-display-tools' ),
            'dockPinned' => __( 'The bar stays open until you hide it.', 'nuvipello-display-tools' ),
            'dockPin' => __( 'The bar hides when you click elsewhere on the page.', 'nuvipello-display-tools' ),
            'equityResume' => __( 'Resume on this site', 'nuvipello-display-tools' ),
            'equityPause' => __( 'Pause on this site', 'nuvipello-display-tools' ),
            'equityUndone' => __( 'Previous preferences restored.', 'nuvipello-display-tools' ),
            'equityPaused' => __( 'Display changes paused. Preferences kept.', 'nuvipello-display-tools' ),
            'equityResumed' => __( 'Display preferences restored.', 'nuvipello-display-tools' ),
            'equityImportOk' => __( 'Display preferences imported. You can undo this change.', 'nuvipello-display-tools' ),
            'equityImportError' => __( 'This preference file is not supported. Nothing was changed.', 'nuvipello-display-tools' ),
            'equityImportSelect' => __( 'Choose a JSON preference file (up to 8 KB).', 'nuvipello-display-tools' ),
            'equityColourNote' => __( 'Page-wide colour filters are suspended while the dock or its edge tab is visible, or while high contrast is selected.', 'nuvipello-display-tools' ),
            'equityContrast' => __( 'Colour filter is waiting while high contrast is active.', 'nuvipello-display-tools' ),
            'customised'  => __( 'Customised', 'nuvipello-display-tools' ),
            'readerFailed' => __( 'The reading view could not load. Reload the page and try again.', 'nuvipello-display-tools' ),
            'noteOverLimit' => __( 'Another tab added notes, so you now have more notes than the limit. Nothing was deleted. Delete some notes before adding new ones.', 'nuvipello-display-tools' ),
            'noteConflict' => __( 'The same note was edited in two tabs. Both versions were kept.', 'nuvipello-display-tools' ),
            'speechError' => __( 'Reading stopped because your browser could not speak this text. Try another voice.', 'nuvipello-display-tools' ),
            'speechBlocked' => __( 'Your browser did not allow speech. Press Read again.', 'nuvipello-display-tools' ),
            'speechNetwork' => __( 'The voice could not be reached. Choose a voice on this device instead.', 'nuvipello-display-tools' ),
            'noteSaveFailed' => __( 'Your notes could not be saved in this browser. Copy or export them now, or they may be lost when you leave this page.', 'nuvipello-display-tools' ),
            'noLocalVoice' => __( 'No voice on this device matches this page language. Turn off "Only use voices on this device", or install a voice for this language.', 'nuvipello-display-tools' ),
            'noLocalVoiceSite' => __( 'This site only allows voices on your device, and none matches this page language. Install a voice for this language in your device settings.', 'nuvipello-display-tools' ),
            'pageProfileNote' => /* translators: %s: name of a Smart Profile, for example Dyslexia. */ __( 'This page started with the %s profile. You can turn it off in Smart Profiles.', 'nuvipello-display-tools' ),
            'tipKids'     => __( 'Click a paragraph or an image on the page to hear it.', 'nuvipello-display-tools' ),
            'tipStudy'    => lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( 'Select text, then press Alt + Shift + N to save it to My notes. Notes can be exported from %s.', 'nuvipello-display-tools' ), 'Select text, then press Alt + Shift + N to save it to My notes. Notes can be exported from %s.', LBAB_PRODUCT_NAME ),
            'dt47LineValue' => __( 'Custom line height', 'nuvipello-display-tools' ),
            'dt47LetterValue' => __( 'Custom letter spacing', 'nuvipello-display-tools' ),
            'dt47WordValue' => __( 'Custom word spacing', 'nuvipello-display-tools' ),
            'dt47OriginalValue' => __( 'Original', 'nuvipello-display-tools' ),
            'dt47Follow' => __( 'Follow spoken text', 'nuvipello-display-tools' ),
            'dt47Customise' => __( 'Customise profile', 'nuvipello-display-tools' ),
            'dt47Preview' => __( 'Profile preview', 'nuvipello-display-tools' ),
            'dt47Intro' => __( 'Choose the suggested tools. Your other preferences stay as they are. Nothing changes until you apply.', 'nuvipello-display-tools' ),
            'dt47Apply' => __( 'Apply profile', 'nuvipello-display-tools' ),
            'dt47Refresh' => __( 'Preferences changed. Review the updated preview.', 'nuvipello-display-tools' ),
            'dt47Applied' => __( 'Profile applied. Undo restores your previous preferences.', 'nuvipello-display-tools' ),
            'dt47Changes' => __( 'Changes on apply:', 'nuvipello-display-tools' ),
            'dt47NoChanges' => __( 'No tool values will change.', 'nuvipello-display-tools' ),
            'dt47FontConflict' => __( 'Readable font takes priority over the saved website font.', 'nuvipello-display-tools' ),
            'dt47ColourConflict' => __( 'High contrast takes priority over saved website colours.', 'nuvipello-display-tools' ),
            'dt47Contrast' => __( 'Contrast style', 'nuvipello-display-tools' ),
            'dt47Colour' => __( 'Colour adjustment', 'nuvipello-display-tools' ),
            'dt47Cancel' => __( 'Cancel', 'nuvipello-display-tools' ),
            'dt47Remove' => __( 'Turn off profile', 'nuvipello-display-tools' ),
            'dt473On' => /* translators: %s: name of a Smart Profile, for example Dyslexia. */ __( '%s profile is on.', 'nuvipello-display-tools' ),
            'dt473Off' => /* translators: %s: name of a Smart Profile, for example Dyslexia. */ __( 'Turn off %s profile', 'nuvipello-display-tools' ),
            'dt473Removed' => /* translators: %s: name of a Smart Profile, for example Dyslexia. */ __( '%s profile is off. Your other preferences are kept.', 'nuvipello-display-tools' ),
            'dt472Edit' => __( 'Edit profile tools', 'nuvipello-display-tools' ),
            'dt47Removed' => __( 'Profile turned off. Your other preferences are kept.', 'nuvipello-display-tools' ),
            'dt47Legacy' => __( 'This older profile has no saved starting values. Turning it off keeps the current tools; use Reset all to restore the original page.', 'nuvipello-display-tools' ),
            'dt47MyPanel' => __( 'Build a My Panel from these tools', 'nuvipello-display-tools' ),
            'dt47Choose' => __( 'Choose at least one available tool.', 'nuvipello-display-tools' ),
            'profileNamed' => /* translators: %s: name of a Smart Profile, for example Dyslexia. */ __( '%s profile', 'nuvipello-display-tools' ),
            'customSettings' => __( 'Custom settings', 'nuvipello-display-tools' ),
            'noProfile'   => __( 'No profile is active', 'nuvipello-display-tools' ),
            'active'      => __( 'Active', 'nuvipello-display-tools' ),
            'noneOn'      => lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( 'Everything is set to the original page. Pick a profile above, or choose single tools under %s.', 'nuvipello-display-tools' ), 'Everything is set to the original page. Pick a profile above, or choose single tools under %s.', LBAB_PRODUCT_NAME ),
            'textSize'    => __( 'Text size', 'nuvipello-display-tools' ),
            'reading'     => __( 'Reading aloud…', 'nuvipello-display-tools' ),
            'readingSel'  => __( 'Reading your selection…', 'nuvipello-display-tools' ),
            'readingPage' => __( 'Reading the page…', 'nuvipello-display-tools' ),
            'paused'      => __( 'Paused.', 'nuvipello-display-tools' ),
            'stopped'     => __( 'Stopped.', 'nuvipello-display-tools' ),
            'done'        => __( 'Finished reading.', 'nuvipello-display-tools' ),
            'nothing'     => __( 'There is no text to read on this page.', 'nuvipello-display-tools' ),
            'unsupported' => __( 'Your browser cannot read aloud. Try a current version of Chrome, Edge, Firefox or Safari.', 'nuvipello-display-tools' ),
            'pause'       => __( 'Pause', 'nuvipello-display-tools' ),
            'resume'      => __( 'Resume', 'nuvipello-display-tools' ),
            'auto'        => __( 'Automatic', 'nuvipello-display-tools' ),
            'online'      => __( 'online', 'nuvipello-display-tools' ),
            'navEmpty'    => __( 'Nothing found on this page.', 'nuvipello-display-tools' ),
            'navCount'    => __( 'Showing {shown} of {total}.', 'nuvipello-display-tools' ),
            'noName'      => __( '(no text)', 'nuvipello-display-tools' ),
            'soundOn'     => __( 'Media is playing with sound enabled.', 'nuvipello-display-tools' ),
            'banner'      => __( 'Header', 'nuvipello-display-tools' ),
            'navigation'  => __( 'Navigation', 'nuvipello-display-tools' ),
            'main'        => __( 'Main content', 'nuvipello-display-tools' ),
            'complementary' => __( 'Sidebar', 'nuvipello-display-tools' ),
            'contentinfo' => __( 'Footer', 'nuvipello-display-tools' ),
            'search'      => __( 'Search', 'nuvipello-display-tools' ),
            'region'      => __( 'Section', 'nuvipello-display-tools' ),
            'noteAdded'   => __( 'Added to your notes.', 'nuvipello-display-tools' ),
            'noteNoSel'   => __( 'Select some text on the page first.', 'nuvipello-display-tools' ),
            'copied'      => __( 'Copied.', 'nuvipello-display-tools' ),
            'copyFailed'  => __( 'Could not copy. Select the text in the box and copy it.', 'nuvipello-display-tools' ),
            'noteEmpty'   => __( 'Your notes are empty.', 'nuvipello-display-tools' ),
            'clearConfirm' => __( 'Press again to clear all notes.', 'nuvipello-display-tools' ),
            'cleared'     => __( 'Notes cleared.', 'nuvipello-display-tools' ),
            'noteSavedOpen' => __( 'Saved to My notes', 'nuvipello-display-tools' ),
            'noteOpenNow' => __( 'Open', 'nuvipello-display-tools' ),
            'noteOpenMyNotes' => __( 'Open My notes', 'nuvipello-display-tools' ),
            'noteTitle'   => __( 'My notes', 'nuvipello-display-tools' ),
            'noteLabel'   => __( 'Note {n}', 'nuvipello-display-tools' ),
            'noteDelete'  => __( 'Delete note', 'nuvipello-display-tools' ),
            'noteDeleted' => __( 'Note deleted.', 'nuvipello-display-tools' ),
            'noteColour'  => __( 'Change colour', 'nuvipello-display-tools' ),
            'noteOpen'    => __( 'Go to source', 'nuvipello-display-tools' ),
            'noteDup'     => __( 'Already in your notes.', 'nuvipello-display-tools' ),
            'noteFull'    => __( 'Notes are full. Delete some notes first.', 'nuvipello-display-tools' ),
            'noteNone'    => __( 'No notes yet.', 'nuvipello-display-tools' ),
            'noteSaved'   => __( 'Saved {name}.', 'nuvipello-display-tools' ),
            'noteSource'  => __( 'Source', 'nuvipello-display-tools' ),
            'noteDate'    => __( 'Date', 'nuvipello-display-tools' ),
            'noteFolder'  => __('Folder','nuvipello-display-tools'),
            'noteTags'    => __('Tags','nuvipello-display-tools'),
            'imgWord'     => __( 'Image', 'nuvipello-display-tools' ),
            'imgDesc'     => __( 'Description', 'nuvipello-display-tools' ),
            'imgCaption'  => __( 'Caption', 'nuvipello-display-tools' ),
            'imgTitle'    => __( 'Title', 'nuvipello-display-tools' ),
            'imgHeading'  => __( 'Under the heading', 'nuvipello-display-tools' ),
            'imgNear'     => __( 'Nearby text', 'nuvipello-display-tools' ),
            'imgLink'     => __( 'Links to', 'nuvipello-display-tools' ),
            'imgFile'     => __( 'Hint from the file name (may be wrong)', 'nuvipello-display-tools' ),
            'imgNone'     => __( 'This page gives no description for this image.', 'nuvipello-display-tools' ),
            'imgDecor'    => __( 'This page marks this image as decorative, so it has no description.', 'nuvipello-display-tools' ),
            'imgNoDesc'   => __( 'No description', 'nuvipello-display-tools' ),
            'colNo'       => __( 'No.', 'nuvipello-display-tools' ),
            'colNote'     => __( 'Note', 'nuvipello-display-tools' ),
            'colPage'     => __( 'Page', 'nuvipello-display-tools' ),
            'colAddress'  => __( 'Address', 'nuvipello-display-tools' ),
        ),
    ), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT ) . ';', 'before' );
    $brand = lbab_brand();
    $brand_accent = sanitize_hex_color( $brand['accent'] );
    $saved_accent = sanitize_hex_color( $options['accent'] );
    $accent = $brand_accent ?: ( $saved_accent ?: '#377c70' );
    // Only validated #RGB / #RRGGBB tokens may enter this fixed CSS template.
    $css = '#lbab-root{--lbab-accent:' . $accent . ';';
    if ( $brand_accent ) {
        $css .= '--lbab-head-bg:color-mix(in srgb,' . $brand_accent . ' 14%,#fff);--lbab-soft:color-mix(in srgb,' . $brand_accent . ' 9%,#fff);';
    }
    wp_add_inline_style( 'lbab-widget', $css . '}' );
}
add_action('wp_enqueue_scripts','lbab_enqueue_front');

function lbab_render_front() {
    $options = lbab_options();
    if ( ! $options['enabled'] ) {
        return;
    }
    $brand = lbab_brand();
    ?>
    <div id="lbab-root" class="lbab-root" data-mobile="<?php echo esc_attr( (string) $options['show_on_mobile'] ); ?>" data-theme="auto">
        <button type="button" class="lbab-trigger" id="lbab-trigger"
            aria-label="<?php esc_attr_e( 'Open display and reading preferences. Drag to move.', 'nuvipello-display-tools' ); ?>"
            aria-haspopup="dialog" aria-controls="lbab-panel" aria-expanded="false" aria-keyshortcuts="Alt+Shift+D">
            <span class="lbab-trigger-icon" aria-hidden="true"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="9" r="2" fill="currentColor" stroke="none"/><path d="M8 13l8 2 8-2M16 15v5m0 0-5 6m5-6 5 6"/></svg></span>
            <span class="lbab-trigger-label"><?php echo esc_html( $brand['title'] ? $brand['title'] : LBAB_PRODUCT_NAME ); ?></span>
        </button>
        <div id="lbab-panel" class="lbab-panel" role="dialog" aria-modal="false" aria-labelledby="lbab-heading" tabindex="-1" hidden>
            <header class="lbab-panel-header">
                <div>
                    <?php if ( $brand['logo'] ) : ?><img class="lbab-brand-logo" src="<?php echo esc_url( $brand['logo'] ); ?>" alt="" /><?php endif; ?>
                    <h2 id="lbab-heading"><?php echo esc_html( $brand['title'] ? $brand['title'] : __( 'Display & reading tools', 'nuvipello-display-tools' ) ); ?></h2>
                    <p class="lbab-panel-lead"><?php esc_html_e( 'Make this website easier to read and navigate.', 'nuvipello-display-tools' ); ?></p>
                </div>
                <button type="button" class="lbab-close" data-lbab-action="close" aria-label="<?php esc_attr_e( 'Close display tools', 'nuvipello-display-tools' ); ?>">&times;</button>
            </header>
            <div class="lbab-dock-controls" id="lbab-dock-controls" hidden>
                <button type="button" class="lbab-dock-back" data-equity-home hidden aria-label="<?php esc_attr_e('Back to previous screen','nuvipello-display-tools'); ?>"><span aria-hidden="true">←</span> <?php esc_html_e('Back','nuvipello-display-tools'); ?></button>
                <div class="lbab-dock-pos" role="group" aria-label="<?php esc_attr_e('Bar position','nuvipello-display-tools'); ?>">
                  <?php
                  $lbab_pos_icons = array(
                      'top'      => '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="2" y="3" width="16" height="5" rx="1.5" fill="currentColor"/>',
                      'bottom'   => '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="2" y="12" width="16" height="5" rx="1.5" fill="currentColor"/>',
                      'left'     => '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="2" y="3" width="5" height="14" rx="1.5" fill="currentColor"/>',
                      'right'    => '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="13" y="3" width="5" height="14" rx="1.5" fill="currentColor"/>',
                      'floating' => '<rect x="2" y="3" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="8" y="8" width="7" height="6" rx="1.5" fill="currentColor"/>',
                  );
                  $lbab_pos_labels = array( 'top' => __( 'Top', 'nuvipello-display-tools' ), 'bottom' => __( 'Bottom', 'nuvipello-display-tools' ), 'left' => __( 'Left', 'nuvipello-display-tools' ), 'right' => __( 'Right', 'nuvipello-display-tools' ), 'floating' => __( 'Floating panel', 'nuvipello-display-tools' ) );
                  foreach ( $lbab_pos_labels as $lbab_key => $lbab_label ) : ?>
                  <button type="button" class="lbab-pos-btn" data-dock-choice="<?php echo esc_attr( $lbab_key ); ?>" aria-pressed="false" title="<?php echo esc_attr( $lbab_label ); ?>"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><?php echo wp_kses( $lbab_pos_icons[ $lbab_key ], lbab_svg_allowed_html() ); ?></svg><span class="lbab-pos-text"><?php echo esc_html( $lbab_label ); ?></span></button>
                  <?php endforeach; ?>
                </div>
                <button type="button" id="lbab-dock-pin" class="lbab-dock-toggle" aria-pressed="true"><?php esc_html_e('Keep open','nuvipello-display-tools'); ?></button>
                <button type="button" id="dt-panel-close" class="dt-panel-close" aria-label="<?php esc_attr_e( 'Close display tools', 'nuvipello-display-tools' ); ?>" aria-keyshortcuts="Escape"><span aria-hidden="true">&times;</span></button>
                <button type="button" id="lbab-dock-size" aria-pressed="false"><?php esc_html_e('More controls','nuvipello-display-tools'); ?></button>
                <div class="lbab-dock-more">
                  <button type="button" id="lbab-dock-balloon"><?php esc_html_e('Return to balloon','nuvipello-display-tools'); ?></button>
                </div>
                <span id="lbab-dock-layout-status" role="status" hidden></span>
                <button type="button" class="lbab-dock-grip" id="lbab-dock-grip"></button>
            </div>
            <div class="lbab-panel-body">
                <div id="lbab-equity-home" hidden>
                  <div class="lbab-equity-cards">
                  <?php foreach(array('see'=>array('type',__('See more clearly','nuvipello-display-tools'),__('Text, spacing and contrast','nuvipello-display-tools')),'understand'=>array('book',__('Understand more easily','nuvipello-display-tools'),__('Read aloud, dictionary and reading support','nuvipello-display-tools')),'hearing'=>array('bell',__('Hearing & captions','nuvipello-display-tools'),__('Captions, visual sound alerts and sound controls','nuvipello-display-tools')),'calm'=>array('leaf',__('Reduce distractions','nuvipello-display-tools'),__('Motion and distraction controls','nuvipello-display-tools')),'interact'=>array('click',__('Interact more easily','nuvipello-display-tools'),__('Larger targets, navigation and notes','nuvipello-display-tools'))) as $key=>$item): ?>
                    <button type="button" class="lbab-equity-card" data-equity-group="<?php echo esc_attr($key); ?>"><?php echo wp_kses( lbab_icon( $item[0] ), lbab_svg_allowed_html() );  ?><strong><?php echo esc_html($item[1]); ?></strong><small><?php echo esc_html($item[2]); ?></small></button>
                  <?php endforeach; ?>
                  </div>
                  <div class="lbab-equity-shortcuts" aria-label="<?php esc_attr_e('Additional tools','nuvipello-display-tools'); ?>">
                    <button type="button" data-lbab-tab="profiles"><?php esc_html_e('Profiles','nuvipello-display-tools'); ?></button>
                    <button type="button" data-lbab-tab="experience"><?php esc_html_e('Learning experiences','nuvipello-display-tools'); ?></button>
                    <button type="button" data-lbab-tab="dictionary"><?php esc_html_e('Dictionary','nuvipello-display-tools'); ?></button>
                    <?php if(lbab_reader_visible()): ?><button type="button" data-lbab-tab="studios"><?php esc_html_e('Studios','nuvipello-display-tools'); ?></button><?php endif; ?>
                    <button type="button" data-lbab-tab="tools"><?php esc_html_e('All tools','nuvipello-display-tools'); ?></button>
                    <button type="button" data-equity-passport><?php esc_html_e('Access Passport','nuvipello-display-tools'); ?></button>
                  </div>
                </div>
                <section id="lbab-equity-passport" hidden aria-labelledby="lbab-equity-passport-title">
                  <h3 id="lbab-equity-passport-title"><?php esc_html_e('Access Passport','nuvipello-display-tools'); ?></h3>
                  <p><?php esc_html_e('Move selected display preferences between compatible sites. No account, notes, form data, diagnosis or licence is included.','nuvipello-display-tools'); ?></p>
                  <button type="button" data-equity-export><?php esc_html_e('Download preference file','nuvipello-display-tools'); ?></button>
                  <label for="lbab-equity-import-file"><?php esc_html_e('Choose a preference file to import','nuvipello-display-tools'); ?></label>
                  <input type="file" id="lbab-equity-import-file" accept=".json,application/json" />
                  <button type="button" data-equity-import><?php esc_html_e('Apply imported display preferences','nuvipello-display-tools'); ?></button>
                  <p id="lbab-equity-import-status" role="status" aria-live="polite"></p>
                </section>
                <div id="lbab-equity-paused" hidden><p><?php esc_html_e('Display changes are paused on this site. Your preferences are kept.','nuvipello-display-tools'); ?></p></div>

                <div class="lbab-tabs" role="tablist" aria-label="<?php esc_attr_e( 'Panel views', 'nuvipello-display-tools' ); ?>">
                    <button type="button" role="tab" id="lbab-tab-experience" class="lbab-tab" data-lbab-tab="experience" aria-selected="true" aria-controls="lbab-tabpanel-experience"><?php esc_html_e( 'Experience', 'nuvipello-display-tools' ); ?></button>
                    <button type="button" role="tab" id="lbab-tab-profiles" class="lbab-tab" data-lbab-tab="profiles" aria-selected="false" tabindex="-1" aria-controls="lbab-tabpanel-profiles"><?php esc_html_e( 'Smart Profiles', 'nuvipello-display-tools' ); ?></button>
                    <button type="button" role="tab" id="lbab-tab-tools" class="lbab-tab" data-lbab-tab="tools" aria-selected="false" tabindex="-1" aria-controls="lbab-tabpanel-tools"><?php echo esc_html( LBAB_PRODUCT_NAME ); ?></button>
                    <button type="button" role="tab" id="lbab-tab-dictionary" class="lbab-tab" data-lbab-tab="dictionary" aria-selected="false" tabindex="-1" aria-controls="lbab-tabpanel-dictionary"><?php esc_html_e( 'Dictionary', 'nuvipello-display-tools' ); ?></button>
                    <?php if ( lbab_reader_visible() ) : ?>
                    <button type="button" role="tab" id="lbab-tab-studios" class="lbab-tab" data-lbab-tab="studios" aria-selected="false" tabindex="-1" aria-controls="lbab-tabpanel-studios"><?php esc_html_e( 'Pro Studios', 'nuvipello-display-tools' ); ?></button>
                    <?php endif; ?>
                </div>
                <div role="tabpanel" id="lbab-tabpanel-experience" aria-labelledby="lbab-tab-experience"><?php lbab_render_audience(); ?></div>
                <div role="tabpanel" id="lbab-tabpanel-profiles" aria-labelledby="lbab-tab-profiles" hidden>
                <section class="lbab-section lbab-presets-section" aria-labelledby="lbab-section-presets">
                    <h3 class="lbab-section-title" id="lbab-section-presets"><?php esc_html_e( 'Choose a profile that suits your needs.', 'nuvipello-display-tools' ); ?></h3>
                    <p class="lbab-explainer lbab-preset-hint"><?php esc_html_e( 'Preview a profile and choose its tools before applying. The active profile appears below with options to edit or turn it off.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_render_profile_groups(); ?>
                    <p id="lbab-preset-status" class="lbab-preset-status" role="status" aria-live="polite"></p>
                    <div class="lbab-profile-summary" id="lbab-profile-summary" aria-live="polite">
                        <div class="lbab-ps-head"><strong id="lbab-ps-title"></strong><span id="lbab-ps-state"></span></div>
                        <ul id="lbab-ps-list"></ul>
                        <p class="lbab-ps-tip" id="lbab-ps-tip" hidden></p>
                        <button type="button" class="lbab-control lbab-ps-tools" data-lbab-tab="tools"><?php echo esc_html( lbab_brand_format( /* translators: %s: plugin name, Display Tools. */ __( 'Fine-tune in %s', 'nuvipello-display-tools' ), 'Fine-tune in %s', LBAB_PRODUCT_NAME ) ); ?></button>
                    </div>
                </section>
                </div>
                <div role="tabpanel" id="lbab-tabpanel-dictionary" aria-labelledby="lbab-tab-dictionary" hidden><?php lbab_render_dictionary(); ?></div>
                <?php if ( lbab_reader_visible() ) : ?>
                <div role="tabpanel" id="lbab-tabpanel-studios" aria-labelledby="lbab-tab-studios" hidden>
                <section class="lbab-section lbab-reader-launch" aria-labelledby="lbab-section-reader">
                    <h3 class="lbab-section-title" id="lbab-section-reader"><?php esc_html_e( 'Reading view', 'nuvipello-display-tools' ); ?></h3>
                    <p class="lbab-explainer"><?php esc_html_e( 'Opens the text of this page in a calm full-screen view, with larger text, soft colours and read aloud. Nothing on the page is changed.', 'nuvipello-display-tools' ); ?></p>
                    <button type="button" class="lbab-control lbab-reader-open" data-lbab-action="reader"><?php echo wp_kses( lbab_icon( 'book' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Open reading view', 'nuvipello-display-tools' ); ?></span></button>
                    <div class="lbab-studio-launches">
                    <?php $studio_modes = apply_filters( 'lbab_reader_modes', array( 'kids' => __( 'Visual Guide', 'nuvipello-display-tools' ), 'dyslexia' => __( 'Reading Comfort', 'nuvipello-display-tools' ), 'focus' => __( 'Focus', 'nuvipello-display-tools' ) ) );
                    foreach ( $studio_modes as $mode => $label ) : ?>
                        <button type="button" class="lbab-control" data-lbab-action="reader" data-lbab-reader-preset="<?php echo esc_attr( $mode ); ?>"><?php echo esc_html( $label ); ?></button>
                    <?php endforeach; ?>
                    </div>
                </section>
                </div>
                <?php endif; ?>
                <div role="tabpanel" id="lbab-tabpanel-tools" aria-labelledby="lbab-tab-tools" hidden>
                <div class="lbab-group" role="group" aria-labelledby="lbab-group-listen">
                    <p class="lbab-group-title" id="lbab-group-listen"><?php esc_html_e( 'Listen', 'nuvipello-display-tools' ); ?></p>
                <details class="lbab-section lbab-fold lbab-speech-section" id="lbab-speech">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-speech"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'volume' ), lbab_svg_allowed_html() ); ?></span><?php esc_html_e( 'Read aloud', 'nuvipello-display-tools' ); ?></h3></summary>
<section class="lbab-content-card" data-content-group="playback"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'play' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'Playback', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Start, pause or stop reading.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-speech-row" role="group" aria-label="<?php esc_attr_e( 'Read aloud controls', 'nuvipello-display-tools' ); ?>">
                        <button type="button" class="lbab-control lbab-speech-play" data-lbab-action="speak"><?php echo wp_kses( lbab_icon( 'play' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Read', 'nuvipello-display-tools' ); ?></span></button>
                        <button type="button" class="lbab-control" data-lbab-action="speak-pause" id="lbab-speech-pause" disabled><?php echo wp_kses( lbab_icon( 'pause' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Pause', 'nuvipello-display-tools' ); ?></span></button>
                        <button type="button" class="lbab-control" data-lbab-action="speak-stop" id="lbab-speech-stop" disabled><?php echo wp_kses( lbab_icon( 'stop' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Stop', 'nuvipello-display-tools' ); ?></span></button>
                    </div>
                    <p id="lbab-speech-status" class="lbab-preset-status" role="status" aria-live="polite"></p>
                    <div class="lbab-speech-row lbab-speech-row-2" role="group" aria-label="<?php esc_attr_e( 'Move while reading', 'nuvipello-display-tools' ); ?>">
                        <button type="button" class="lbab-control" data-lbab-action="speak-prev" id="lbab-speech-prev" disabled><?php echo wp_kses( lbab_icon( 'left' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Previous sentence', 'nuvipello-display-tools' ); ?></span></button>
                        <button type="button" class="lbab-control" data-lbab-action="speak-next" id="lbab-speech-next" disabled><span><?php esc_html_e( 'Next sentence', 'nuvipello-display-tools' ); ?></span> <?php echo wp_kses( lbab_icon( 'right' ), lbab_svg_allowed_html() ); ?></button>
                    </div>
<p id="lbab-playback-hint" class="lbab-content-description"><?php esc_html_e( 'Press Read to enable playback controls.', 'nuvipello-display-tools' ); ?></p></section>
<section class="lbab-content-card" data-content-group="how-far-to-read"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'book' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'How far to read', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Choose where reading should stop.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label lbab-scope-label" id="lbab-scope-label"><?php esc_html_e( 'How far to read', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-nav-tabs lbab-scope-tabs" role="group" aria-labelledby="lbab-scope-label">
                        <button type="button" data-lbab-scope="chosen" aria-pressed="true"><?php esc_html_e( 'Only what I pick', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-scope="paragraph" aria-pressed="false"><?php esc_html_e( 'Until paragraph end', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-scope="section" aria-pressed="false"><?php esc_html_e( 'Until section end', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-scope="page" aria-pressed="false"><?php esc_html_e( 'To end of page', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <details class="lbab-content-help"><summary><?php esc_html_e( 'More information', 'nuvipello-display-tools' ); ?></summary><p class="lbab-explainer lbab-scope-help"><?php esc_html_e( 'Applies when you select text or click a paragraph: reading stops at the end of your selection or the clicked paragraph, or goes on as far as you choose. With nothing selected, Read reads the page.', 'nuvipello-display-tools' ); ?></p></details>
</section>
<section class="lbab-content-card" data-content-group="speed"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'volume' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'Speed', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Adjust your listening speed.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label lbab-rate-label" id="lbab-rate-label"><?php esc_html_e( 'Reading speed', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-rate-slider">
                        <span class="lbab-rate-end" aria-hidden="true">0.5x</span>
                        <input type="range" id="lbab-rate" class="lbab-range" min="0.5" max="2" step="0.1" value="1" aria-labelledby="lbab-rate-label" aria-valuetext="1.0x" />
                        <span class="lbab-rate-end" aria-hidden="true">2x</span>
                        <output class="lbab-rate-output" id="lbab-rate-output" for="lbab-rate">1.0x</output>
                        <button type="button" class="lbab-rate-reset" data-lbab-action="rate-reset" aria-label="<?php esc_attr_e( 'Normal speed (1.0x)', 'nuvipello-display-tools' ); ?>">1x</button>
                    </div>
</section>
<section class="lbab-content-card" data-content-group="voice"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'sound' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'Voice', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Choose your preferred reading voice.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label lbab-voice-label"><label for="lbab-voice"><?php esc_html_e( 'Voice', 'nuvipello-display-tools' ); ?></label></div>
                    <select id="lbab-voice" class="lbab-select"><option value=""><?php esc_html_e( 'Automatic', 'nuvipello-display-tools' ); ?></option></select>
                    <details class="lbab-content-help"><summary><?php esc_html_e( 'More information', 'nuvipello-display-tools' ); ?></summary><p class="lbab-explainer lbab-voice-note"><?php esc_html_e( 'Local voices come first in the list. Some online voices ignore the speed setting; if the speed does not change, choose a different voice.', 'nuvipello-display-tools' ); ?></p></details>
                    <?php if ( 'local' === $options['voices'] ) : ?>
                        <p class="lbab-explainer"><?php esc_html_e( 'This site asks your browser to use only voices on your device, not online voices.', 'nuvipello-display-tools' ); ?></p>
                    <?php else : ?>
                    <?php lbab_toggle( 'localvoice', __( 'Only use voices on this device', 'nuvipello-display-tools' ), __( 'Hides voices marked online, which may send text to an online speech service. Only voices on your device are used. If your device has no voice for this page language, reading stops with a message instead of using another voice.', 'nuvipello-display-tools' ), 'sound' ); ?>
                    <?php endif; ?>
                    <details class="lbab-speech-privacy"><summary><?php esc_html_e( 'Privacy', 'nuvipello-display-tools' ); ?></summary>
                    <p class="lbab-explainer"><?php esc_html_e( 'Reads the text you selected, or the main content of this page, with a voice from your browser. This plugin sends no text anywhere. Voices marked “online” are run by your browser maker and may send the text to their speech service.', 'nuvipello-display-tools' ); ?></p>
                    </details>
</section>
<section class="lbab-content-card" data-content-group="highlight"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'guide' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'Highlight', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Follow spoken text visually.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_toggle( 'follow', __( 'Highlight what is being read', 'nuvipello-display-tools' ), __( 'Marks the sentence being read, and the current word when your voice supports it, and keeps it in view. Not every browser supports this.', 'nuvipello-display-tools' ), 'guide' ); ?>
</section>
<section class="lbab-content-card" data-content-group="reading-interaction"><h4 class="lbab-content-heading"><?php echo wp_kses( lbab_icon( 'click' ), lbab_svg_allowed_html() );  ?> <span><?php esc_html_e( 'Reading interaction', 'nuvipello-display-tools' ); ?></span></h4><p class="lbab-content-description"><?php esc_html_e( 'Choose how to start reading from the page.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_toggle( 'clickread', __( 'Click a paragraph to read it', 'nuvipello-display-tools' ), __( 'When on, clicking text on the page reads that paragraph; "How far to read" decides where it stops. Links, buttons and form fields still work normally.', 'nuvipello-display-tools' ), 'click' ); ?>
                    <?php lbab_toggle( 'imagereader', __( 'Click an image to hear about it', 'nuvipello-display-tools' ), __( 'When on, clicking an image reads out what the page says about it (description, caption, nearby text) and shows it in a card. It cannot see the picture itself. Images inside links keep working as links; use the Images list in the page navigator for those.', 'nuvipello-display-tools' ), 'image' ); ?>
</section>
                </details>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-hearing"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'bell' ), lbab_svg_allowed_html() ); ?></span><?php esc_html_e( 'Hearing & sound', 'nuvipello-display-tools' ); ?></h3></summary>
                    <p class="lbab-explainer"><?php esc_html_e( 'These tools help with sound on this page. They cannot create captions for videos that have none, and they cannot control sound inside every embedded player.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_toggle( 'soundalert', __( 'Visual media alerts', 'nuvipello-display-tools' ), __( 'Shows a banner when a native video or audio player is playing with sound enabled. It does not detect actual sound.', 'nuvipello-display-tools' ), 'bell' ); ?>
                    <?php lbab_toggle( 'captions', __( 'Show captions when available', 'nuvipello-display-tools' ), __( 'Turns on available native captions and subtitles. Embedded players use their own controls.', 'nuvipello-display-tools' ), 'cc' ); ?>
                    <?php lbab_toggle( 'mute', __( 'Mute page sounds', 'nuvipello-display-tools' ), __( 'Mutes video and audio players on this page. Videos keep playing without sound.', 'nuvipello-display-tools' ), 'mute' ); ?>
                    <?php lbab_toggle( 'stopauto', __( 'Stop autoplay', 'nuvipello-display-tools' ), __( 'Blocks native autoplay where possible. You can still press play yourself. Some scripted players may behave differently.', 'nuvipello-display-tools' ), 'pause' ); ?>
                </details>
                </div>
                <div class="lbab-group" role="group" aria-labelledby="lbab-group-see">
                    <p class="lbab-group-title" id="lbab-group-see"><?php esc_html_e( 'See and read', 'nuvipello-display-tools' ); ?></p>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-reading"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'type' ), lbab_svg_allowed_html() );  ?></span><?php esc_html_e( 'Text & reading', 'nuvipello-display-tools' ); ?></h3></summary>
                    <div class="lbab-field-label"><?php echo wp_kses( lbab_icon( 'type' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Text size', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-scale-row">
                        <button type="button" class="lbab-control" data-lbab-action="smaller" aria-label="<?php esc_attr_e( 'Decrease text size', 'nuvipello-display-tools' ); ?>">A−</button>
                        <output class="lbab-scale-output" id="lbab-scale-output" aria-live="polite">100%</output>
                        <button type="button" class="lbab-control" data-lbab-action="larger" aria-label="<?php esc_attr_e( 'Increase text size', 'nuvipello-display-tools' ); ?>">A+</button>
                    </div>
                    <div class="lbab-live-preview" aria-label="<?php esc_attr_e( 'Live reading preview', 'nuvipello-display-tools' ); ?>">
                        <span class="lbab-preview-label"><?php esc_html_e( 'Live preview', 'nuvipello-display-tools' ); ?></span>
                        <p id="lbab-preview-text"><?php esc_html_e( 'Reading should feel comfortable for everyone.', 'nuvipello-display-tools' ); ?></p>
                    </div>
                    <?php lbab_toggle( 'font', __( 'Readable font', 'nuvipello-display-tools' ), __( 'Uses a clear system font, with no external font download. No single font works best for everyone.', 'nuvipello-display-tools' ), 'font' ); ?>
                    <?php lbab_toggle( 'spacing', __( 'More line spacing', 'nuvipello-display-tools' ), __( 'Adds breathing room between lines of longer text.', 'nuvipello-display-tools' ), 'spacing' ); ?>
                    <?php lbab_toggle( 'guide', __( 'Reading line', 'nuvipello-display-tools' ), __( 'Optional horizontal reading guide. Turn it on yourself; profiles do not enable it automatically.', 'nuvipello-display-tools' ), 'guide' ); ?>
                    <details class="lbab-guide-settings">
                        <summary><?php esc_html_e( 'Reading line settings', 'nuvipello-display-tools' ); ?></summary>
                        <label><?php esc_html_e( 'Guide colour', 'nuvipello-display-tools' ); ?>
                            <select data-lbab-guide-colour>
                                <option value="yellow"><?php esc_html_e( 'Yellow', 'nuvipello-display-tools' ); ?></option>
                                <option value="blue"><?php esc_html_e( 'Blue', 'nuvipello-display-tools' ); ?></option>
                                <option value="green"><?php esc_html_e( 'Green', 'nuvipello-display-tools' ); ?></option>
                                <option value="neutral"><?php esc_html_e( 'Neutral grey', 'nuvipello-display-tools' ); ?></option>
                            </select>
                        </label>
                        <label><?php esc_html_e( 'Guide opacity', 'nuvipello-display-tools' ); ?> <output data-lbab-guide-value>20%</output>
                            <input data-lbab-guide-opacity type="range" min="5" max="50" step="5" value="20" />
                        </label>
                        <label class="lbab-guide-check"><input data-lbab-guide-text type="checkbox" checked /> <?php esc_html_e( 'Only show over text', 'nuvipello-display-tools' ); ?></label>
                    </details>
                    <?php lbab_toggle( 'mask', __( 'Reading mask', 'nuvipello-display-tools' ), __( 'Dims everything except a band of text around the pointer or the focused item, so it is easier to keep your place.', 'nuvipello-display-tools' ), 'mask' ); ?>
                    <?php lbab_toggle( 'zoom', __( 'Text magnifier', 'nuvipello-display-tools' ), __( 'Shows the text you point at or focus on in a larger box. It does not change the page.', 'nuvipello-display-tools' ), 'zoom' ); ?>
                    <?php lbab_toggle( 'align', __( 'Left-align text', 'nuvipello-display-tools' ), __( 'Aligns paragraphs to the left edge. Evenly spaced lines are often easier to follow than justified or centred text.', 'nuvipello-display-tools' ), 'align' ); ?>
                    <?php lbab_toggle( 'center', __( 'Comfortable reading width', 'nuvipello-display-tools' ), __( 'Limits article paragraphs to a comfortable width without moving navigation or forms.', 'nuvipello-display-tools' ), 'align' ); ?>
                    <?php lbab_toggle( 'mono', __( 'Fixed-width reading font', 'nuvipello-display-tools' ), __( 'Optional fixed-width font for article text.', 'nuvipello-display-tools' ), 'type' ); ?>
                    <?php lbab_toggle( 'textspacing', __( 'Letter & word spacing', 'nuvipello-display-tools' ), __( 'Adds moderate spacing between letters and words while preserving line breaks where possible.', 'nuvipello-display-tools' ), 'spacing' ); ?>
                    <?php lbab_toggle( 'bigtargets', __( 'Larger click targets', 'nuvipello-display-tools' ), __( 'Makes buttons, form fields and menu links bigger so they are easier to hit. Some theme layouts may shift slightly.', 'nuvipello-display-tools' ), 'click' ); ?>
                    <?php lbab_toggle( 'darktext', __( 'Darken grey text', 'nuvipello-display-tools' ), __( 'Turns light-grey text on light backgrounds into near-black. Text on images or gradients may not be detected.', 'nuvipello-display-tools' ), 'contrast' ); ?>
                </details>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-visual"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'contrast' ), lbab_svg_allowed_html() );  ?></span><?php esc_html_e( 'Visual preferences', 'nuvipello-display-tools' ); ?></h3></summary>
                    <?php lbab_toggle( 'contrast', __( 'High contrast', 'nuvipello-display-tools' ), __( 'Simplifies page colours and strengthens the contrast of common text elements.', 'nuvipello-display-tools' ), 'contrast' ); ?>
                    <div class="lbab-field-label lbab-contrast-label"><?php echo wp_kses( lbab_icon( 'contrast' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Contrast style', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-contrast-grid" role="group" aria-label="<?php esc_attr_e( 'Contrast style', 'nuvipello-display-tools' ); ?>">
                        <button type="button" data-lbab-contrast="off" aria-pressed="true"><?php esc_html_e( 'Original', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-contrast="bw" aria-pressed="false"><?php esc_html_e( 'Black & white', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-contrast="yellow" aria-pressed="false"><?php esc_html_e( 'Yellow on black', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-contrast="cream" aria-pressed="false"><?php esc_html_e( 'Cream & navy', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <p class="lbab-explainer"><?php esc_html_e( 'These styles adjust common page colours. Some third-party elements may need separate adjustments.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label lbab-colour-label" id="lbab-colour-label"><?php echo wp_kses( lbab_icon( 'palette' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Colour adjustments', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-colour-grid" role="group" aria-labelledby="lbab-colour-label">
                        <button type="button" data-lbab-colour="off" aria-pressed="true"><?php esc_html_e( 'Normal', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="soft" aria-pressed="false"><?php esc_html_e( 'Soft colours', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="gray" aria-pressed="false"><?php esc_html_e( 'Grayscale', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="invert" aria-pressed="false"><?php esc_html_e( 'Dark invert', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="prot" aria-pressed="false"><?php esc_html_e( 'Red-weak mix', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="deut" aria-pressed="false"><?php esc_html_e( 'Green-weak mix', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-colour="trit" aria-pressed="false"><?php esc_html_e( 'Blue-weak mix', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <p class="lbab-explainer"><?php esc_html_e( 'These only change how colours look. They do not correct colour vision, and they work differently for each person. Try them and keep what feels easier.', 'nuvipello-display-tools' ); ?></p>
                    <?php lbab_toggle( 'underline', __( 'Underline links', 'nuvipello-display-tools' ), __( 'Adds an underline to text links so they are easier to recognize.', 'nuvipello-display-tools' ), 'link' ); ?>
                    <?php lbab_toggle( 'highlight', __( 'Highlight links', 'nuvipello-display-tools' ), __( 'Adds a background colour to links on hover or keyboard focus, instead of only underlining them.', 'nuvipello-display-tools' ), 'highlight' ); ?>
                    <?php lbab_toggle( 'cursor', __( 'Large cursor', 'nuvipello-display-tools' ), __( 'Makes the mouse pointer bigger on supported desktop browsers.', 'nuvipello-display-tools' ), 'cursor' ); ?>
                    <?php lbab_toggle( 'grayscale', __( 'Grayscale images', 'nuvipello-display-tools' ), __( 'Removes colour from photos and videos. This is not a colour-vision correction filter.', 'nuvipello-display-tools' ), 'color' ); ?>
                    <?php lbab_toggle( 'images', __( 'Hide images', 'nuvipello-display-tools' ), __( 'Temporarily hides non-essential images without removing them. Some image-based controls may still need the original images.', 'nuvipello-display-tools' ), 'color' ); ?>
                    <?php lbab_toggle( 'focus', __( 'Stronger keyboard focus', 'nuvipello-display-tools' ), __( 'Adds a thicker, easier-to-see outline to focused links and form controls.', 'nuvipello-display-tools' ), 'contrast' ); ?>
                </details>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-motion"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'pause' ), lbab_svg_allowed_html() );  ?></span><?php esc_html_e( 'Motion & calm', 'nuvipello-display-tools' ); ?></h3></summary>
                    <?php lbab_toggle( 'motion', __( 'Reduce animations', 'nuvipello-display-tools' ), __( 'Reduces CSS animations and transitions. Third-party videos may still need to be paused separately.', 'nuvipello-display-tools' ), 'pause' ); ?>
                    <?php lbab_toggle( 'calm', __( 'Calm view', 'nuvipello-display-tools' ), __( 'Softens some colours and reduces animations. Decorative elements marked by the theme can also be hidden. It cannot stop every third-party slider or video.', 'nuvipello-display-tools' ), 'leaf' ); ?>
                </details>
                </div>
                <div class="lbab-group" role="group" aria-labelledby="lbab-group-move">
                    <p class="lbab-group-title" id="lbab-group-move"><?php esc_html_e( 'Move and remember', 'nuvipello-display-tools' ); ?></p>
                <details class="lbab-section lbab-fold lbab-nav-section">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-nav"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'list' ), lbab_svg_allowed_html() ); ?></span><?php esc_html_e( 'Page navigator', 'nuvipello-display-tools' ); ?></h3></summary>
                    <p class="lbab-explainer"><?php esc_html_e( 'Jump straight to a heading, link or area of this page.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-nav-tabs" role="group" aria-label="<?php esc_attr_e( 'List type', 'nuvipello-display-tools' ); ?>">
                        <button type="button" data-lbab-nav="headings" aria-pressed="false"><?php esc_html_e( 'Headings', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-nav="links" aria-pressed="false"><?php esc_html_e( 'Links', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-nav="landmarks" aria-pressed="false"><?php esc_html_e( 'Areas', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-nav="images" aria-pressed="false"><?php esc_html_e( 'Images', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <div class="lbab-nav-box" id="lbab-nav-box" hidden>
                        <label class="lbab-nav-filter-label" for="lbab-nav-filter"><?php esc_html_e( 'Filter the list', 'nuvipello-display-tools' ); ?></label>
                        <input type="search" id="lbab-nav-filter" class="lbab-nav-filter" autocomplete="off" />
                        <ul class="lbab-nav-list" id="lbab-nav-list"></ul>
                    </div>
                    <p id="lbab-nav-status" class="lbab-preset-status" role="status" aria-live="polite"></p>
                </details>
                <details class="lbab-section lbab-fold lbab-notes-section">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-notes"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'note' ), lbab_svg_allowed_html() ); ?></span><?php esc_html_e( 'My notes', 'nuvipello-display-tools' ); ?> <span class="lbab-notes-count" id="lbab-notes-count"></span></h3></summary>
                    <p class="lbab-explainer"><?php esc_html_e( 'Select text on the page, then press "Add selected text" (or Alt + Shift + N). Each one becomes a sticky note you can edit. Notes are saved only in this browser. This plugin does not send them anywhere.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-notes-actions">
                        <button type="button" class="lbab-control lbab-notes-primary" data-lbab-action="note-add"><?php echo wp_kses( lbab_icon( 'note' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Add selected text', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" class="lbab-control" data-lbab-action="note-new"><?php esc_html_e( 'New note', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <ul id="lbab-notes-list" class="lbab-notes-list" aria-label="<?php esc_attr_e( 'My notes', 'nuvipello-display-tools' ); ?>"></ul>
                    <p id="lbab-notes-empty" class="lbab-explainer"><?php esc_html_e( 'No notes yet.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label"><?php esc_html_e( 'Save or copy all notes', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-notes-actions">
                        <button type="button" class="lbab-control" data-lbab-action="note-copy"><?php esc_html_e( 'Copy all', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" class="lbab-control" data-lbab-action="note-txt"><?php esc_html_e( 'Notepad (.txt)', 'nuvipello-display-tools' ); ?></button>
                        <!-- Optional export providers register their own capabilities in JavaScript. -->
                    </div>
                    <button type="button" class="lbab-control lbab-note-clear" data-lbab-action="note-clear" id="lbab-note-clear"><?php esc_html_e( 'Clear all notes', 'nuvipello-display-tools' ); ?></button>
                    <p id="lbab-notes-status" class="lbab-preset-status" role="status" aria-live="polite"></p>
                </details>
                </div>
                <div class="lbab-group" role="group" aria-labelledby="lbab-group-panel">
                    <p class="lbab-group-title" id="lbab-group-panel"><?php esc_html_e( 'Panel', 'nuvipello-display-tools' ); ?></p>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-appearance"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'moon' ), lbab_svg_allowed_html() ); ?></span><?php esc_html_e( 'Panel appearance', 'nuvipello-display-tools' ); ?></h3></summary>
                    <div class="lbab-theme-row" role="group" aria-label="<?php esc_attr_e( 'Panel appearance', 'nuvipello-display-tools' ); ?>">
                        <button type="button" data-lbab-theme="auto" aria-pressed="true"><?php esc_html_e( 'Auto', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-theme="light" aria-pressed="false"><?php esc_html_e( 'Light', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-theme="dark" aria-pressed="false"><?php esc_html_e( 'Dark', 'nuvipello-display-tools' ); ?></button>
                    </div>
                    <p class="lbab-explainer"><?php esc_html_e( 'Changes this tools panel only. It does not change the website theme.', 'nuvipello-display-tools' ); ?></p>
                </details>
                <details class="lbab-section lbab-fold">
                    <summary class="lbab-fold-head"><h3 class="lbab-section-title" id="lbab-section-position"><span class="lbab-section-icon"><?php echo wp_kses( lbab_icon( 'left' ), lbab_svg_allowed_html() );  ?></span><?php esc_html_e( 'Bubble position', 'nuvipello-display-tools' ); ?></h3></summary>
                    <div class="lbab-position-row">
                        <button type="button" class="lbab-control" data-lbab-action="left"><?php echo wp_kses( lbab_icon( 'left' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Left', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" class="lbab-control" data-lbab-action="right"><?php esc_html_e( 'Right', 'nuvipello-display-tools' ); ?> <?php echo wp_kses( lbab_icon( 'right' ), lbab_svg_allowed_html() ); ?></button>
                    </div>
                    <p class="lbab-explainer"><?php esc_html_e( 'Or drag the bubble anywhere on screen.', 'nuvipello-display-tools' ); ?></p>
                    <div class="lbab-field-label lbab-vertical-label"><?php esc_html_e( 'Vertical position', 'nuvipello-display-tools' ); ?></div>
                    <div class="lbab-vertical-row" role="group" aria-label="<?php esc_attr_e( 'Vertical position', 'nuvipello-display-tools' ); ?>">
                        <button type="button" data-lbab-action="top"><?php esc_html_e( 'Top', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-action="middle"><?php esc_html_e( 'Middle', 'nuvipello-display-tools' ); ?></button>
                        <button type="button" data-lbab-action="bottom"><?php esc_html_e( 'Bottom', 'nuvipello-display-tools' ); ?></button>
                    </div>
                </details>
                </div>
                </div>
            </div>
            <footer class="lbab-panel-footer">
                <div id="lbab-equity-safety" hidden>
                  <button type="button" data-equity-undo disabled><?php esc_html_e('Undo last change','nuvipello-display-tools'); ?></button>
                  <button type="button" data-equity-pause aria-pressed="false"><?php esc_html_e('Pause on this site','nuvipello-display-tools'); ?></button>
                  <span id="lbab-equity-status" role="status" aria-live="polite"></span>
                </div>
                <button type="button" class="lbab-reset" data-lbab-action="reset"><?php echo wp_kses( lbab_icon( 'reset' ), lbab_svg_allowed_html() ); ?> <?php esc_html_e( 'Reset to defaults', 'nuvipello-display-tools' ); ?></button>
                <p class="lbab-help"><?php esc_html_e( 'Drag the bubble with a mouse or touch. Keyboard shortcut: Alt + Shift + D opens or closes this panel.', 'nuvipello-display-tools' ); ?></p>
                <?php $lbab_statement = lbab_options()['statement_url']; if ( $lbab_statement ) : ?>
                <p class="lbab-statement"><a href="<?php echo esc_url( $lbab_statement ); ?>"><?php esc_html_e( 'Accessibility statement', 'nuvipello-display-tools' ); ?></a></p>
                <?php endif; ?>
            </footer>
        </div>
        <button type="button" class="lbab-selection-read" id="lbab-selection-read" hidden><?php echo wp_kses( lbab_icon( 'volume' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Read selected text', 'nuvipello-display-tools' ); ?></span></button>
        <button type="button" class="lbab-selection-read lbab-selection-note" id="lbab-selection-note" hidden><?php echo wp_kses( lbab_icon( 'note' ), lbab_svg_allowed_html() ); ?> <span><?php esc_html_e( 'Add to notes', 'nuvipello-display-tools' ); ?></span></button>
        <div class="lbab-image-card" id="lbab-image-card" role="dialog" aria-modal="false" aria-labelledby="lbab-image-card-title" tabindex="-1" hidden>
            <div class="lbab-image-card-head">
                <h3 id="lbab-image-card-title"><?php esc_html_e( 'About this image', 'nuvipello-display-tools' ); ?></h3>
                <button type="button" class="lbab-image-close" data-lbab-action="image-close" aria-label="<?php esc_attr_e( 'Close', 'nuvipello-display-tools' ); ?>">&times;</button>
            </div>
            <img id="lbab-image-thumb" class="lbab-image-thumb" alt="" hidden>
            <dl id="lbab-image-facts" class="lbab-image-facts"></dl>
            <p class="lbab-image-note"><?php esc_html_e( 'This is only what the page itself says about the image. It cannot see the picture, so it can be incomplete or wrong.', 'nuvipello-display-tools' ); ?></p>
            <div class="lbab-image-actions">
                <button type="button" class="lbab-control" data-lbab-action="image-read"><?php esc_html_e( 'Read aloud', 'nuvipello-display-tools' ); ?></button>
                <button type="button" class="lbab-control" data-lbab-action="image-note"><?php esc_html_e( 'Add to notes', 'nuvipello-display-tools' ); ?></button>
            </div>
        </div>
        <div class="lbab-toast" id="lbab-toast" role="status" aria-live="polite" hidden></div>
        <div class="lbab-edge-glow" id="lbab-edge-glow" aria-hidden="true"></div>
        <div class="lbab-sound-alert" id="lbab-sound-alert" role="status" hidden>
            <?php echo wp_kses( lbab_icon( 'sound' ), lbab_svg_allowed_html() ); ?>
            <span id="lbab-sound-alert-text"><?php esc_html_e( 'Media is playing with sound enabled.', 'nuvipello-display-tools' ); ?></span>
            <button type="button" data-lbab-action="sound-mute"><?php esc_html_e( 'Mute', 'nuvipello-display-tools' ); ?></button>
            <button type="button" data-lbab-action="sound-dismiss" aria-label="<?php esc_attr_e( 'Dismiss', 'nuvipello-display-tools' ); ?>">&times;</button>
        </div>
    </div>
    <div id="lbab-reading-guide" class="lbab-reading-guide" aria-hidden="true" hidden></div>
    <div id="lbab-reading-mask" class="lbab-reading-mask" aria-hidden="true" hidden><div class="lbab-mask-top"></div><div class="lbab-mask-bottom"></div></div>
    <div id="lbab-magnifier" class="lbab-magnifier" aria-hidden="true" hidden></div>
    <svg class="lbab-filters" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">
        <filter id="lbab-cf-prot"><feColorMatrix type="matrix" values="1.0000 0.0000 0.0000 0 0 0.4789 0.4769 0.0442 0 0 0.5973 -0.6887 1.0914 0 0 0 0 0 1 0"/></filter>
        <filter id="lbab-cf-deut"><feColorMatrix type="matrix" values="1.0000 0.0000 0.0000 0 0 0.1628 0.7250 0.1122 0 0 0.4547 -0.6454 1.1907 0 0 0 0 0 1 0"/></filter>
        <filter id="lbab-cf-trit"><feColorMatrix type="matrix" values="0.7412 -0.4072 0.6660 0 0 0.0751 0.5852 0.3397 0 0 0.0000 0.0000 1.0000 0 0 0 0 0 1 0"/></filter>
    </svg>
    <?php
}
add_action('wp_footer','lbab_render_front',20);

