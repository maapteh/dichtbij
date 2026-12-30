import type { CallTranslations } from '../../types.js';

export const nlCall: CallTranslations = {
  pageTitle: (recipientName) => `Videogesprek met ${recipientName}`,
  waiting: (recipientName) => `Wachten tot ${recipientName} opneemt...`,
  connected: (recipientName) => `Verbonden met ${recipientName}`,
  ended: 'Gesprek beëindigd. Je kunt dit tabblad sluiten.',
  mute: 'Dempen',
  unmute: 'Geluid aan',
  camOff: 'Camera uit',
  camOn: 'Camera aan',
  captionsOn: 'Ondertiteling aan',
  captionsOff: 'Ondertiteling uit',
  captionsLoading: 'Lokale ondertiteling laden',
  captionsError: 'Lokale ondertiteling kon niet worden gestart.',
  captionsUnsupported: 'Live ondertiteling wordt niet ondersteund in deze browser.',
  hangup: 'Ophangen',
  permissionError: 'Geef toegang tot camera en microfoon om te videobellen.',
  kiosk: {
    answer: 'Opnemen',
    decline: 'Afwijzen',
    hangup: 'Ophangen',
    camOn: 'Mijn beeld aan',
    camOff: 'Mijn beeld uit',
    calling: (callerName) => `${callerName} belt...`,
    tapToAnswerHint: 'Tik op de groene knop om te praten.',
  },
};
