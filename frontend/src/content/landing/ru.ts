import type { LandingContent } from "@/types/landing";

export const landingRu: LandingContent = {
  meta: {
    title: "StoreBox: платформа Телеграм-магазина",
    description:
      "Выведите товары в продажу и принимайте заказы автоматически. Создайте свой Телеграм-магазин за несколько минут.",
    siteUrl: "https://storebox.com.uz",
  },
  header: {
    logoAlt: "StoreBox",
    nav: [
      { id: "overview", label: "Обзор", href: "#overview" },
      { id: "pricing", label: "Тарифы", href: "#pricing" },
      { id: "questions", label: "Вопросы", href: "#questions" },
    ],
    login: { label: "Войти", href: "/login" },
    cta: { label: "Начать", href: "/login" },
  },
  hero: {
    title: {
      before: "Свой ",
      accent: "Телеграм-магазин для бизнеса",
    },
    subtitle:
      "Выведите товары в продажу и принимайте заказы автоматически",
    primaryCta: { label: "Создать магазин", href: "/login" },
    secondaryCta: { label: "Как это работает?", href: "#overview" },
    mock: {
      botName: "MyShop bot",
      onlineLabel: "в сети",
      cartLabel: "Корзина (2)",
      products: [
        { name: "Наушники", price: "450 000 сум", image: "/images/landing/headphones.jpg" },
        { name: "Часы", price: "890 000 сум", image: "/images/landing/watch.jpg" },
        { name: "Худи", price: "320 000 сум", image: "/images/landing/hoodie.jpg" },
        { name: "Кроссовки", price: "1 200 000 сум", image: "/images/landing/sneakers.jpg" },
      ],
      toast: { text: "Новый заказ", amount: "2 097 000 сум" },
    },
  },
  features: {
    id: "features",
    headline: "Упрощаем продажи",
    items: [
      {
        icon: "bot",
        title: "Личный бот",
        description:
          "Телеграм-бот с именем вашего бренда. Клиенты заказывают напрямую.",
      },
      {
        icon: "layout-grid",
        title: "Каталог товаров",
        description:
          "Удобный каталог с фото, ценами и описаниями. Фильтры и категории поддерживаются.",
      },
      {
        icon: "bell",
        title: "Автоматические заказы",
        description:
          "Мгновенные уведомления о каждом заказе. Статусы в одном месте.",
      },
      {
        icon: "chart",
        title: "Панель управления",
        description: "Продажи, склад и статистика клиентов в одной панели.",
      },
    ],
  },
  howItWorks: {
    id: "overview",
    headline: "Запустите магазин всего за 3 шага",
    steps: [
      {
        n: 1,
        title: "Настройте магазин",
        description: "Укажите данные магазина и добавьте товары",
      },
      {
        n: 2,
        title: "Получите Телеграм-бота",
        description: "Готовый бот создаётся автоматически, делитесь и продавайте",
      },
      {
        n: 3,
        title: "Принимайте заказы",
        description: "Когда клиент оформит заказ, вы получите уведомление",
      },
    ],
    dashboardMock: {
      pageTitle: "Главная",
      periodLabel: "Последние 30 дней",
      sidebar: [
        { label: "Главная" },
        { label: "Заказы", badge: "12" },
        { label: "Товары" },
        { label: "Каталог" },
        { label: "Клиенты" },
        { label: "Статистика" },
        { label: "Настройки" },
      ],
      ordersLabel: "Всего заказов",
      ordersValue: "247",
      ordersDelta: "+12%",
      salesLabel: "Продажи",
      salesValue: "980 тыс. сум",
      salesDelta: "+18%",
      customersLabel: "Клиенты",
      customersValue: "186",
      customersDelta: "+9%",
      chartTitle: "Динамика продаж",
      statusTitle: "Статус заказов",
      status: [
        { label: "Новые", value: "12", tone: "accent" },
        { label: "В работе", value: "8", tone: "muted" },
        { label: "Завершённые", value: "227", tone: "success" },
      ],
    },
  },
  pricing: {
    id: "pricing",
    headline: "Выберите подходящий тариф",
    popularLabel: "Самый популярный",
    currencySuffix: "сум",
    freeLabel: "Бесплатно",
    plans: [
      {
        id: "start",
        name: "Старт",
        priceAmount: "0",
        currency: "UZS",
        period: "14 дней",
        features: [
          "Телеграм-бот под бренд",
          "До 50 товаров",
          "Панель заказов",
          "Базовая статистика",
        ],
        cta: { label: "Начать", href: "/dashboard" },
      },
      {
        id: "business",
        name: "Бизнес",
        priceAmount: "100000",
        currency: "UZS",
        period: "мес",
        popular: true,
        features: [
          "Несколько магазинов",
          "Безлимит товаров",
          "Расширенная аналитика",
          "Приоритетная поддержка",
        ],
        cta: { label: "Выбрать", href: "/dashboard" },
      },
      {
        id: "pro",
        name: "Индивидуальный",
        priceAmount: "5000000",
        currency: "UZS",
        period: "разово",
        features: [
          "Полная индивидуальная настройка",
          "Решение под ваш бренд",
          "Интеграции и миграция",
          "Сопровождение после запуска",
        ],
        cta: { label: "Связаться", href: "https://t.me/asadbek_d1v" },
      },
    ],
  },
  faq: {
    id: "questions",
    headline: "Частые вопросы",
    items: [
      {
        id: "what-is-storebox",
        question: "Что такое StoreBox?",
        answer:
          "StoreBox: платформа для продажи товаров через Телеграм. Вы создаёте каталог, бот работает автоматически, заказы поступают в панель.",
      },
      {
        id: "how-create",
        question: "Как создать Телеграм-магазин?",
        answer:
          "Зарегистрируйтесь, заполните настройки магазина и добавьте товары. Бот будет готов за несколько минут.",
      },
      {
        id: "tech-skills",
        question: "Нужны ли технические знания?",
        answer:
          "Нет. Интерфейс простой: код писать не нужно. Ботом и каталогом управляете через панель.",
      },
      {
        id: "where-orders",
        question: "Куда приходят заказы?",
        answer:
          "Все заказы поступают в панель управления. Дополнительно можно включить Телеграм-уведомления.",
      },
    ],
  },
  finalCta: {
    headline: "Создайте свой Телеграм-магазин уже сегодня",
    cta: { label: "Начать", href: "/login" },
  },
  footer: {
    tagline: "Современное решение для продаж через Телеграм",
    columnTitles: {
      product: "Продукт",
      help: "Помощь",
      contact: "Связаться",
    },
    columns: {
      product: [
        { label: "Обзор", href: "#overview" },
        { label: "Тарифы", href: "#pricing" },
        { label: "Вопросы", href: "#questions" },
      ],
      help: [
        { label: "Вопросы", href: "#questions" },
        { label: "Начать работу", href: "/login" },
        { label: "Поддержка", href: "https://t.me/asadbek_d1v" },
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
      termsLabel: "Условия использования",
      privacyLabel: "Политика конфиденциальности",
      cookiesLabel: "Уведомление о cookie",
      terms: "/terms",
      privacy: "/privacy",
      cookies: "/cookies",
    },
  },
};
