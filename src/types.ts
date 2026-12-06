export type SectionMeta = { key: string; num: string; title: string; kind: "body" | "qa" };

export type Section = SectionMeta & {
  lecture?: number;
  summary: string;
  time?: string;
  html: string;
  text: string;
};

export type LessonSource = {
  kind: string;
  course?: string;
  label?: string;
  url?: string;
  files?: string[];
};

export type Lesson = {
  slug: string;
  track: string;
  chapter: string;
  title: string;
  layer?: "l2" | "l3" | "l4" | "l7";
  lectures?: number[];
  label?: string;
  conceptIds: string[];
  source: LessonSource;
  public: boolean;
  createdAt: string;
  kicker?: string;
  noteTitle?: string;
  lede: string;
  sections: Section[];
  review: { q: string; a: string; lecture?: number }[];
  css?: string;
  scripts?: string[];
  chars: number;
};

export type LessonIndex = {
  slug: string;
  chapter: string;
  title: string;
  layer?: Lesson["layer"];
  lectures?: number[];
  label?: string;
  lede: string;
  chars: number;
  sections: SectionMeta[];
};

export type Track = {
  track: string;
  title: string;
  course?: string;
  subtitle?: string;
  order?: number;
  chapters: { id: string; title: string }[];
  lessons: LessonIndex[];
};

export type SearchEntry = {
  slug: string;
  lesson: string;
  key: string;
  num: string;
  title: string;
  summary: string;
  text: string;
};
