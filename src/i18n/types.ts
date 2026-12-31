export interface DisplayTranslations {
  locale: string;
  partsOfDay: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  greetings: {
    morning: string;
    afternoon: string;
    evening: string;
    night: string;
  };
  sections: {
    mealsTitle: string;
    activitiesTitle: string;
    remindersTitle: string;
    visitsTitle: string;
    messagesTitle: string;
  };
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
    nextBadge: string;
    tonightBadge: string;
    nowBadge: string;
    tomorrowBadge: string;
    todayAt: string;
    tomorrowAt: string;
    empty: string;
  };
  visits: {
    emptyToday: string;
    nextVisitPrefix: string;
    todayAt: string;
    tomorrowAt: string;
    withNote: string;
  };
  messages: {
    fromPrefix: string;
    empty: string;
  };
  status: {
    offlineBanner: string;
    updatedAt: string;
  };
  nightCard: {
    badge: string;
    defaultTitle: string;
    defaultDescription: string;
  };
  weekdays: string[];
  months: string[];
  relative: {
    today: string;
    tomorrow: string;
  };
}

/** Backwards-compatible alias for display translations. */
export type Translations = DisplayTranslations;

export interface AdminUiStrings {
  meta: {
    pageTitle: string;
    description: string;
    skipToActions: string;
  };
  header: {
    title: string;
    sub: string;
    connected: string;
    notConfigured: string;
    nightMode: string;
    dayMode: string;
    openKiosk: string;
    einkWeb: string;
    einkPng: string;
    opensInNewWindow: string;
    languageGroupLabel: string;
    quickActionsLabel: string;
  };
  preview: {
    heading: string;
    refresh: string;
    tabEink: string;
    tabTablet: string;
    einkHint: string;
  };
  nav: {
    optionsTitle: string;
    optionsSub: string;
    backToAll: string;
    countActive: string;
    countPlanned: string;
    countSaved: string;
    msgTitle: string;
    msgDesc: string;
    visitTitle: string;
    visitDesc: string;
    actTitle: string;
    actDesc: string;
    menuTitle: string;
    menuDesc: string;
    settingsTitle: string;
    settingsDesc: string;
  };
  common: {
    date: string;
    time: string;
    orDivider: string;
    saveChanges: string;
    cancelEdit: string;
    edit: string;
    remove: string;
  };
  messages: {
    yourName: string;
    senderPlaceholder: string;
    label: string;
    placeholder: string;
    previewAi: string;
    simplifyShow: string;
    showExact: string;
  };
  visits: {
    visitorName: string;
    visitorPlaceholder: string;
    relationship: string;
    relPlaceholder: string;
    calmNote: string;
    notePlaceholder: string;
    addVisit: string;
  };
  activities: {
    description: string;
    title: string;
    placeholder: string;
    location: string;
    locPlaceholder: string;
    singleDate: string;
    startTime: string;
    endTime: string;
    repeatWeekly: string;
    addActivity: string;
    everyPrefix: string;
    dayNames: string[];
  };
  reminders: {
    navTitle: string;
    navDesc: string;
    description: string;
    modeLabel: string;
    modeOff: string;
    modeReadonly: string;
    modeCheckable: string;
    titleLabel: string;
    titlePlaceholder: string;
    singleDate: string;
    timeLabel: string;
    repeatWeekly: string;
    addReminder: string;
    empty: string;
    validation: string;
    completedToday: string;
  };
  nightCard: {
    navTitle: string;
    navDesc: string;
    description: string;
    enabledLabel: string;
    off: string;
    on: string;
    titleLabel: string;
    titlePlaceholder: string;
    descLabel: string;
    descPlaceholder: string;
    saveBtn: string;
    saved: string;
  };
  meals: {
    scanPhotoTitle: string;
    scanPhotoDesc: string;
    menuPhotoLabel: string;
    extractBtn: string;
    manualMealTitle: string;
    mealType: string;
    breakfast: string;
    lunch: string;
    dinner: string;
    snack: string;
    dish: string;
    dishPlaceholder: string;
    dessert: string;
    dessertPlaceholder: string;
    saveMeal: string;
  };
  settings: {
    recipientName: string;
    displayLanguage: string;
    skinLabel: string;
    skinDefault: string;
    skinWarm: string;
    skinCalm: string;
    displayThemeLabel: string;
    displayThemeAuto: string;
    displayThemeDay: string;
    displayThemeNight: string;
    displayTextSizeLabel: string;
    displayTextSizeSmall: string;
    displayTextSizeNormal: string;
    displayTextSizeLarge: string;
    displayTextSizeXlarge: string;
    refreshIntervalLabel: string;
    refreshLivePush: string;
    refreshWifiFast: string;
    refreshWifiStandard: string;
    refreshPrepaidSim: string;
    refreshUltraLow: string;
    refreshHints: Record<string, string>;
    nightStartLabel: string;
    nightEndLabel: string;
    defaultDinnerTimeLabel: string;
    videoCallTitle: string;
    videoCallBetaBadge: string;
    videoCallSummary: string;
    videoCallDesc: string;
    videoCallEnabledLabel: string;
    videoCallOff: string;
    videoCallOn: string;
    videoCallCaptionsLabel: string;
    videoCallCaptionsOff: string;
    videoCallCaptionsNl: string;
    videoCallCaptionsEn: string;
    videoCallNightBlocked: string;
    startCallBtn: string;
    endCallBtn: string;
    tabletQrTitle: string;
    tabletQrSummary: string;
    tabletQrDesc: string;
    tabletQrCopyBtn: string;
    tabletQrCopied: string;
    saveSettings: string;
  };
  telegram: {
    aliasesTitle: string;
    aliasesSummary: string;
    aliasesDesc: string;
    userLabel: string;
    userPlaceholder: string;
    displayLabel: string;
    displayPlaceholder: string;
    photoLabel: string;
    choosePhoto: string;
    removePhoto: string;
    uploadingPhoto: string;
    synonymsLabel: string;
    synonymsPlaceholder: string;
    synonymsPrefix: string;
    telegramPrefix: string;
    saveAlias: string;
    aliasSaved: string;
    aliasEmpty: string;
    aliasNoPhotoYet: string;
    aliasValidation: string;
  };
  status: {
    simplifying: string;
    simplifiedPreview: string;
    savedRefreshing: string;
    scanningMenu: string;
    foundMeals: string;
    saveExtracted: string;
    activityValidation: string;
    missingFieldsPrefix: string;
    requestFailed: string;
  };
}

