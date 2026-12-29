export type LocaleCode = string;

export interface LanguageOption {
  code: string;
  nativeName: string;
  latinName: string;
}

export interface CityLocaleBundle {
  settlements: Record<string, string>;
  districts: Record<string, string>;
}

export type UiKey =
  | 'app.title'
  | 'lang.search_placeholder'
  | 'hud.joy'
  | 'hud.back_to_map'
  | 'hud.freeze_time'
  | 'hud.resume_time'
  | 'hud.reset_btn'
  | 'hud.reset_title'
  | 'hud.reset_confirm_desc'
  | 'hud.reset_confirm_btn'
  | 'hud.cancel'
  | 'guide.btn_title'
  | 'guide.title'
  | 'guide.step1_title'
  | 'guide.step1_desc'
  | 'guide.step2_title'
  | 'guide.step2_desc'
  | 'guide.step3_title'
  | 'guide.step3_desc'
  | 'guide.step4_title'
  | 'guide.step4_desc'
  | 'guide.got_it'
  | 'map.select_prompt_title'
  | 'map.select_prompt_desc'
  | 'map.unselected_title'
  | 'map.unselected_desc'
  | 'map.local_time_info'
  | 'map.enter_city'
  | 'map.assign_auto'
  | 'workshop.title'
  | 'workshop.buy_mortar'
  | 'workshop.quick_fuse'
  | 'research.title'
  | 'research.joy_resonance'
  | 'research.joy_resonance.desc'
  | 'research.full_coverage_boost'
  | 'research.full_coverage_boost.desc'
  | 'research.emotion_afterglow'
  | 'research.emotion_afterglow.desc'
  | 'weather.clear'
  | 'weather.cloudy'
  | 'weather.blizzard'
  | 'weather.thunderstorm'
  | 'scene.effects'
  | 'scene.light'
  | 'scene.weather'
  | 'scene.variety'
  | 'scene.launch'
  | 'scene.reloading'
  | 'popup.storm'
  | 'popup.select_district'
  | 'shell.spherical_burst'
  | 'shell.chrysanthemum'
  | 'shell.saturn_ring'
  | 'shell.palm_tree'
  | 'shell.comet_sphere'
  | 'shell.ring_bouquet'
  | 'shell.weeping_willow'
  | 'shell.strobe_finale'
  | 'trail.color_stream'
  | 'trail.color_stream.desc'
  | 'trail.sparkle_flash'
  | 'trail.sparkle_flash.desc'
  | 'trail.dna_helix'
  | 'trail.dna_helix.desc';
