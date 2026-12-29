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
  | 'hud.joy'
  | 'hud.back_to_map'
  | 'map.select_prompt_title'
  | 'map.select_prompt_desc'
  | 'map.unselected_title'
  | 'map.unselected_desc'
  | 'map.local_time_info'
  | 'map.enter_city'
  | 'map.assign_auto'
  | 'workshop.title'
  | 'workshop.buy_mortar'
  | 'boosts.label'
  | 'boosts.slot_soon'
  | 'weather.clear'
  | 'weather.cloudy'
  | 'weather.blizzard'
  | 'weather.thunderstorm'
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
  | 'shell.weeping_willow'
  | 'shell.strobe_finale';