export interface CallTranslations {
  pageTitle: (recipientName: string) => string;
  waiting: (recipientName: string) => string;
  connected: (recipientName: string) => string;
  noAnswer: (recipientName: string) => string;
  ended: string;
  mute: string;
  unmute: string;
  camOff: string;
  camOn: string;
  captionsOn: string;
  captionsOff: string;
  captionsLoading: string;
  captionsError: string;
  captionsUnsupported: string;
  hangup: string;
  closeWindow: string;
  permissionError: string;
  kiosk: {
    answer: string;
    decline: string;
    hangup: string;
    camOn: string;
    camOff: string;
    calling: (callerName: string) => string;
    tapToAnswerHint: string;
  };
}

export interface TelegramBotCommandEntry {
  command: string;
  description: string;
}

export interface TelegramTranslations {
  commands: TelegramBotCommandEntry[];
  shortDays: string[];
  everyDay: string;
  everyPrefix: string;
  help: (recipientName: string) => string;
  screenCaption: (recipientName: string, humanDate: string, timeString: string) => string;
  visitUsage: string;
  visitScheduled: (dateLabel: string, time: string, visitorName: string, note?: string) => string;
  visitsHeader: string;
  visitsEmptyDay: string;
  activityUsage: string;
  activitySaved: (whenLabel: string, startTime: string, endTime: string, title: string) => string;
  activitiesEmpty: string;
  activitiesHeader: string;
  menuPhotoReceived: string;
  menuAiDisabled: string;
  menuNoMealsFound: string;
  menuSaveBtn: string;
  cancelBtn: string;
  menuFoundHeader: (count: number) => string;
  menuEmpty: string;
  menuSavedHeader: string;
  clearEmpty: string;
  clearAllBtn: string;
  clearPrompt: string;
  noteShowBtn: string;
  noteOriginalBtn: string;
  noteFallbackNotice: (recipientName: string) => string;
  notePreviewHeader: (recipientName: string) => string;
  noteOriginalLabel: string;
  callDisabled: string;
  callNightBlocked: (recipientName: string, nightRange: string) => string;
  callOpenBtn: string;
  callEndBtn: string;
  callLinkNote: string;
  callServerNote: (roomUrl: string) => string;
  callRinging: (recipientName: string, callerName: string, linkNote: string) => string;
  callNoneActive: string;
  callEnded: string;
  callbacks: {
    removedToast: string;
    activityRemoved: string;
    messageRemoved: string;
    alreadyHandledToast: string;
    cancelledToast: string;
    messageCancelled: string;
    messageShownToast: string;
    messageShown: (displayText: string, senderName: string) => string;
    callEndedToast: string;
    menuCancelled: string;
    menuSavedToast: string;
    menuSaved: (count: number) => string;
  };
}

export interface LocaleBundle {
  display: DisplayTranslations;
  admin: (recipientName: string) => AdminUiStrings;
  call: CallTranslations;
  telegram: TelegramTranslations;
}
