import type { CallTranslations } from '../../types.js';

export const enCall: CallTranslations = {
  pageTitle: (recipientName) => `Video call with ${recipientName}`,
  waiting: (recipientName) => `Waiting for ${recipientName} to answer...`,
  connected: (recipientName) => `Connected with ${recipientName}`,
  ended: 'Call ended. You can close this tab.',
  mute: 'Mute',
  unmute: 'Unmute',
  camOff: 'Camera off',
  camOn: 'Camera on',
  hangup: 'Hang up',
  permissionError: 'Please allow camera and microphone access to start the video call.',
  kiosk: {
    answer: 'Answer',
    decline: 'Decline',
    hangup: 'Hang up',
    calling: (callerName) => `${callerName} is calling...`,
    tapToAnswerHint: 'Tap the green button to talk.',
  },
};
