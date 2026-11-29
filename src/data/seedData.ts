import type { ContentSection, PublicPlatformData } from '../types/platform';

export const SECTION_META: Record<
  ContentSection,
  {
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    descAr: string;
    descEn: string;
  }
> = {
  library: {
    titleAr: 'المكتبة العلمية',
    titleEn: 'Scientific Library',
    subtitleAr: 'الكتب والمصادر الرقمية',
    subtitleEn: 'Books & Digital Sources',
    descAr: 'الكتب والملخصات والملفات الرقمية المرفوعة والمفهرسة للبحث والتنزيل.',
    descEn: 'Uploaded books, monographs, and PDF files indexed for academic search and download.',
  },
  research: {
    titleAr: 'البحوث والدراسات',
    titleEn: 'Research & Studies',
    subtitleAr: 'الإنتاج البحثي المحكم',
    subtitleEn: 'Refereed Academic Studies',
    descAr: 'البحوث العلمية وأوراق العمل والدراسات الموثقة بالمصادر والمراجع.',
    descEn: 'Scientific research papers and documented studies with academic citations.',
  },
  comparative: {
    titleAr: 'مقارنة الأديان',
    titleEn: 'Comparative Religion',
    subtitleAr: 'الدراسات المقارنة والنصوص',
    subtitleEn: 'Comparative Doctrinal Studies',
    descAr: 'دراسات العقائد والأديان وتحليل النصوص الدينية من المنظور الإسلامي.',
    descEn: 'Comparative studies of beliefs, scriptures, and religious traditions from an Islamic perspective.',
  },
  dialogue: {
    titleAr: 'حوار الحضارات',
    titleEn: 'Dialogue of Civilizations',
    subtitleAr: 'الفهم المتبادل والتعايش',
    subtitleEn: 'Mutual Understanding & Coexistence',
    descAr: 'أطر الحوار الحضاري والمعرفي وبناء جسور التفاهم والاحترام المتبادل.',
    descEn: 'Frameworks for epistemic dialogue between civilizations and peaceful coexistence.',
  },
  lectures: {
    titleAr: 'المحاضرات المرئية',
    titleEn: 'Video Lectures',
    subtitleAr: 'المحاضرات والندوات والتفريغ',
    subtitleEn: 'Lectures, Videos & Transcripts',
    descAr: 'المحاضرات الجامعية والعامة واللقاءات المرئية مع التفريغ النصي.',
    descEn: 'University and public lectures, video series, and written transcripts.',
  },
  articles: {
    titleAr: 'المقالات العلمية',
    titleEn: 'Scientific Articles',
    subtitleAr: 'المقالات والدراسات المختصرة',
    subtitleEn: 'Scholarly Essays & Reflections',
    descAr: 'مقالات علمية وفكرية محررة في قضايا الأديان والحوار المعاصر.',
    descEn: 'Scholarly and intellectual essays on comparative religion and contemporary dialogue.',
  },
};

/**
 * Strictly factual verified baseline profile.
 * Zero fabricated books, papers, lectures, or degrees.
 * Content sections stay hidden publicly until real items are added via Admin Dashboard.
 */
export const INITIAL_PLATFORM_DATA: PublicPlatformData = {
  profile: {
    nameAr: 'الدكتور عبدالرحمن موسى كودي',
    nameEn: 'Dr. Abdulrahman Musa Kudi',
    mottoAr: 'المعرفة طريق الفهم والحوار',
    mottoEn: 'Knowledge is the Path to Understanding and Dialogue',
    specializationAr: 'مقارنة الأديان وحوار الحضارات من المنظور الإسلامي',
    specializationEn: 'Comparative Religion and Dialogue of Civilizations from an Islamic Perspective',
    shortBioAr:
      'متخصص في مقارنة الأديان وحوار الحضارات من المنظور الإسلامي، إمام مسجد في نيوزيلندا، يدرّس في بعض الجامعات السودانية، ويقدم محاضرات ودورات علمية وبحوثاً في مقارنة الأديان، ومدير منظمة الهداية في السودان.',
    shortBioEn:
      'Specialist in Comparative Religion and Dialogue of Civilizations from an Islamic Perspective, Mosque Imam in New Zealand, university lecturer in Sudanese universities, presenter of scientific lectures and courses, researcher in comparative religion, and Director of Al-Hidayah Organization in Sudan.',
    photoUrl: '',
    verifiedRolesAr: [
      'متخصص في مقارنة الأديان وحوار الحضارات من المنظور الإسلامي',
      'إمام مسجد في نيوزيلندا',
      'يدرّس في بعض الجامعات السودانية',
      'يقدم محاضرات ودورات علمية في مقارنة الأديان',
      'لديه بحوث ودراسات علمية',
      'مدير منظمة الهداية في السودان',
    ],
    verifiedRolesEn: [
      'Specialist in Comparative Religion and Dialogue of Civilizations from an Islamic Perspective',
      'Mosque Imam in New Zealand',
      'Lecturer in Sudanese Universities',
      'Scientific Lecturer & Course Instructor in Comparative Religion',
      'Researcher with Scientific Studies & Papers',
      'Director of Al-Hidayah Organization in Sudan',
    ],
    academicDegreesAr: '',
    academicDegreesEn: '',
    universitiesHistoryAr: '',
    universitiesHistoryEn: '',
    scientificParticipationsAr: '',
    scientificParticipationsEn: '',
    sudanPhone: '+249918079504',
    nzPhone: '+64 22 341 9153',
  },
  settings: {
    siteTitleAr: 'منصة الدكتور عبدالرحمن موسى كودي المعرفية العالمية',
    siteTitleEn: 'Dr. Abdulrahman Musa Kudi – Global Knowledge Platform',
    assistantEnabled: true,
    allowPublicContact: true,
    defaultLanguage: 'ar',
  },
  categories: [],
  items: [],
  sectionCounts: {
    library: 0,
    research: 0,
    comparative: 0,
    dialogue: 0,
    lectures: 0,
    articles: 0,
  },
};
