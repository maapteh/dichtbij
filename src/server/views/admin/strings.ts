import type { SupportedLanguage } from '../../../config.js';

export interface AdminUiStrings {
  pageTitle: string;
  metaDescription: string;
  headerTitle: string;
  headerSub: string;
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
  skipToActions: string;
  refresh: string;
  tabEink: string;
  tabTablet: string;
  previewHeading: string;
  einkHint: string;
  optionsTitle: string;
  optionsSub: string;
  backToAll: string;
  optMsgTitle: string;
  optMsgDesc: string;
  optVisitTitle: string;
  optVisitDesc: string;
  optActTitle: string;
  optActDesc: string;
  optMenuTitle: string;
  optMenuDesc: string;
  optSettingsTitle: string;
  optSettingsDesc: string;
  countActive: string;
  countPlanned: string;
  countSaved: string;
  yourName: string;
  senderPlaceholder: string;
  msgLabel: string;
  msgPlaceholder: string;
  previewAi: string;
  simplifyShow: string;
  showExact: string;
  scanPhotoTitle: string;
  s2Desc: string;
  menuPhotoLabel: string;
  extractBtn: string;
  manualMealTitle: string;
  date: string;
  time: string;
  visitorName: string;
  visitorPlaceholder: string;
  relationship: string;
  relPlaceholder: string;
  calmNote: string;
  notePlaceholder: string;
  addVisit: string;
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
  recipientName: string;
  displayLanguage: string;
  skinLabel: string;
  skinDefault: string;
  skinWarm: string;
  skinCalm: string;
  saveSettings: string;
  tgAliasesTitle: string;
  tgAliasesDesc: string;
  tgUserLabel: string;
  tgUserPlaceholder: string;
  tgDisplayLabel: string;
  tgDisplayPlaceholder: string;
  tgSynonymsLabel: string;
  tgSynonymsPlaceholder: string;
  tgSynonymsPrefix: string;
  saveAlias: string;
  aliasSaved: string;
  aliasEmpty: string;
  aliasNoPhotoYet: string;
  aliasValidation: string;
  s5Desc: string;
  activity: string;
  actPlaceholder: string;
  location: string;
  locPlaceholder: string;
  singleDate: string;
  orDivider: string;
  startTime: string;
  endTime: string;
  repeatWeekly: string;
  addActivity: string;
  saveChanges: string;
  cancelEdit: string;
  edit: string;
  remove: string;
  everyPrefix: string;
  dayNames: string[];
  simplifying: string;
  simplifiedPreview: string;
  savedRefreshing: string;
  scanningMenu: string;
  foundMeals: string;
  saveExtracted: string;
  activityValidation: string;
  requestFailed: string;
}

