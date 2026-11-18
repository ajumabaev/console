import type { LegalBundle } from "@/types/document";

export const legalUz: LegalBundle = {
  ui: {
    eyebrow: "Hujjatlar",
    updatedLabel: "Yangilangan",
    relatedLabel: "Bog'liq hujjatlar",
    backHome: "Bosh sahifaga",
  },
  docs: {
    terms: {
      slug: "terms",
      title: "Foydalanish shartlari",
      intro:
        "StoreBox ommaviy ofertasi. Do'kon yaratib yoki platformadan foydalanib, siz ushbu shartlarni to'liq qabul qilasiz.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "Ofertani qabul qilish",
          paragraphs: [
            "Ofertaga havola ko'rsatilgan holda «Do'kon yaratish» tugmasini bosish (yoki xizmatdan boshqa tarzda foydalanish) Oʻzbekiston Respublikasi qonunchiligiga ko'ra shartlarni to'liq qabul qilish — konkludent harakat hisoblanadi.",
            "Rozilik bo'lmasa, ro'yxatdan o'tmang va StoreBoxdan foydalanmang.",
          ],
        },
        {
          heading: "StoreBox — faqat IT-platforma (dasturiy ta'minot)",
          paragraphs: [
            "StoreBox vitrina va buyurtma so'rovlarini qabul qilish (jumladan Telegram orqali) uchun dasturiy ta'minot beradi, lekin tovar sotuvchisi emas va do'kon bilan xaridor o'rtasidagi oldi-sotdi shartnomasining tomoni emas.",
            "StoreBox tovar sifati, mavjudligi, tavsifi, yetkazib berish, qaytarish va xaridorning do'konga nisbatan da'volari uchun javobgar emas.",
          ],
        },
        {
          heading: "Pul va soliqlar — sotuvchi javobgarligi",
          paragraphs: [
            "Do'kon va uning xaridorlari o'rtasidagi barcha hisob-kitoblar to'g'ridan-to'g'ri — do'konning o'z rekvizitlari yoki to'lov vositalari (sotuvchi merchanti) orqali amalga oshadi.",
            "Do'kon egasi soliq to'lash, hujjatlar va Oʻzbekiston Respublikasi qonunlariga rioya qilish uchun mustaqil javobgardir.",
          ],
        },
        {
          heading: "Taqiqlangan kontent",
          paragraphs: [
            "Oʻzbekiston qonunlari bilan cheklangan yoki taqiqlangan tovar va xizmatlarni sotish mumkin emas: qurol, giyohvand moddalar, soxta hujjatlar, pirat kontent va boshqa taqiqlangan toifalar.",
            "Buzilishda hisob darhol bloklanadi, tarif va bog'liq to'lovlar qaytarilmaydi.",
          ],
        },
        {
          heading: "Tariflar va to'lov",
          paragraphs: [
            "Pullik tariflar xarid paytidagi narx bo'yicha to'lanadi. Qonun talab qilmasa, to'lovlar odatda qaytarilmaydi.",
          ],
        },
        {
          heading: "Aloqa",
          paragraphs: [
            "Oferta bo'yicha savollar: hello@storebox.uz.",
          ],
        },
      ],
    },
    privacy: {
      slug: "privacy",
      title: "Maxfiylik siyosati",
      intro:
        "Ushbu siyosat StoreBox qanday shaxsiy ma'lumotlarni, qaysi maqsadda qayta ishlashini va sizning imkoniyatlaringizni tushuntiradi.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "Qayta ishlanadigan ma'lumotlar",
          paragraphs: [
            "Hisob ma'lumotlari (ism, email, telefon), do'kon sozlamalari, katalog kontenti va bot orqali kelgan buyurtma ma'lumotlari.",
            "Qurilma turi, IP va taxminiy joylashuv kabi texnik ma'lumotlar xavfsizlik va barqarorlik uchun qayta ishlanishi mumkin.",
          ],
        },
        {
          heading: "Maqsadlar",
          paragraphs: [
            "Ma'lumotlar platformani ishlatish, buyurtmalarni qayta ishlash, sotuvchilarni qo'llab-quvvatlash, mahsulotni yaxshilash va qonuniy majburiyatlar uchun kerak.",
          ],
        },
        {
          heading: "Ulashish",
          paragraphs: [
            "Shaxsiy ma'lumotlarni sotmaymiz. Cheklangan ulashish hosting, pochta yoki analitika provayderlari bilan shartnoma asosida bo'lishi mumkin.",
            "Buyurtma ma'lumotlari buyurtma berilgan do'kon egasiga ko'rinadi.",
          ],
        },
        {
          heading: "Saqlash",
          paragraphs: [
            "Hisob faol ekanligi davomida va huquqiy, soliq yoki nizoli holatlar uchun zarur muddat saqlaymiz, so'ng o'chiramiz yoki anonimlashtiramiz.",
          ],
        },
        {
          heading: "Huquqlaringiz",
          paragraphs: [
            "Amal qiladigan hollarda shaxsiy ma'lumotlarga kirish, tuzatish yoki o'chirishni so'rashingiz mumkin. hello@storebox.uz.",
          ],
        },
      ],
    },
    cookies: {
      slug: "cookies",
      title: "Cookie bildirishnomasi",
      intro:
        "Ushbu bildirishnoma StoreBox sayti va panelidagi cookie va o'xshash texnologiyalarni tavsiflaydi.",
      updated: "2026-11-18",
      sections: [
        {
          heading: "Nimalardan foydalanamiz",
          paragraphs: [
            "Majburiy cookie kirish, til tanlovi va sessiya himoyasi uchun kerak.",
            "Ixtiyoriy analitika mahsulotdan foydalanishni umumiy ko'rinishda tushunishga yordam beradi va faqat ruxsat etilgan joylarda ishlatiladi.",
          ],
        },
        {
          heading: "Boshqaruv",
          paragraphs: [
            "Brauzerda cookie'larni tozalash yoki bloklash mumkin. Majburiy cookie'siz ba'zi funksiyalar ishlamaydi.",
          ],
        },
        {
          heading: "Qo'shimcha",
          paragraphs: [
            "Maxfiylik siyosatiga qarang. Savollar: hello@storebox.uz.",
          ],
        },
      ],
    },
  },
};
