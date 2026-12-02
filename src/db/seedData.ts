import type {
  AppSettingsRecord,
  BiblePassage,
  MediaAsset,
  Presentation,
  PresentationTemplate,
  ServicePlaylist,
  SongRecord,
} from '@/types';
import { DEFAULT_SLIDE_STYLE } from '@/engine/slideUtils';
import { createBuiltinMediaAssets } from '@/modules/media/builtinAssets';
import { BUILTIN_TEMPLATES } from '@/modules/templates/builtinTemplates';

export interface SeedBundle {
  playlists: ServicePlaylist[];
  presentations: Presentation[];
  songs: SongRecord[];
  biblePassages: BiblePassage[];
  mediaAssets: MediaAsset[];
  templates: PresentationTemplate[];
  settings: AppSettingsRecord;
}

const WORSHIP_STYLE = {
  ...DEFAULT_SLIDE_STYLE,
  fontSize: 74,
  fontWeight: 600 as const,
  align: 'center' as const,
  verticalAlign: 'middle' as const,
  scrimOpacity: 0.28,
};

const SERMON_STYLE = {
  ...DEFAULT_SLIDE_STYLE,
  fontSize: 58,
  fontWeight: 500 as const,
  align: 'left' as const,
  verticalAlign: 'middle' as const,
  scrimOpacity: 0.34,
};

const SCRIPTURE_STYLE = {
  ...DEFAULT_SLIDE_STYLE,
  fontSize: 56,
  fontWeight: 500 as const,
  align: 'left' as const,
  verticalAlign: 'middle' as const,
  scrimOpacity: 0.36,
};

