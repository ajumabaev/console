import type { FaqItem, LegalDoc, CareNotice } from "@/market/lib/legal-types";

const UPDATED = "22-noyabr 2026";

export const uzFaqIntro =
  "Telegram doʻkonda buyurtma haqida qisqa javoblar. Batafsil — Aloqada.";

export const uzFaqItems: FaqItem[] = [
  {
    id: "orders",
    question: "Buyurtma qanday beriladi?",
    answer:
      "Telegramda doʻkonni oching, mahsulotlarni savatga qoʻshing, rasmiylashtiring. Kerak boʻlsa kiring, olish usulini tanlang va toʻlang.",
  },
  {
    id: "payment",
    question: "Toʻlov qanday?",
    answer: "Click, Payme yoki karta yoqilgan boʻlsa, tasdiqlash paytida toʻlanadi. Muddati tugasa bekor qilinishi mumkin.",
  },
  {
    id: "pickup",
    question: "Olish punkti",
    answer: "Agar self-pickup mavjud boʻlsa, punkt tanlang. Tayyorligi va berishni sotuvchi tashkil qiladi.",
  },
  {
    id: "courier",
    question: "Kuryer",
    answer:
      "Manzilni kiritasiz (odatda Toshkent, xarita/qidiruv). Kuryerni sotuvchi chaqiradi — vitrina faqat manzilni uzatadi.",
  },
  {
    id: "contact",
    question: "Doʻkon bilan aloqa",
    answer: "Menyu → Aloqa: Telegram, email yoki telefon.",
  },
];

export const uzShippingNotice: CareNotice = {
  paragraphs: [
    "Olish usullari doʻkon sozlamalariga bogʻliq: punkt yoki kuryer manzili.",
    "Yetkazishni sotuvchi tashkil qiladi.",
    "Muddat va narxni sotuvchidan soʻrang.",
  ],
};

export const uzTerms: LegalDoc = {
  intro: "Ushbu doʻkon Telegram va vebda. Buyurtma — shartlarga rozilik.",
  updated: UPDATED,
  sections: [
    {
      heading: "Kim sotadi",
      paragraphs: ["Tovarni ushbu doʻkon egasi (sotuvchi) sotadi. Kontaktlar — Aloqa boʻlimida."],
    },
    {
      heading: "Olish va kuryer",
      paragraphs: [
        "Punktdan olish sotuvchi javobgarligida.",
        "Kuryer: manzil kiritiladi, kuryerni sotuvchi chaqiradi. Vitrina yetkazib berish xizmati emas.",
      ],
    },
    {
      heading: "Buyurtma va toʻlov",
      paragraphs: ["Toʻlov usullari sotuvchi yoqganda mavjud."],
    },
    {
      heading: "Qaytarish",
      paragraphs: ["Daʼvolar sotuvchi bilan hal qilinadi."],
    },
    {
      heading: "Oʻzgarishlar",
      paragraphs: ["Sana — oxirgi versiya."],
    },
  ],
};

export const uzPrivacy: LegalDoc = {
  intro: "Sotuvchi xaridor maʼlumotlarini qanday qayta ishlaydi.",
  updated: UPDATED,
  sections: [
    {
      heading: "Nazoratchi",
      paragraphs: ["Nazoratchi — doʻkon sotuvchisi. Aloqa orqali murojaat."],
    },
    {
      heading: "Maʼlumotlar",
      paragraphs: ["Profil, buyurtma, manzil yoki olish punkti, qabul qiluvchi."],
    },
    {
      heading: "Uzatish",
      paragraphs: ["Telegram, toʻlov, hosting, manzil xarita xizmatlari (masalan Yandex — faqat manzil)."],
    },
    {
      heading: "Huquqlar",
      paragraphs: ["Sotuvchiga Aloqa orqali murojaat qiling."],
    },
  ],
};

export const uzCookies: LegalDoc = {
  intro: "Cookie va lokal saqlash. Maxfiylik siyosatining bir qismi.",
  updated: UPDATED,
  sections: [
    {
      heading: "Nimalar",
      paragraphs: ["Til cookie, kirish sessiyasi, qoralamalar. Reklama cookie yoʻq."],
    },
    {
      heading: "Tanlov",
      paragraphs: ["Maʼlumotlarni oʻchirish qayta kirishni talab qilishi mumkin."],
    },
  ],
};