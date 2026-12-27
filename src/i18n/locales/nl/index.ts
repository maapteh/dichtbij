import type { LocaleBundle } from '../../types.js';
import { nlAdmin } from './admin.js';
import { nlCall } from './call.js';
import { nlDisplay } from './display.js';
import { nlTelegram } from './telegram.js';

export const nlLocale: LocaleBundle = {
  display: nlDisplay,
  admin: nlAdmin,
  call: nlCall,
  telegram: nlTelegram,
};