export function createSeedData(now = Date.now()): SeedBundle {
  const mediaAssets = createBuiltinMediaAssets(now);
  const templates = BUILTIN_TEMPLATES;

  const songs: SongRecord[] = [
    {
      id: 'song-morning-mercy',
      title: 'Morning Light of Grace',
      author: 'WorshipFlow Original Sample',
      copyrightNote: 'Original Sample Worship Placeholder',
      keySignature: 'G',
      tempoBpm: 76,
      updatedAt: now,
      sections: [
        {
          id: 'sec-mlg-v1',
          label: 'Verse 1',
          sectionType: 'verse',
          lyrics: 'As morning breaks across the hills\nWe lift our voices quiet and still\nYour steady kindness meets us here\nAnd calms the weight of every fear',
        },
        {
          id: 'sec-mlg-c1',
          label: 'Chorus',
          sectionType: 'chorus',
          lyrics: 'We sing of mercy, new each day\nA faithful light along the way\nFrom rising dawn to setting sun\nOur grateful hearts will praise the One',
        },
        {
          id: 'sec-mlg-v2',
          label: 'Verse 2',
          sectionType: 'verse',
          lyrics: 'Through shadowed valleys, winding roads\nYou carry every heavy load\nYour promise anchors all our days\nWe gather now to offer praise',
        },
        {
          id: 'sec-mlg-br',
          label: 'Bridge',
          sectionType: 'bridge',
          lyrics: 'Every generation joins the song\nTo You alone our lives belong\nIn joy and trial we will stand\nHeld safely in Your guiding hand',
        },
      ],
    },
    {
      id: 'song-anchor-of-peace',
      title: 'Anchor of Quiet Peace',
      author: 'WorshipFlow Original Sample',
      copyrightNote: 'Original Sample Worship Placeholder',
      keySignature: 'D',
      tempoBpm: 72,
      updatedAt: now,
      sections: [
        {
          id: 'sec-aop-v1',
          label: 'Verse 1',
          sectionType: 'verse',
          lyrics: 'When restless waters surge and climb\nYou hold the compass of our time\nYour gentle whisper clears the air\nAnd meets Your people gathered there',
        },
        {
          id: 'sec-aop-c1',
          label: 'Chorus',
          sectionType: 'chorus',
          lyrics: 'You are our shelter, firm and true\nOur weary spirits rest in You\nNo storm can shake this steady ground\nWhere endless grace and peace are found',
        },
        {
          id: 'sec-aop-br',
          label: 'Bridge',
          sectionType: 'bridge',
          lyrics: 'Be still, my soul, and trust His voice\nIn every season we rejoice\nHe leads us onward into light\nOur faithful shepherd day and night',
        },
      ],
    },
    {
      id: 'song-house-of-hope',
      title: 'Gathered in This House',
      author: 'WorshipFlow Original Sample',
      copyrightNote: 'Original Sample Worship Placeholder',
      keySignature: 'A',
      tempoBpm: 92,
      updatedAt: now,
      sections: [
        {
          id: 'sec-gh-v1',
          label: 'Verse 1',
          sectionType: 'verse',
          lyrics: 'From every street and neighborhood\nWe bring our thanks for all Your good\nWith open hands and humble song\nWe celebrate where we belong',
        },
        {
          id: 'sec-gh-c1',
          label: 'Chorus',
          sectionType: 'chorus',
          lyrics: 'Let every voice in unity\nDeclare Your love and majesty\nTogether here we lift Your name\nForever bright, forever same',
        },
        {
          id: 'sec-gh-tag',
          label: 'Tag',
          sectionType: 'tag',
          lyrics: 'We lift Your name above it all\nOur grateful hearts respond to Your call',
        },
      ],
    },
    {
      id: 'song-send-us-out',
      title: 'Send Us in Your Light',
      author: 'WorshipFlow Original Sample',
      copyrightNote: 'Original Sample Worship Placeholder',
      keySignature: 'C',
      tempoBpm: 80,
      updatedAt: now,
      sections: [
        {
          id: 'sec-su-v1',
          label: 'Verse 1',
          sectionType: 'verse',
          lyrics: 'Now let our service shape the week\nIn kindness shown and words we speak\nMay mercy guide our daily pace\nAnd fill our homes with quiet grace',
        },
        {
          id: 'sec-su-c1',
          label: 'Chorus',
          sectionType: 'chorus',
          lyrics: 'Send us out with steady light\nTo serve our neighbors, walk upright\nWith hope renewed and hearts made strong\nWe carry forth this thankful song',
        },
      ],
    },
  ];

  // Offline devotional study passages (original readable paraphrases for Phase 1 testing)
  const biblePassages: BiblePassage[] = [
    {
      id: 'bible-psalm-23',
      book: 'Psalms',
      chapter: 23,
      translation: 'WorshipFlow Study Paraphrase (Offline Sample)',
      verses: [
        { verse: 1, text: 'The Lord watches over me like a faithful shepherd; I lack nothing I truly need.' },
        { verse: 2, text: 'He invites me to rest in quiet meadows and guides me beside peaceful streams.' },
        { verse: 3, text: 'He renews my weary spirit and leads me along clear paths of integrity for His name.' },
        { verse: 4, text: 'Even when I walk through deep, shadowed valleys, I will not be overcome by fear, because You walk beside me.' },
        { verse: 5, text: 'You welcome me with generous hospitality and fill my cup to overflowing.' },
        { verse: 6, text: 'Surely Your kindness and steady mercy will accompany me through every season of life.' },
      ],
    },
    {
      id: 'bible-john-1',
      book: 'John',
      chapter: 1,
      translation: 'WorshipFlow Study Paraphrase (Offline Sample)',
      verses: [
        { verse: 1, text: 'Before creation began, the Word already existed, dwelling with God and fully divine.' },
        { verse: 2, text: 'From the very beginning, He stood in unity with God.' },
        { verse: 3, text: 'Everything that exists came into being through Him; nothing was formed apart from Him.' },
        { verse: 4, text: 'Within Him was true life, and that life became the guiding light for all humanity.' },
        { verse: 5, text: 'That light continues to shine in the darkness, and darkness has never overcome it.' },
      ],
    },
    {
      id: 'bible-philippians-4',
      book: 'Philippians',
      chapter: 4,
      translation: 'WorshipFlow Study Paraphrase (Offline Sample)',
      verses: [
        { verse: 4, text: 'Choose joy in the Lord in every season; again, let gladness mark your life.' },
        { verse: 5, text: 'Let your gracious gentleness be clear to everyone you meet, remembering the Lord is near.' },
        { verse: 6, text: 'Do not carry anxiety alone; bring every concern to God in prayer with sincere gratitude.' },
        { verse: 7, text: 'And God’s deep peace, beyond human calculation, will guard both your heart and mind.' },
        { verse: 8, text: 'Focus your thoughts on whatever is truthful, honorable, just, pure, lovely, and worthy of praise.' },
      ],
    },
    {
      id: 'bible-isaiah-40',
      book: 'Isaiah',
      chapter: 40,
      translation: 'WorshipFlow Study Paraphrase (Offline Sample)',
      verses: [
        { verse: 28, text: 'Have you not heard that the everlasting God never grows tired or runs out of understanding?' },
        { verse: 29, text: 'He restores energy to the exhausted and strengthens those who feel worn down.' },
        { verse: 30, text: 'Even the strongest runners eventually grow weary and stumble along the road.' },
        { verse: 31, text: 'Yet those who place their steady hope in the Lord will receive fresh strength, rising with endurance.' },
      ],
    },
    {
      id: 'bible-romans-12',
      book: 'Romans',
      chapter: 12,
      translation: 'WorshipFlow Study Paraphrase (Offline Sample)',
      verses: [
        { verse: 9, text: 'Let your love be completely sincere; turn away from harm and hold closely to what is good.' },
        { verse: 10, text: 'Care for one another with genuine affection and take delight in honoring each other.' },
        { verse: 11, text: 'Stay wholehearted in your devotion and serve the Lord with steady enthusiasm.' },
        { verse: 12, text: 'Remain joyful in hope, patient through difficulty, and persistent in prayer.' },
      ],
    },
  ];

  // Sample Sunday Service presentations covering all 7 required service items
  const presentations: Presentation[] = [
    {
      id: 'pres-welcome',
      title: 'Welcome',
      subtitle: 'Sunday Morning Gathering',
      category: 'welcome',
      defaultBackground: {
        assetId: 'media-builtin-quiet-horizon',
        name: 'Quiet Horizon',
        kind: 'image',
        builtinKey: 'quiet-horizon',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-wel-1',
          label: 'Welcome Title',
          sectionType: 'welcome',
          title: 'SUNDAY MORNING WORSHIP',
          body: 'Welcome to Our Community Gathering',
          footer: 'We are glad you are with us today',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 80,
            fontWeight: 700,
          },
        },
        {
          id: 'slide-wel-2',
          label: 'Guest Welcome',
          sectionType: 'welcome',
          title: 'FIRST TIME VISITING?',
          body: 'Stop by the Welcome Table in the foyer\nafter the service for coffee and conversation.',
          footer: 'Service begins shortly · Please silence mobile devices',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 60,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-wel-3',
          label: 'Blank Hold',
          sectionType: 'blank',
          title: '',
          body: '',
          footer: '',
          style: WORSHIP_STYLE,
        },
      ],
    },
    {
      id: 'pres-opening-prayer',
      title: 'Opening Prayer',
      subtitle: 'Call to Worship & Invocation',
      category: 'prayer',
      defaultBackground: {
        assetId: 'media-builtin-still-waters',
        name: 'Still Waters',
        kind: 'image',
        builtinKey: 'still-waters',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-op-1',
          label: 'Call to Worship',
          sectionType: 'prayer',
          title: 'CALL TO WORSHIP',
          body: 'Let us quiet our hearts and gather in gratitude\nas we begin our morning together in prayer.',
          footer: 'Opening Invocation',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 64,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-op-2',
          label: 'Prayer Focus',
          sectionType: 'prayer',
          title: 'OPENING PRAYER',
          body: 'Gracious God, steady our minds, unite our voices,\nand open our hearts to Your wisdom today.',
          footer: 'Amen',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 64,
            fontWeight: 500,
          },
        },
      ],
    },
    {
      id: 'pres-praise-worship',
      title: 'Praise and Worship',
      subtitle: 'Morning Light of Grace · Anchor of Quiet Peace',
      category: 'worship',
      defaultBackground: {
        assetId: 'media-builtin-sanctuary-dusk',
        name: 'Sanctuary Dusk',
        kind: 'image',
        builtinKey: 'sanctuary-dusk',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-pw-1',
          label: 'Intro',
          sectionType: 'intro',
          title: 'MORNING LIGHT OF GRACE',
          body: 'Key of G · Opening Praise',
          footer: 'WorshipFlow Original Sample',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 54,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-pw-2',
          label: 'Verse 1',
          sectionType: 'verse',
          body: 'As morning breaks across the hills\nWe lift our voices quiet and still\nYour steady kindness meets us here\nAnd calms the weight of every fear',
          footer: 'Morning Light of Grace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-3',
          label: 'Chorus',
          sectionType: 'chorus',
          body: 'We sing of mercy, new each day\nA faithful light along the way\nFrom rising dawn to setting sun\nOur grateful hearts will praise the One',
          footer: 'Morning Light of Grace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-4',
          label: 'Verse 2',
          sectionType: 'verse',
          body: 'Through shadowed valleys, winding roads\nYou carry every heavy load\nYour promise anchors all our days\nWe gather now to offer praise',
          footer: 'Morning Light of Grace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-5',
          label: 'Bridge',
          sectionType: 'bridge',
          body: 'Every generation joins the song\nTo You alone our lives belong\nIn joy and trial we will stand\nHeld safely in Your guiding hand',
          footer: 'Morning Light of Grace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-6',
          label: 'Chorus (Reprise)',
          sectionType: 'chorus',
          body: 'We sing of mercy, new each day\nA faithful light along the way\nFrom rising dawn to setting sun\nOur grateful hearts will praise the One',
          footer: 'Morning Light of Grace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-7',
          label: 'Song 2 · Verse 1',
          sectionType: 'verse',
          body: 'When restless waters surge and climb\nYou hold the compass of our time\nYour gentle whisper clears the air\nAnd meets Your people gathered there',
          footer: 'Anchor of Quiet Peace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-8',
          label: 'Song 2 · Chorus',
          sectionType: 'chorus',
          body: 'You are our shelter, firm and true\nOur weary spirits rest in You\nNo storm can shake this steady ground\nWhere endless grace and peace are found',
          footer: 'Anchor of Quiet Peace',
          style: WORSHIP_STYLE,
        },
        {
          id: 'slide-pw-9',
          label: 'Ending',
          sectionType: 'ending',
          body: 'Be still, my soul, and trust His voice\nIn every season we rejoice',
          footer: 'Anchor of Quiet Peace',
          style: WORSHIP_STYLE,
        },
      ],
    },
    {
      id: 'pres-scripture-reading',
      title: 'Scripture Reading',
      subtitle: 'Psalms 23:1–6',
      category: 'scripture',
      defaultBackground: {
        assetId: 'media-builtin-warm-stone',
        name: 'Warm Sanctuary Stone',
        kind: 'image',
        builtinKey: 'warm-stone',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-scr-1',
          label: 'Psalms 23:1–2',
          sectionType: 'scripture',
          title: 'PSALMS 23:1–2',
          body: '1  The Lord watches over me like a faithful shepherd; I lack nothing I truly need.\n\n2  He invites me to rest in quiet meadows and guides me beside peaceful streams.',
          footer: 'WorshipFlow Study Paraphrase',
          style: SCRIPTURE_STYLE,
        },
        {
          id: 'slide-scr-2',
          label: 'Psalms 23:3–4',
          sectionType: 'scripture',
          title: 'PSALMS 23:3–4',
          body: '3  He renews my weary spirit and leads me along clear paths of integrity for His name.\n\n4  Even when I walk through deep, shadowed valleys, I will not be overcome by fear, because You walk beside me.',
          footer: 'WorshipFlow Study Paraphrase',
          style: SCRIPTURE_STYLE,
        },
        {
          id: 'slide-scr-3',
          label: 'Psalms 23:5–6',
          sectionType: 'scripture',
          title: 'PSALMS 23:5–6',
          body: '5  You welcome me with generous hospitality and fill my cup to overflowing.\n\n6  Surely Your kindness and steady mercy will accompany me through every season of life.',
          footer: 'WorshipFlow Study Paraphrase',
          style: SCRIPTURE_STYLE,
        },
      ],
    },
    {
      id: 'pres-sermon',
      title: 'Sermon',
      subtitle: 'Walking in Quiet Confidence',
      category: 'sermon',
      defaultBackground: {
        assetId: 'media-builtin-royal-slate',
        name: 'Royal Slate Grid',
        kind: 'image',
        builtinKey: 'royal-slate',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-srm-1',
          label: 'Sermon Title',
          sectionType: 'sermon',
          title: 'SERIES: STEADY ROOTS',
          body: 'Walking in Quiet Confidence',
          footer: 'Sunday Teaching · Psalms 23',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 82,
            fontWeight: 700,
          },
        },
        {
          id: 'slide-srm-2',
          label: 'Point 1',
          sectionType: 'sermon',
          title: '1. PRESENCE OVER PACE',
          body: 'True spiritual clarity begins when we slow down long enough to recognize God is already present in our ordinary week.',
          footer: 'Walking in Quiet Confidence',
          style: SERMON_STYLE,
        },
        {
          id: 'slide-srm-3',
          label: 'Point 2',
          sectionType: 'sermon',
          title: '2. COURAGE IN THE VALLEY',
          body: 'Faith does not deny hard seasons; it anchors our steps in companionship and steady hope when the path feels uncertain.',
          footer: 'Walking in Quiet Confidence',
          style: SERMON_STYLE,
        },
        {
          id: 'slide-srm-4',
          label: 'Point 3',
          sectionType: 'sermon',
          title: '3. OVERFLOWING HOSPITALITY',
          body: 'A heart shaped by grace naturally becomes a welcoming table for neighbors, friends, and strangers alike.',
          footer: 'Walking in Quiet Confidence',
          style: SERMON_STYLE,
        },
        {
          id: 'slide-srm-5',
          label: 'Reflection',
          sectionType: 'sermon',
          title: 'WEEKLY REFLECTION',
          body: 'Where can you practice unhurried trust and generous hospitality in your community this week?',
          footer: 'Pause for Silent Reflection',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 62,
            fontWeight: 500,
          },
        },
      ],
    },
    {
      id: 'pres-announcements',
      title: 'Announcements',
      subtitle: 'Community Life & Upcoming Events',
      category: 'announcement',
      defaultBackground: {
        assetId: 'media-builtin-cathedral-rays',
        name: 'Cathedral Light',
        kind: 'image',
        builtinKey: 'cathedral-rays',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-ann-1',
          label: 'Midweek Prayer',
          sectionType: 'announcement',
          title: 'MIDWEEK PRAYER GATHERING',
          body: 'Wednesday · 7:00 PM in the Sanctuary\nJoin us for 45 minutes of acoustic worship and guided prayer.',
          footer: 'All ages welcome',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 58,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-ann-2',
          label: 'Food Drive',
          sectionType: 'announcement',
          title: 'NEIGHBORHOOD PANTRY DRIVE',
          body: 'Drop off non-perishable pantry items next Sunday\nat the Main Entrance bins from 9:00 AM – 12:30 PM.',
          footer: 'Serving 120 local families each month',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 58,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-ann-3',
          label: 'Volunteer Team',
          sectionType: 'announcement',
          title: 'MEDIA & PRODUCTION TEAM',
          body: 'Interested in learning lyrics projection, audio, or lighting?\nMeet at the Production Booth right after the service.',
          footer: 'Hands-on training provided',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 58,
            fontWeight: 500,
          },
        },
      ],
    },
    {
      id: 'pres-closing-prayer',
      title: 'Closing Prayer',
      subtitle: 'Benediction & Dismissal',
      category: 'prayer',
      defaultBackground: {
        assetId: 'media-builtin-sanctuary-dusk',
        name: 'Sanctuary Dusk',
        kind: 'image',
        builtinKey: 'sanctuary-dusk',
      },
      createdAt: now,
      updatedAt: now,
      slides: [
        {
          id: 'slide-cp-1',
          label: 'Benediction',
          sectionType: 'prayer',
          title: 'BENEDICTION',
          body: 'May the Lord bless you and keep you;\nmay His peace guide your steps and renew your joy\nthroughout the week ahead.',
          footer: 'Closing Prayer',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 64,
            fontWeight: 500,
          },
        },
        {
          id: 'slide-cp-2',
          label: 'Dismissal',
          sectionType: 'ending',
          title: 'GO IN PEACE',
          body: 'Thank you for worshiping with us today.\nCoffee and fellowship are open in the courtyard.',
          footer: 'See you next Sunday at 10:00 AM',
          style: {
            ...WORSHIP_STYLE,
            fontSize: 60,
            fontWeight: 500,
          },
        },
      ],
    },
  ];

  const today = new Date().toISOString().slice(0, 10);

  const sundayPlaylist: ServicePlaylist = {
    id: 'playlist-sunday-service',
    name: 'Sunday Morning Service',
    serviceDate: today,
    createdAt: now,
    updatedAt: now,
    items: [
      { id: 'item-welcome', title: 'Welcome', category: 'welcome', presentationId: 'pres-welcome', order: 0 },
      { id: 'item-opening-prayer', title: 'Opening prayer', category: 'prayer', presentationId: 'pres-opening-prayer', order: 1 },
      { id: 'item-praise-worship', title: 'Praise and worship', category: 'worship', presentationId: 'pres-praise-worship', order: 2 },
      { id: 'item-scripture-reading', title: 'Scripture reading', category: 'scripture', presentationId: 'pres-scripture-reading', order: 3 },
      { id: 'item-sermon', title: 'Sermon', category: 'sermon', presentationId: 'pres-sermon', order: 4 },
      { id: 'item-announcements', title: 'Announcements', category: 'announcement', presentationId: 'pres-announcements', order: 5 },
      { id: 'item-closing-prayer', title: 'Closing prayer', category: 'prayer', presentationId: 'pres-closing-prayer', order: 6 },
    ],
  };

  const settings: AppSettingsRecord = {
    id: 'primary',
    activePlaylistId: sundayPlaylist.id,
    activeServiceItemId: 'item-praise-worship',
    leftSidebarWidth: 272,
    rightSidebarWidth: 332,
    bottomPanelHeight: 168,
    slideGridScale: 1,
    updatedAt: now,
  };

  return {
    playlists: [sundayPlaylist],
    presentations,
    songs,
    biblePassages,
    mediaAssets,
    templates,
    settings,
  };
}