export function getAdminUiStrings(
  language: SupportedLanguage,
  recipientName: string,
): AdminUiStrings {
  if (language === 'nl') {
    return {
      pageTitle: `Dichtbij — ${recipientName}`,
      metaDescription: `Dichtbij familiebeheer voor ${recipientName}: beheer familieberichten, bezoeken, activiteiten en het weekmenu.`,
      headerTitle: `Dichtbij · ${recipientName}`,
      headerSub: 'Dagelijks oriëntatiedashboard',
      connected: 'verbonden',
      notConfigured: 'niet ingesteld',
      nightMode: '🌙 Nachtmodus',
      dayMode: '☀️ Dagmodus',
      openKiosk: 'Open Tablet',
      einkWeb: 'E-Ink Web',
      einkPng: 'E-Ink PNG',
      opensInNewWindow: 'Opent in nieuw venster',
      languageGroupLabel: 'Taal',
      quickActionsLabel: 'Snelle acties',
      skipToActions: 'Ga direct naar acties',
      refresh: 'Verversen',
      tabEink: 'E-Ink (800×480)',
      tabTablet: 'Tablet',
      previewHeading: 'Live Voorbeeld',
      einkHint: 'E-ink lijsten en Telegram /screen tonen exact deze 800×480 afbeelding.',
      optionsTitle: 'Wat wil je aanpassen?',
      optionsSub: 'Kies een onderdeel — het scherm links werkt direct mee.',
      backToAll: 'Alle opties',
      optMsgTitle: 'Familiebericht',
      optMsgDesc: 'Stuur een rustig bericht (met AI-hulp) of verwijder berichten',
      optVisitTitle: 'Bezoek plannen',
      optVisitDesc: 'Plan wie wanneer langskomt op het scherm',
      optActTitle: 'Activiteiten',
      optActDesc: 'Eenmalige of wekelijks herhalende activiteiten',
      optMenuTitle: 'Eten & Weekmenu',
      optMenuDesc: 'Scan een weekmenu-foto of voeg een maaltijd toe',
      optSettingsTitle: 'Instellingen',
      optSettingsDesc: 'Naam op het scherm, taal en Telegram-weergavenamen',
      countActive: 'actief',
      countPlanned: 'gepland',
      countSaved: 'opgeslagen',
      yourName: 'Jouw naam',
      senderPlaceholder: 'Bijv. Maarten (zoon)',
      msgLabel: `Bericht (schrijf gewoon normaal — AI maakt het rustig en duidelijk voor ${recipientName})`,
      msgPlaceholder:
        'Hoi mam! Drukke dag op werk maar ik kom morgen rond half 3 even langs met lekkere aardbeien!',
      previewAi: 'Voorbeeld met AI',
      simplifyShow: 'Vereenvoudig & toon op scherm',
      showExact: 'Toon originele tekst',
      scanPhotoTitle: 'Weekmenu foto scannen (OCR)',
      s2Desc: 'Upload een foto van een weekmenu om per dag het avondeten uit te lezen.',
      menuPhotoLabel: 'Menufoto (JPG / PNG / WebP)',
      extractBtn: 'Lees menu uit foto',
      manualMealTitle: 'Losse maaltijd toevoegen',
      date: 'Datum',
      time: 'Tijd',
      visitorName: 'Naam bezoeker',
      visitorPlaceholder: 'Bijv. Irene',
      relationship: 'Relatie (optioneel)',
      relPlaceholder: 'Dochter',
      calmNote: 'Korte notitie (optioneel)',
      notePlaceholder: 'Samen koffie drinken in de huiskamer',
      addVisit: 'Bezoek toevoegen',
      mealType: 'Maaltijd',
      breakfast: 'Ontbijt',
      lunch: 'Lunch',
      dinner: 'Avondeten',
      snack: 'Tussendoor',
      dish: 'Gerecht',
      dishPlaceholder: 'Aardappelpuree, sperziebonen en een stukje kip',
      dessert: 'Toetje / extra (optioneel)',
      dessertPlaceholder: 'Vanillevla als toetje',
      saveMeal: 'Maaltijd opslaan',
      recipientName: 'Naam op scherm',
      displayLanguage: 'Taal',
      skinLabel: 'Stijl (thema)',
      skinDefault: 'Dichtbij (standaard)',
      skinWarm: 'Warm',
      skinCalm: 'Kalm',
      saveSettings: 'Instellingen opslaan',
      tgAliasesTitle: 'Telegram-weergavenamen & synoniemen',
      tgAliasesDesc:
        'Koppel een Telegram-gebruiker aan een naam op het scherm en optionele synoniemen (bijv. maapteh → Maarten (zoon), synoniem: Maarten). Berichten en bezoeken vanuit Telegram of /admin met deze namen gebruiken dan automatisch dezelfde naam en lokale Telegram-profielfoto.',
      tgUserLabel: 'Telegram-gebruiker',
      tgUserPlaceholder: 'maapteh',
      tgDisplayLabel: 'Naam op scherm',
      tgDisplayPlaceholder: 'Maarten (zoon)',
      tgSynonymsLabel: 'Synoniemen (optioneel, gescheiden door komma)',
      tgSynonymsPlaceholder: 'Maarten, Pap',
      tgSynonymsPrefix: 'Synoniemen:',
      saveAlias: 'Naam opslaan',
      aliasSaved: 'Weergavenaam opgeslagen!',
      aliasEmpty: 'Nog geen alternatieve namen ingesteld.',
      aliasNoPhotoYet: 'Foto wordt gekoppeld zodra deze gebruiker eenmaal iets in Telegram stuurt',
      aliasValidation: 'Vul zowel de Telegram-gebruiker als de naam op het scherm in.',
      s5Desc:
        'Kies één of meer weekdagen voor een wekelijkse activiteit, of laat weekdagen uit en kies een enkele datum.',
      activity: 'Activiteit',
      actPlaceholder: 'Samen zingen / Fysiotherapie',
      location: 'Locatie (optioneel)',
      locPlaceholder: 'Huiskamer',
      singleDate: 'Enkele datum (als niet herhalend)',
      orDivider: 'of',
      startTime: 'Begintijd',
      endTime: 'Eindtijd',
      repeatWeekly: 'Elke week herhalen (optioneel)',
      addActivity: 'Activiteit toevoegen',
      saveChanges: 'Wijzigingen opslaan',
      cancelEdit: 'Annuleren',
      edit: 'Bewerk',
      remove: 'Verwijder',
      everyPrefix: 'Elke',
      dayNames: ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'],
      simplifying: 'Bezig met vereenvoudigen...',
      simplifiedPreview: 'Vereenvoudigd voorbeeld',
      savedRefreshing: 'Opgeslagen! Voorbeeld wordt ververst...',
      scanningMenu: 'Foto uitlezen met AI...',
      foundMeals: 'maaltijden gevonden',
      saveExtracted: 'Gevonden menu opslaan',
      activityValidation: 'Zorg dat de eindtijd na de begintijd ligt en kies een datum of weekdag.',
      requestFailed: 'Er ging iets mis bij het opslaan. Probeer het opnieuw.',
    };
  }

  return {
    pageTitle: `Dichtbij — ${recipientName}`,
    metaDescription: `Dichtbij family admin panel for ${recipientName}: manage family notes, visits, activities, and the weekly menu.`,
    headerTitle: `Dichtbij · ${recipientName}`,
    headerSub: 'Daily Orientation Dashboard',
    connected: 'connected',
    notConfigured: 'not configured',
    nightMode: '🌙 Night Mode',
    dayMode: '☀️ Day Mode',
    openKiosk: 'Open Tablet',
    einkWeb: 'E-Ink Web',
    einkPng: 'E-Ink PNG',
    opensInNewWindow: 'Opens in new window',
    languageGroupLabel: 'Language',
    quickActionsLabel: 'Quick actions',
    skipToActions: 'Skip to actions',
    refresh: 'Refresh',
    tabEink: 'E-Ink (800×480)',
    tabTablet: 'Tablet',
    previewHeading: 'Live Preview',
    einkHint: 'E-ink frames and Telegram /screen display this exact 800×480 snapshot.',
    optionsTitle: 'What would you like to update?',
    optionsSub: 'Choose an item — the live preview on the left updates immediately.',
    backToAll: 'All options',
    optMsgTitle: 'Family Message',
    optMsgDesc: 'Send a calm note (with AI simplification) or remove notes',
    optVisitTitle: 'Plan a Visit',
    optVisitDesc: 'Schedule who is coming to visit and when',
    optActTitle: 'Activities',
    optActDesc: 'One-off or weekly repeating daily activities',
    optMenuTitle: 'Meals & Weekly Menu',
    optMenuDesc: 'Scan a weekly menu photo or add a meal',
    optSettingsTitle: 'Settings',
    optSettingsDesc: 'Recipient name, language, and Telegram display names',
    countActive: 'active',
    countPlanned: 'planned',
    countSaved: 'saved',
    yourName: 'Your Name',
    senderPlaceholder: 'e.g. Maarten (son)',
    msgLabel: `Message (write naturally — AI will simplify it for ${recipientName})`,
    msgPlaceholder:
      "Hey mom! Super busy at work today but I'll pop by tomorrow around 2pm with fresh tulips!",
    previewAi: 'Preview AI Simplification',
    simplifyShow: 'Simplify & Show on Screen',
    showExact: 'Show Exact Text',
    scanPhotoTitle: 'Scan Weekly Menu Photo (OCR)',
    s2Desc: "Upload a photo of a weekly menu to extract each day's evening dinner.",
    menuPhotoLabel: 'Menu Photo (JPG / PNG / WebP)',
    extractBtn: 'Extract Meals from Photo',
    manualMealTitle: 'Add a Single Meal',
    date: 'Date',
    time: 'Time',
    visitorName: 'Visitor Name',
    visitorPlaceholder: 'e.g. Irene',
    relationship: 'Relationship (optional)',
    relPlaceholder: 'Daughter',
    calmNote: 'Calm Note (optional)',
    notePlaceholder: 'Coffee together in the living room',
    addVisit: 'Add Visit',
    mealType: 'Meal',
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
    dish: 'Dish',
    dishPlaceholder: 'Mashed potatoes, green beans and chicken',
    dessert: 'Dessert / side note (optional)',
    dessertPlaceholder: 'Vanilla custard for dessert',
    saveMeal: 'Save Meal',
    recipientName: 'Recipient Name',
    displayLanguage: 'Display Language',
    skinLabel: 'Theme Skin',
    skinDefault: 'Dichtbij (default)',
    skinWarm: 'Warm',
    skinCalm: 'Calm',
    saveSettings: 'Save Settings',
    tgAliasesTitle: 'Telegram Display Names & Synonyms',
    tgAliasesDesc:
      'Link a Telegram user to a screen name and optional synonyms (e.g. maapteh → Maarten (son), synonym: Maarten). Posts and visits from Telegram or /admin using those names will automatically use this display name and local Telegram profile photo.',
    tgUserLabel: 'Telegram User',
    tgUserPlaceholder: 'maapteh',
    tgDisplayLabel: 'Name on Screen',
    tgDisplayPlaceholder: 'Maarten (son)',
    tgSynonymsLabel: 'Synonyms (optional, comma-separated)',
    tgSynonymsPlaceholder: 'Maarten, Dad',
    tgSynonymsPrefix: 'Synonyms:',
    saveAlias: 'Save Name',
    aliasSaved: 'Display name saved!',
    aliasEmpty: 'No alternative names configured yet.',
    aliasNoPhotoYet: 'Photo syncs once this user sends a Telegram command',
    aliasValidation: 'Please enter both a Telegram user and a display name.',
    s5Desc:
      'Select one or more weekdays for a repeating activity, or leave weekdays unchecked and pick a single date.',
    activity: 'Activity',
    actPlaceholder: 'Singing together / Physio',
    location: 'Location (optional)',
    locPlaceholder: 'Living room',
    singleDate: 'Single Date (if not repeating)',
    orDivider: 'or',
    startTime: 'Start Time',
    endTime: 'End Time',
    repeatWeekly: 'Repeat Every Week (optional)',
    addActivity: 'Add Activity',
    saveChanges: 'Save Changes',
    cancelEdit: 'Cancel Edit',
    edit: 'Edit',
    remove: 'Remove',
    everyPrefix: 'Every',
    dayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    simplifying: 'Simplifying...',
    simplifiedPreview: 'Simplified preview',
    savedRefreshing: 'Saved! Refreshing preview...',
    scanningMenu: 'Scanning menu photo with AI...',
    foundMeals: 'meals found',
    saveExtracted: 'Save Extracted Menu',
    activityValidation:
      'Please make sure End Time is after Start Time and a date or repeat day is chosen.',
    requestFailed: 'Could not save changes. Please try again.',
  };
}
