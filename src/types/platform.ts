export type Language = 'ar' | 'en';
export type Theme = 'light' | 'dark';

export type ContentSection =
  | 'library'
  | 'research'
  | 'comparative'
  | 'dialogue'
  | 'lectures'
  | 'articles';

export type Tab =
  | 'home'
  | 'about'
  | ContentSection
  | 'assistant'
  | 'contact'
  | 'search'
  | 'admin';

export type PublishStatus = 'published' | 'review' | 'draft';

export interface ReferenceItem {
  id: string;
  title: string;
  author: string;
  year: string;
  source: string;
}

export interface ContentItem {
  id: string;
  section: ContentSection;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  bodyAr: string;
  bodyEn: string;
  categoryAr: string;
  categoryEn: string;
  author: string;
  itemType: string;
  language: 'ar' | 'en' | 'both';
  fileUrl: string;
  fileSize: string;
  externalUrl: string;
  duration: string;
  references: ReferenceItem[];
  tags: string[];
  status: PublishStatus;
  downloads: number;
  views: number;
  date: string;
}

export interface CategoryItem {
  id: string;
  section: ContentSection;
  nameAr: string;
  nameEn: string;
}

export interface ProfileData {
  nameAr: string;
  nameEn: string;
  mottoAr: string;
  mottoEn: string;
  specializationAr: string;
  specializationEn: string;
  shortBioAr: string;
  shortBioEn: string;
  photoUrl: string;
  verifiedRolesAr: string[];
  verifiedRolesEn: string[];
  academicDegreesAr: string;
  academicDegreesEn: string;
  universitiesHistoryAr: string;
  universitiesHistoryEn: string;
  scientificParticipationsAr: string;
  scientificParticipationsEn: string;
  sudanPhone: string;
  nzPhone: string;
}

export interface PlatformSettings {
  siteTitleAr: string;
  siteTitleEn: string;
  assistantEnabled: boolean;
  allowPublicContact: boolean;
  defaultLanguage: Language;
}

export interface PublicPlatformData {
  profile: ProfileData;
  settings: PlatformSettings;
  categories: CategoryItem[];
  items: ContentItem[];
  sectionCounts: Record<ContentSection, number>;
}

export interface MessageItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  type: 'invitation' | 'general' | 'admission';
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied';
  date: string;
}

export interface RagCitation {
  documentId: string;
  title: string;
  page: number;
  excerpt: string;
  score?: number;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: RagCitation[];
  usedLibraryRag?: boolean;
  domainBlocked?: boolean;
  createdAt?: string;
}

export interface AiUsageLog {
  id: string;
  sessionId: string;
  questionPreview: string;
  language: string;
  usedLibraryRag: boolean;
  domainBlocked: boolean;
  status: string;
  latencyMs: number;
  createdAt: string;
}

export interface HealthStatus {
  status: string;
  backend: string;
  database: string;
  fileStorage: string;
  aiConfigured: boolean;
  aiStatus: string;
  aiProvider: string;
  model: string;
  requiresDatabaseWarning?: boolean;
}
