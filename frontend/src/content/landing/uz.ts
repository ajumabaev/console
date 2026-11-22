import type { LandingContent } from "@/types/landing";

export const landingUz: LandingContent = {
  meta: {
    title: "StoreBox: Telegram-do'kon platformasi",
    description:
      "Mahsulotlaringizni sotuvga chiqaring va buyurtmalarni avtomatik qabul qiling. O'z Telegram-do'koningizni bir necha daqiqada yarating.",
    siteUrl: "https://storebox.com.uz",
  },
  header: {
    logoAlt: "StoreBox",
    nav: [
      { id: "overview", label: "Obzor", href: "#overview" },
      { id: "pricing", label: "Tariflar", href: "#pricing" },
      { id: "questions", label: "Savollar", href: "#questions" },
    ],
    login: { label: "Kirish", href: "/login" },
    cta: { label: "Boshlash", href: "/login" },
  },
  hero: {
    title: {
      before: "Biznesingiz uchun o'z ",
      accent: "Telegram-do'koningiz",
    },
    subtitle:
      "Mahsulotlaringizni sotuvga chiqaring va buyurtmalarni avtomatik qabul qiling",
    primaryCta: { label: "Do'kon yaratish", href: "/login" },
    secondaryCta: { label: "Qanday ishlaydi?", href: "#overview" },
    mock: {
      botName: "MyShop bot",
      onlineLabel: "online",
      cartLabel: "Savat (2)",
      products: [
        { name: "Naushniklar", price: "450 000 so'm", image: "/images/landing/headphones.jpg" },
        { name: "Soat", price: "890 000 so'm", image: "/images/landing/watch.jpg" },
        { name: "Hoodie", price: "320 000 so'm", image: "/images/landing/hoodie.jpg" },
        { name: "Krossovka", price: "1 200 000 so'm", image: "/images/landing/sneakers.jpg" },
      ],
      toast: { text: "Yangi buyurtma", amount: "2 097 000 so'm" },
    },
  },
  features: {
    id: "features",
    headline: "Sotuvni soddalashtiramiz",
    items: [
      {
        icon: "bot",
        title: "Shaxsiy bot",
        description:
          "Brendingiz nomidagi Telegram-bot. Mijozlar to'g'ridan-to'g'ri buyurtma beradi.",
      },
      {
        icon: "layout-grid",
        title: "Tovarlar katalogi",
        description:
          "Rasmlar, narxlar va tavsiflar bilan qulay katalog. Filtr va kategoriya qo'llab-quvvatlanadi.",
      },
      {
        icon: "bell",
        title: "Avtomatik buyurtmalar",
        description:
          "Har bir buyurtma haqida darhol xabar. Statuslarni bir joydan boshqaring.",
      },
      {
        icon: "chart",
        title: "Boshqaruv paneli",
        description: "Sotuvlar, ombor va mijozlar statistikasi bitta panelda.",
      },
    ],
  },
  howItWorks: {
    id: "overview",
    headline: "Atigi 3 qadamda o'z do'koningizni ishga tushiring",
    steps: [
      {
        n: 1,
        title: "Do'konni sozlang",
        description: "Do'kon ma'lumotlarini kiriting va mahsulotlarni qo'shing",
      },
      {
        n: 2,
        title: "Telegram-botni oling",
        description: "Tayyor bot avtomatik yaratiladi, ulashing va sotishni boshlang",
      },
      {
        n: 3,
        title: "Buyurtmalarni qabul qiling",
        description: "Mijoz buyurtma berganda sizga bildirishnoma keladi",
      },
    ],
    dashboardMock: {
      pageTitle: "Asosiy",
      periodLabel: "So'nggi 30 kun",
      sidebar: [
        { label: "Asosiy" },
        { label: "Buyurtmalar", badge: "12" },
        { label: "Tovarlar" },
        { label: "Katalog" },
        { label: "Mijozlar" },
        { label: "Statistika" },
        { label: "Sozlamalar" },
      ],
      ordersLabel: "Jami buyurtmalar",
      ordersValue: "247",
      ordersDelta: "+12%",
      salesLabel: "Sotuvlar",
      salesValue: "980 ming so'm",
      salesDelta: "+18%",
      customersLabel: "Mijozlar",
      customersValue: "186",
      customersDelta: "+9%",
      chartTitle: "Sotuvlar dinamikasi",
      statusTitle: "Buyurtmalar holati",
      status: [
        { label: "Yangi", value: "12", tone: "accent" },
        { label: "Jarayonda", value: "8", tone: "muted" },
        { label: "Yakunlangan", value: "227", tone: "success" },
      ],
    },
  },
  pricing: {
    id: "pricing",
    headline: "Sizga mos tarifni tanlang",
    popularLabel: "Eng ommabop",
    currencySuffix: "so'm",
    freeLabel: "Bepul",
    plans: [
      {
        id: "start",
        name: "Boshlash",
        priceAmount: "0",
        currency: "UZS",
        period: "14 kun",
        features: [
          "Brend ostida Telegram-bot",
          "50 tagacha tovar",
          "Buyurtmalar paneli",
          "Asosiy statistika",
        ],
        cta: { label: "Boshlash", href: "/dashboard" },
      },
      {
        id: "business",
        name: "Biznes",
        priceAmount: "100000",
        currency: "UZS",
        period: "oy",
        popular: true,
        features: [
          "Bir nechta do'kon",
          "Cheksiz tovarlar",
          "Kengaytirilgan analitika",
          "Prioritet qo'llab-quvvatlash",
        ],
        cta: { label: "Tanlash", href: "/dashboard" },
      },
      {
        id: "pro",
        name: "Maxsus",
        priceAmount: "5000000",
        currency: "UZS",
        period: "bir martalik",
        features: [
          "To'liq individual sozlash",
          "Brend ostida maxsus yechim",
          "Integratsiyalar va migratsiya",
          "Ishga tushirishdan keyin qo'llab-quvvatlash",
        ],
        cta: { label: "Bog'lanish", href: "https://t.me/asadbek_d1v" },
      },
    ],
  },
  faq: {
    id: "questions",
    headline: "Ko'p so'raladigan savollar",
    items: [
      {
        id: "what-is-storebox",
        question: "StoreBox nima?",
        answer:
          "StoreBox: Telegram orqali mahsulot sotish uchun platforma. Siz katalog yaratasiz, bot avtomatik ishlaydi, buyurtmalar panelga tushadi.",
      },
      {
        id: "how-create",
        question: "Telegram-do'kon qanday yarataman?",
        answer:
          "Ro'yxatdan o'ting, do'kon sozlamalarini to'ldiring, tovarlarni qo'shing. Bot bir necha daqiqada tayyor bo'ladi.",
      },
      {
        id: "tech-skills",
        question: "Texnik bilimlar kerakmi?",
        answer:
          "Yo'q. Interfeys oddiy: kod yozish shart emas. Bot va katalogni panel orqali boshqarasiz.",
      },
      {
        id: "where-orders",
        question: "Buyurtmalar qayerga keladi?",
        answer:
          "Barcha buyurtmalar boshqaruv paneliga tushadi. Qo'shimcha Telegram bildirishnomalari ham yoqiladi.",
      },
    ],
  },
  finalCta: {
    headline: "Bugunoq o'z Telegram-do'koningizni yarating",
    cta: { label: "Boshlash", href: "/login" },
  },
  footer: {
    tagline: "Telegram orqali savdo qilish uchun zamonaviy yechim",
    columnTitles: {
      product: "Mahsulot",
      help: "Yordam",
      contact: "Bog'lanish",
    },
    columns: {
      product: [
        { label: "Obzor", href: "#overview" },
        { label: "Tariflar", href: "#pricing" },
        { label: "Savollar", href: "#questions" },
      ],
      help: [
        { label: "Savollar", href: "#questions" },
        { label: "Ishni boshlash", href: "/login" },
        { label: "Qo'llab-quvvatlash", href: "https://t.me/asadbek_d1v" },
      ],
      contact: [
        {
          channel: "phone",
          label: "+998 87 848 81 48",
          href: "tel:+998878488148",
        },
        {
          channel: "telegram",
          label: "@asadbek_d1v",
          href: "https://t.me/asadbek_d1v",
        },
        {
          channel: "email",
          label: "asadbek@jumabaev.com",
          href: "mailto:asadbek@jumabaev.com",
        },
      ],
    },
    legal: {
      copyright: "© 2026 StoreBox",
      termsLabel: "Foydalanish shartlari",
      privacyLabel: "Maxfiylik siyosati",
      cookiesLabel: "Cookie haqida",
      terms: "/terms",
      privacy: "/privacy",
      cookies: "/cookies",
    },
  },
};
