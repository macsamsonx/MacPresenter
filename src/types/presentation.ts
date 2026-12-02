import type { MediaBackgroundRef } from './media';

export type SlideSectionType =
  | 'welcome'
  | 'intro'
  | 'verse'
  | 'pre-chorus'
  | 'chorus'
  | 'bridge'
  | 'tag'
  | 'ending'
  | 'scripture'
  | 'sermon'
  | 'announcement'
  | 'prayer'
  | 'blank';

export const SECTION_METADATA: Record<
  SlideSectionType,
  { label: string; color: string; shortCode: string }
> = {
  welcome: { label: 'Welcome', color: '#14B8A6', shortCode: 'WEL' },
  intro: { label: 'Intro', color: '#0EA5E9', shortCode: 'INT' },
  verse: { label: 'Verse', color: '#3B82F6', shortCode: 'V' },
  'pre-chorus': { label: 'Pre-Chorus', color: '#06B6D4', shortCode: 'PC' },
  chorus: { label: 'Chorus', color: '#8B5CF6', shortCode: 'C' },
  bridge: { label: 'Bridge', color: '#EC4899', shortCode: 'B' },
  tag: { label: 'Tag', color: '#A855F7', shortCode: 'TAG' },
  ending: { label: 'Ending', color: '#64748B', shortCode: 'END' },
  scripture: { label: 'Scripture', color: '#F59E0B', shortCode: 'SCR' },
  sermon: { label: 'Sermon', color: '#6366F1', shortCode: 'SRM' },
  announcement: { label: 'Announcement', color: '#F97316', shortCode: 'ANN' },
  prayer: { label: 'Prayer', color: '#10B981', shortCode: 'PRY' },
  blank: { label: 'Blank', color: '#475569', shortCode: 'BLK' },
};

export type TextAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';

export interface SlideStyle {
  fontSize: number; // Virtual px at 1920x1080 canvas (typically 48–92)
  fontWeight: 400 | 500 | 600 | 700;
  textColor: string;
  align: TextAlign;
  verticalAlign: VerticalAlign;
  uppercase?: boolean;
  shadow?: boolean;
  scrimOpacity?: number; // 0 to 0.85 subtle contrast backdrop behind text
}

export interface Slide {
  id: string;
  label: string;
  sectionType: SlideSectionType;
  title?: string;
  body: string;
  footer?: string;
  notes?: string;
  style: SlideStyle;
  backgroundOverride?: MediaBackgroundRef | null;
}

export type PresentationCategory =
  | 'welcome'
  | 'prayer'
  | 'worship'
  | 'scripture'
  | 'sermon'
  | 'announcement'
  | 'custom';

export interface Presentation {
  id: string;
  title: string;
  subtitle?: string;
  category: PresentationCategory;
  slides: Slide[];
  defaultBackground?: MediaBackgroundRef | null;
  templateId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ServiceItem {
  id: string;
  title: string;
  category: PresentationCategory;
  presentationId: string;
  order: number;
}

export interface ServicePlaylist {
  id: string;
  name: string;
  serviceDate: string;
  items: ServiceItem[];
  createdAt: number;
  updatedAt: number;
}

export interface SongSection {
  id: string;
  label: string;
  sectionType: SlideSectionType;
  lyrics: string;
}

export interface SongRecord {
  id: string;
  title: string;
  author: string;
  copyrightNote: string;
  keySignature?: string;
  tempoBpm?: number;
  sections: SongSection[];
  updatedAt: number;
}

export interface BibleVerse {
  verse: number;
  text: string;
}

export interface BiblePassage {
  id: string;
  book: string;
  chapter: number;
  translation: string;
  verses: BibleVerse[];
}

export interface PresentationTemplate {
  id: string;
  name: string;
  description: string;
  category: PresentationCategory;
  style: SlideStyle;
  defaultBackground: MediaBackgroundRef;
}

export interface AppSettingsRecord {
  id: 'primary';
  activePlaylistId: string | null;
  activeServiceItemId: string | null;
  leftSidebarWidth: number;
  rightSidebarWidth: number;
  bottomPanelHeight: number;
  slideGridScale: number;
  keepScreenAwake?: boolean;
  customSyncServerUrl?: string | null;
  preferredOutputScreenId?: string | null;
  updatedAt: number;
}
