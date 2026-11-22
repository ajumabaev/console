export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDoc = {
  intro: string;
  updated: string;
  sections: LegalSection[];
};

export type CareNotice = {
  paragraphs: string[];
};