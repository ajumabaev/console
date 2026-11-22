import type { LegalBundle } from "@/types/document";

import { PLATFORM_OPERATOR, platformContactBlock } from "@/content/legal/operator";

const UPDATED = PLATFORM_OPERATOR.legalUpdated;

export const legalUz: LegalBundle = {
  ui: {
    eyebrow: "Hujjatlar",
    updatedLabel: "Yangilangan",
    relatedLabel: "Bogʻliq hujjatlar",
    backHome: "Bosh sahifaga",
  },
  docs: {
    terms: {
      slug: "terms",
      title: "Foydalanish shartlari",
      intro:
        "StoreBox platformasidan foydalanish boʻyicha ommaviy oferta. Roʻyxatdan oʻtish yoki doʻkon yaratish shartlarni qabul qilish hisoblanadi.",
      updated: UPDATED,
      sections: [
        {
          heading: "Operator va mavzu",
          paragraphs: [
            ...platformContactBlock("uz"),
            "StoreBox — vitrina, katalog, buyurtmalarni qabul qilish va Telegram Mini App orqali ishlaydigan SaaS. Xizmat tanlangan tarif doirasida mavjudligiicha taqdim etiladi.",
          ],
        },
        {
          heading: "Oferta qabul qilinishi",
          paragraphs: [
            "Roʻyxatdan oʻtish, telefonni tasdiqlash (SMS), doʻkon yaratish yoki paneldan foydalanish ushbu ofertaga murojaat paytida Oʻzbekiston Respublikasi qonunlariga muvofiq qabul qilish hisoblanadi.",
            "Agar rozi boʻlmasangiz — StoreBoxdan foydalanmang.",
          ],
        },
        {
          heading: "Tomonlar roli",
          paragraphs: [
            "StoreBox operatori xaridorlarga sotuvchi va yetkazib beruvchi emas (kuryer chaqirilmaydi).",
            "Siz — sotuvchi: tovar, narx, tavsif, toʻlov, topshirish/kuryer, qaytarish, soliqlar va xaridor daʼvolari javobgarligingizda.",
            "Vitrinadagi manzil yoki olish punkti maʼlumotlari sizga uzatiladi; kuryer yoki olishni oʻzingiz tashkil qilasiz.",
          ],
        },
        {
          heading: "Akkaunt va xavfsizlik",
          paragraphs: [
            "Ism, telefon, parol ishlatiladi; email soʻralishi mumkin. Kirish va akkaunt ostidagi harakatlar uchun javobsiz.",
            "Kirishni berish, himoyani aylanib oʻtish yoki nomuvofiq foydalanish taqiqlanadi.",
          ],
        },
        {
          heading: "Tariflar va platforma toʻlovi",
          paragraphs: [
            "Pullik tariflar toʻlov paytidagi narx boʻyicha. StoreBox uchun inPAY va boshqalar orqali toʻlash mumkin.",
            "Tarif toʻlovi odatda qaytarilmaydi, qonunda boshqacha nazarda tutilmagan hollar bundan mustasno. Toʻlanmagan yoki tugagan tarif funksiyalarni cheklashi mumkin.",
          ],
        },
        {
          heading: "Taqiqlangan",
          paragraphs: [
            "Oʻzbekiston qonunlari bilan taqiqlangan yoki cheklangan tovar/xizmatlarni sotish mumkin emas.",
            "Buzilishda akkaunt darhol bloklanishi va tarif puli qaytarilmasligi mumkin.",
          ],
        },
        {
          heading: "Kontent va litsenziya",
          paragraphs: [
            "Yuklangan kontent huquqlari sizda. Operatorga doʻkonni koʻrsatish uchun noeksklyuziv litsenziya beriladi.",
            "Kontent uchinchi shaxslar huquqlarini buzmasligini kafolatlaysiz.",
          ],
        },
        {
          heading: "Xaridor maʼlumotlari",
          paragraphs: [
            "Doʻkoningizdagi buyurtmalar uchun xaridor maʼlumotlarini qayta ishlash maqsadlarini siz belgilaysiz; StoreBox texnik vositachi sifatida qayta ishlaydi.",
            "Qonunga muvofiq xaridorlar uchun vitrinada aniq siyosat eʼlon qilishingiz kerak.",
          ],
        },
        {
          heading: "Javobgarlik cheklovi",
          paragraphs: [
            "Operator Telegram, toʻlov tizimlari, xarita provayderlari yoki tarmoqlardagi uzilishlar uchun odatiy nazoratdan tashqari javobgar emas.",
            "Javobgarlik soʻnggi toʻlangan tarif miqdori bilan cheklanishi mumkin, majburiy qoida bundan mustasno.",
          ],
        },
        {
          heading: "Oʻzgarishlar va huquq",
          paragraphs: [
            "Oferta yangilanishi mumkin; sanasi — joriy versiya. Davom etgan foydalanish yangi versiyaga rozilik.",
            "Oʻzbekiston Respublikasi qonunlari qoʻllaniladi.",
          ],
        },
        {
          heading: "Aloqa",
          paragraphs: [
            `Savollar: ${PLATFORM_OPERATOR.email} yoki Telegram ${PLATFORM_OPERATOR.telegramHandle}.`,
          ],
        },
      ],
    },
    privacy: {
      slug: "privacy",
      title: "Maxfiylik siyosati",
      intro: "StoreBox operatori sotuvchilar va platformadan oʻtadigan maʼlumotlarni qanday qayta ishlaydi.",
      updated: UPDATED,
      sections: [
        {
          heading: "Nazoratchi",
          paragraphs: platformContactBlock("uz"),
        },
        {
          heading: "Qayta ishlanadigan maʼlumotlar",
          paragraphs: [
            "Sotuvchi akkaunti: ism, telefon, email, parol xeshi, doʻkon sozlamalari.",
            "Katalog, narx, media, yetkazish va toʻlov sozlamalari, Telegram bot.",
            "Doʻkondagi buyurtmalar: tarkib, summalar, toʻlov usuli, manzil yoki olish punkti — sotuvchiga.",
            "StoreBox billing: tarif toʻlovlari.",
            "Texnik: IP, qurilma, sessiya cookie, xavfsizlik jurnallari.",
          ],
        },
        {
          heading: "Maqsadlar",
          paragraphs: [
            "StoreBoxni taqdim etish, roʻyxatdan oʻtkazish (SMS), billing, qonuniy talablar, qoʻllab-quvvatlash va mahsulotni yaxshilash.",
          ],
        },
        {
          heading: "Subprovayderlar",
          paragraphs: [
            "Faqat xizmat uchun: hosting, Cloudflare, USMS (SMS), inPAY (tarif), Telegram, Yandex (manzil taklifi/geokod — yetkazish emas).",
            "Maʼlumot sotilmaydi. Buyurtma maʼlumoti doʻkon egasiga ochiq.",
          ],
        },
        {
          heading: "Saqlash",
          paragraphs: ["Akkaunt faol payti va qoniy muddatlar boʻyicha, keyin oʻchirish yoki anonimlashtirish."],
        },
        {
          heading: "Huquqlaringiz",
          paragraphs: [
            `Soʻrovlar: ${PLATFORM_OPERATOR.email} yoki Telegram ${PLATFORM_OPERATOR.telegramHandle}.`,
          ],
        },
        {
          heading: "Xavfsizlik",
          paragraphs: ["HTTPS, maxfiy kalitlar alohida, sezgir maydonlar jurnallarda yashiriladi."],
        },
      ],
    },
    cookies: {
      slug: "cookies",
      title: "Cookie haqida",
      intro: "storebox.com.uz va sotuvchi panelidagi cookie.",
      updated: UPDATED,
      sections: [
        {
          heading: "Zarur cookie",
          paragraphs: [
            "`storebox-locale`, `storebox_access`, `storebox_refresh`, `storebox-session`.",
            "Ularsiz kirish va panel ishlamaydi.",
          ],
        },
        {
          heading: "Boshqarish",
          paragraphs: ["Brauzerda oʻchirish mumkin — qayta kirish kerak. Reklama cookie ishlatilmaydi."],
        },
        {
          heading: "Bogʻliq",
          paragraphs: [`Maxfiylik siyosatiga qarang. ${PLATFORM_OPERATOR.email}.`],
        },
      ],
    },
  },
};