<?php
if (!defined('ABSPATH')) exit;

/** English starter vocabulary is always included, independently of the Pro add-on. */
function lbab_english_dictionary() {
    $p = json_decode(file_get_contents(__DIR__.'/../assets/language-packs/en.json'),true);
    $rows=array();
    foreach ($p['entries'] as $e) {
        $rows[]=array('concept'=>$e['concept'],'t'=>$e['term'],'d'=>$e['definition'],'f'=>$e['forms'],'e'=>$e['example'],'c'=>$e['category'],'l'=>'en','collections'=>array('general','kids'),'i'=>LBAB_URL.'assets/vocabulary/'.$e['concept'].'.png');
    }
    return $rows;
}
function lbab_dictionary_data() {
    $data=array('rows'=>lbab_english_dictionary(),'pro'=>false,'languages'=>array('en'=>'English'));
    // Installed extensions provide and authorize their own additional dictionary data.
    return apply_filters('lbab_dictionary_data',$data);
}
function lbab_dictionary_enqueue() {
    wp_enqueue_style('lbab-dictionary',LBAB_URL.'assets/css/dictionary.css',array('lbab-widget'),LBAB_VERSION);
    wp_enqueue_script('lbab-dictionary',LBAB_URL.'assets/js/dictionary.js',array('lbab-widget'),LBAB_VERSION,array('strategy'=>'defer','in_footer'=>true));
    wp_add_inline_script('lbab-dictionary','window.LBAB_DICTIONARY = '.wp_json_encode(lbab_dictionary_data(),JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT).';','before');
}
function lbab_render_dictionary() {
    ?>
    <details class="lbab-section lbab-fold" id="lbab-dictionary" open>
        <summary class="lbab-fold-head"><h3 class="lbab-section-title"><?php esc_html_e('Visual dictionary','nuvipello-display-tools'); ?></h3></summary>
        <p class="lbab-explainer"><?php esc_html_e('Explore illustrated words and hear them using the browser voice. Online voices may process spoken text outside your device.','nuvipello-display-tools'); ?></p>
        <div data-ld-pro-controls></div>
        <label for="lbab-dict-collection"><?php esc_html_e('Vocabulary collection','nuvipello-display-tools'); ?></label>
        <select id="lbab-dict-collection"><option value=""><?php esc_html_e('All words','nuvipello-display-tools'); ?></option><option value="illustrated"><?php esc_html_e('Illustrated words','nuvipello-display-tools'); ?></option></select>
        <span data-ld-collections hidden data-general="<?php esc_attr_e('General vocabulary','nuvipello-display-tools'); ?>" data-kids="<?php esc_attr_e('Picture vocabulary','nuvipello-display-tools'); ?>" data-young="<?php esc_attr_e('School vocabulary','nuvipello-display-tools'); ?>" data-adult="<?php esc_attr_e('General reading vocabulary','nuvipello-display-tools'); ?>" data-easy="<?php esc_attr_e('Simple vocabulary','nuvipello-display-tools'); ?>" data-academic="<?php esc_attr_e('Academic vocabulary','nuvipello-display-tools'); ?>" data-business="<?php esc_attr_e('Business vocabulary','nuvipello-display-tools'); ?>" data-healthcare="<?php esc_attr_e('Healthcare vocabulary','nuvipello-display-tools'); ?>"></span>
        <label for="lbab-dict-search"><?php esc_html_e('Search words','nuvipello-display-tools'); ?></label>
        <input id="lbab-dict-search" type="search" autocomplete="off" placeholder="<?php esc_attr_e('Search words','nuvipello-display-tools'); ?>">
        <label for="lbab-dict-cat"><?php esc_html_e('Category','nuvipello-display-tools'); ?></label>
        <select id="lbab-dict-cat"><option value=""><?php esc_html_e('All','nuvipello-display-tools'); ?></option></select>
        <div data-ld-results class="lbab-dict-results"></div>
        <button type="button" data-ld-more class="lbab-control" hidden><?php esc_html_e('Show more','nuvipello-display-tools'); ?></button>
        <section data-ld-card class="lbab-dict-card" hidden aria-live="polite"></section>
        <p data-ld-status role="status" aria-live="polite"></p>
        <div data-ld-pro-extra></div>
        <span data-ld-text hidden data-hear="<?php esc_attr_e('Hear word','nuvipello-display-tools'); ?>" data-meaning="<?php esc_attr_e('Hear meaning','nuvipello-display-tools'); ?>" data-none="<?php esc_attr_e('No matching words.','nuvipello-display-tools'); ?>" data-all="<?php esc_attr_e('All','nuvipello-display-tools'); ?>" data-no-speech="<?php esc_attr_e('Your browser cannot read aloud.','nuvipello-display-tools'); ?>"></span>
    </details>
    <?php
}
