import type { LocaleBundle } from '../../types.js';
import { enAdmin } from './admin.js';
import { enCall } from './call.js';
import { enDisplay } from './display.js';
import { enTelegram } from './telegram.js';

export const enLocale: LocaleBundle = {
  display: enDisplay,
  admin: enAdmin,
  call: enCall,
  telegram: enTelegram,
};
