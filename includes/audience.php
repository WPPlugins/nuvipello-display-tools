<?php
/** Visitor-selected presentation, not an inferred age or disability. */
if (!defined('ABSPATH')) exit;
/** The four built-in experiences compose free visitor tools. Add-ons may supply extra cards. */
function lbab_audience_catalog() {
    return array(
        'kids'=>array('name'=>__('Visual Guide','nuvipello-display-tools'),'title'=>__('Visual Explorer','nuvipello-display-tools'),'description'=>__('Read, listen and discover with big, simple controls.','nuvipello-display-tools')),
        'young'=>array('name'=>__('Study Focus','nuvipello-display-tools'),'title'=>__('Study Focus','nuvipello-display-tools'),'description'=>__('Learn words, practise and organise your studies.','nuvipello-display-tools')),
        'adult'=>array('name'=>__('Full Workspace','nuvipello-display-tools'),'title'=>__('Full Workspace','nuvipello-display-tools'),'description'=>__('Reading, vocabulary and productivity tools.','nuvipello-display-tools')),
        'easy'=>array('name'=>__('Easy Access','nuvipello-display-tools'),'title'=>__('Easy Access','nuvipello-display-tools'),'description'=>__('Clear controls and a simpler way to navigate.','nuvipello-display-tools')),
    );
}
function lbab_audience_config() {
    $free=array('enabled'=>array('kids','young','adult','easy'),'default'=>'adult','switch'=>true,'sector'=>'general');
    // The base experiences are not premium. An add-on may supply site-owner recommendations.
    $raw=apply_filters('lbab_audience_config',$free);
    if(!is_array($raw))$raw=$free;
    $allowed=array_keys(lbab_audience_catalog());
    $enabled=array_values(array_intersect($allowed,array_filter(is_array($raw['enabled']??null)?$raw['enabled']:array(),'is_string')));
    if(!$enabled)$enabled=array('adult');
    $default=in_array($raw['default']??'', $enabled,true)?$raw['default']:$enabled[0];
    $preview='';
    /*
     * Read-only presentation preview inside the Visitor Test Centre (Display Tools Pro). Nothing is saved. It applies
     * only to an administrator who opened the Test Centre link, whose nonce (action "dtp_visitor_lab") is checked
     * again here, and only to one of the allowed audience keys.
     */
    if ( defined( 'DTP_VISITOR_LAB' ) && DTP_VISITOR_LAB && isset( $_GET['dtp_lab_nonce'], $_GET['dtp_lab_audience'] ) && current_user_can( 'manage_options' ) && wp_verify_nonce( sanitize_text_field( wp_unslash( $_GET['dtp_lab_nonce'] ) ), 'dtp_visitor_lab' ) ) {
        $requested = sanitize_key( wp_unslash( $_GET['dtp_lab_audience'] ) );
        if ( in_array( $requested, $allowed, true ) ) {
            $preview = $requested; $enabled = $allowed; $default = $preview;
        }
    }
    return array('enabled'=>$enabled,'default'=>$default,'switch'=>!empty($raw['switch'])||$preview!=='','sector'=>is_string($raw['sector']??null)?$raw['sector']:'general','preview'=>$preview);
}
function lbab_audience_cards($id,$dictionary_data,$sector,$variants) {
    $reader=lbab_reader_visible();
    $modes=$reader?apply_filters('lbab_reader_modes',array('kids'=>'Visual Guide','dyslexia'=>'Reading Comfort','focus'=>'Focus')):array();
    $learning=!empty($dictionary_data['pro']); // Learning extensions supply their own content and runtime.
    $dictionary=array('dictionary',__('Explore words','nuvipello-display-tools'),'book','tab','dictionary');
    $listen=array('listen',__('Read aloud','nuvipello-display-tools'),'volume','detail','lbab-speech');
    $notes=array('notes',__('My notes','nuvipello-display-tools'),'note','detail','lbab-section-notes');
    $nav=array('nav',__('Page navigator','nuvipello-display-tools'),'list','detail','lbab-section-nav');
    $text=array('text',__('Text size & spacing','nuvipello-display-tools'),'font','detail','lbab-section-reading');
    $visual=array('visual',__('Contrast & colours','nuvipello-display-tools'),'contrast','detail','lbab-section-visual');
    $profiles=array('profiles',__('All Smart Profiles','nuvipello-display-tools'),'eye','tab','profiles');
    $read=function($mode,$title,$icon)use($modes){return isset($modes[$mode])?array($mode,$title,$icon,'reader',$mode):null;};
    $flash=$learning?array('flash',__('Flashcards','nuvipello-display-tools'),'book','practice','flash'):null;
    $match=$learning?array('match',__('Play & Match','nuvipello-display-tools'),'palette','practice','match'):null;
    switch($id){
      case 'kids':$cards=array($read('kids',__('Read with pictures','nuvipello-display-tools'),'book'),$dictionary,$match,$listen,$flash,$nav);break;
      case 'young':$cards=array($read('study',__('Study Workspace','nuvipello-display-tools'),'note'),$flash,$dictionary,$notes,$read('focus',__('Focus Reader','nuvipello-display-tools'),'mask'),$listen);break;
      case 'easy':$cards=array($listen,$text,$visual,$nav,$read('dyslexia',__('Reading support','nuvipello-display-tools'),'book'),$profiles);break;
      default:$cards=array($read('focus',__('Focus Reader','nuvipello-display-tools'),'mask'),$read('study',__('Study Workspace','nuvipello-display-tools'),'note'),$dictionary,$notes,$read('dyslexia',__('Reading Studio','nuvipello-display-tools'),'book'),$listen,$nav);break;
    }
    if($reader){
        if($id==='kids' && in_array('kids',$variants,true))array_unshift($cards,array('kids-version',__('Visual Guide version of this page','nuvipello-display-tools'),'book','variant','kids'));
        if($id==='easy' && in_array('easy',$variants,true))array_unshift($cards,array('easy-read',__('Easy Read version','nuvipello-display-tools'),'book','variant','easy'));
        if($id==='easy' && in_array('visual',$variants,true))$cards[]=array('visual-guide',__('Visual Guide','nuvipello-display-tools'),'image','variant','visual');
    }
    if($learning && in_array($id,array('adult','young','easy'),true)){
        $recommended=array('education'=>'academic','universities'=>'academic','schools'=>'young','business'=>'business','ecommerce'=>'business','healthcare'=>'healthcare');
        $key=$recommended[$sector]??'';
        $names=array('academic'=>__('Academic vocabulary','nuvipello-display-tools'),'business'=>__('Business vocabulary','nuvipello-display-tools'),'healthcare'=>__('Healthcare vocabulary','nuvipello-display-tools'),'young'=>__('School vocabulary','nuvipello-display-tools'));
        if(isset($names[$key]))foreach($dictionary_data['rows'] as $r){if(in_array($key,$r['collections']??array(),true)){array_unshift($cards,array('sector-words',$names[$key],'book','collection',$key));break;}}
    }
    return array_values(array_filter($cards));
}
function lbab_render_audience() {
    $cfg=lbab_audience_config();$catalog=lbab_audience_catalog();
    $dictionary_data=lbab_dictionary_data();
    $variants=apply_filters('lbab_audience_variants',array());
    $variants=is_array($variants)?array_values(array_intersect(array('kids','easy','visual'),array_filter($variants,'is_string'))):array();
    ?>
    <section class="lbab-audience" aria-label="<?php esc_attr_e('Visitor experience','nuvipello-display-tools'); ?>">
      <?php if($cfg['switch']&&count($cfg['enabled'])>1): ?>
      <p class="lbab-audience-label" id="lbab-audience-label"><?php esc_html_e('Choose your experience','nuvipello-display-tools'); ?></p>
      <div class="lbab-audience-choices" role="group" aria-labelledby="lbab-audience-label">
      <?php foreach($cfg['enabled'] as $id): ?><button type="button" class="lbab-control" data-lbab-audience="<?php echo esc_attr($id); ?>" aria-pressed="<?php echo $id===$cfg['default']?'true':'false'; ?>"><?php echo esc_html($catalog[$id]['name']); ?></button><?php endforeach; ?>
      </div>
      <?php endif; ?>
      <?php foreach($cfg['enabled'] as $id): ?>
      <section class="lbab-audience-home" data-lbab-audience-home="<?php echo esc_attr($id); ?>" <?php echo $id!==$cfg['default']?'hidden':''; ?>>
        <h3><?php echo esc_html($catalog[$id]['title']); ?></h3><p><?php echo esc_html($catalog[$id]['description']); ?></p>
        <div class="lbab-audience-grid">
        <?php foreach(lbab_audience_cards($id,$dictionary_data,$cfg['sector'],$variants) as $c): ?>
          <button type="button" class="lbab-audience-card" data-lbab-audience-launch="<?php echo esc_attr($c[3]); ?>" data-lbab-audience-target="<?php echo esc_attr($c[4]); ?>"><?php echo wp_kses( lbab_icon( $c[2] ), lbab_svg_allowed_html() );  ?><span><?php echo esc_html($c[1]); ?></span></button>
        <?php endforeach; ?>
        </div>
      </section>
      <?php endforeach; ?>
      <button type="button" class="lbab-control lbab-audience-access" data-lbab-tab="profiles"><?php esc_html_e('Accessibility & Smart Profiles','nuvipello-display-tools'); ?></button>
      <button type="button" class="lbab-control lbab-audience-access" data-lbab-tab="tools"><?php esc_html_e('All display tools','nuvipello-display-tools'); ?></button>
      <p class="lbab-explainer"><?php esc_html_e('Changing experience does not reset your reading or accessibility preferences.','nuvipello-display-tools'); ?></p>
    </section>
    <?php
}
