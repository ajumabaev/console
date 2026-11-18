import type { Locale } from "@/market/lib/i18n/locale";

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

type LegalCopy = {
  faqIntro: string;
  faqItems: FaqItem[];
  shippingNotice: CareNotice;
  terms: LegalDoc;
  privacy: LegalDoc;
  cookies: LegalDoc;
};

const CONTACT = "hello@storebox.uz";
const UPDATED = "19 September 2026";
const UPDATED_RU = "19 сентября 2026";
const UPDATED_UZ = "19-sentabr 2026";

const en: LegalCopy = {
  faqIntro:
    "Short answers about ordering ordering in StoreBox Telegram stores and pickup via BTS Express. For anything else, use Contact in the menu or write to hello@storebox.uz.",
  faqItems: [
    {
      id: "orders",
      question: "How do I place an order?",
      answer:
        "Open StoreBox in Telegram, choose products, add them to the cart, then go to checkout. Sign in with Telegram if asked, choose a BTS Express pickup point, confirm the recipient and pay with the method you select.",
    },
    {
      id: "payment",
      question: "Which payment methods do you accept?",
      answer:
        "At checkout you may pay with Click, Payme or a bank card when those methods are enabled. Payment is taken when you confirm the order. Unpaid orders may expire after the payment window.",
    },
    {
      id: "shipping",
      question: "How does delivery work?",
      answer:
        "Orders are prepared for pickup at a BTS Express branch in Uzbekistan that you choose at checkout. We will notify you when the order is ready. Courier delivery may appear later when enabled; options marked “soon” cannot be selected yet.",
    },
    {
      id: "safety",
      question: "What should I know about the pieces?",
      answer:
        "Each product page describes materials, fit and care. We sell curated fashion and lifestyle pieces as shown. Follow any care notes on the item page.",
    },
    {
      id: "contact",
      question: "How can I reach StoreBox?",
      answer:
        "Use Contact in the app (Telegram, email or phone). We reply during business hours on working days.",
    },
  ],
  shippingNotice: {
    paragraphs: [
      "Pickup at a BTS Express branch in Uzbekistan is the main fulfilment method when shown at checkout.",
      "Choose region, city and branch carefully. We will tell you when the order is ready for collection.",
      "If an item needs more time to prepare, we will say so before or right after you confirm the order.",
    ],
  },
  terms: {
    intro:
      "These Terms of Use govern access to the StoreBox store in Telegram and on the web, and any order you place with us. By using StoreBox, you agree to these terms.",
    updated: UPDATED,
    sections: [
      {
        heading: "Who we are",
        paragraphs: [
          "StoreBox is a Telegram store platform for adult shoppers in Uzbekistan and related customers. The storefront runs as a Telegram Mini App and related website. Prices may be shown in USD, UZS or EUR according to your preference.",
          `Questions about these terms: use Contact in the app (Telegram, email or phone) or write to ${CONTACT}.`,
        ],
      },
      {
        heading: "Eligibility and accounts",
        paragraphs: [
          "You must be able to form a binding contract under applicable law to place an order. StoreBox is for adult shoppers. Checkout requires a signed-in account.",
          "You sign in through Telegram when using the Mini App (and related flows we enable). You are responsible for access to your Telegram account and for activity under your StoreBox session.",
          "In your profile you may keep a display name, contact details, language (English, Russian or Uzbek) and display currency. We may suspend access if we reasonably believe these terms are breached or the service is misused.",
        ],
      },
      {
        heading: "Using StoreBox",
        paragraphs: [
          "You may use StoreBox for personal shopping in Telegram storefronts and related enquiries. You must not misuse the service, disrupt it, scrape it in a way that harms performance, or access it other than through the interfaces we provide.",
          "Catalogue content, prices, stock and promotions may change without prior notice. We may temporarily restrict access for maintenance or security.",
        ],
      },
      {
        heading: "Orders, prices and payment",
        paragraphs: [
          "Placing an order is an offer to buy the selected items. We accept the order when payment is confirmed and an order confirmation is issued. Until then we may decline or cancel if an item is unavailable, payment fails, pricing or stock data is clearly wrong, or we reasonably suspect fraud.",
          "Prices are shown in your chosen currency using rates configured for the store. The currency charged is the one confirmed at checkout.",
          "Payment methods at checkout may include Click, Payme and bank card, depending on what is enabled. Payment runs through the selected provider. Unpaid orders may expire if payment is not completed in time.",
        ],
      },
      {
        heading: "Delivery and pickup",
        paragraphs: [
          "Fulfilment options at checkout apply to your order. Pickup at a BTS Express branch in Uzbekistan is offered where shown. Courier or other methods appear only when enabled; options marked unavailable or coming soon cannot be selected.",
          "You must provide accurate recipient and pickup details. Risk in the goods passes according to the method and applicable law once the order is handed to you or arranged with the carrier. Shipping may be complimentary where stated for the order.",
        ],
      },
      {
        heading: "Order support",
        paragraphs: [
          "If you have a question about an order, payment confirmation, pickup readiness or the details you entered at checkout, contact us with your order number. We reply through the channels listed under Contact and help within our shop hours.",
        ],
      },
      {
        heading: "Intellectual property",
        paragraphs: [
          "The StoreBox name, mark, photographs, product texts, design and software belong to StoreBox or its licensors. You may use them only as needed to browse and order. Copying, redistributing or commercially exploiting store content without prior written permission is not allowed.",
        ],
      },
      {
        heading: "Liability",
        paragraphs: [
          "We aim to run StoreBox reliably, but we do not warrant that the service will be uninterrupted or error-free, or free of issues outside our reasonable control. To the fullest extent permitted by law, we are not liable for indirect or consequential loss from use of the store or from delays outside our control (including carriers and payment providers).",
          "Nothing in these terms excludes liability that cannot be excluded under the laws of the Republic of Uzbekistan or other mandatory rules that apply to you.",
        ],
      },
      {
        heading: "Governing law",
        paragraphs: [
          "These terms are governed by the laws of the Republic of Uzbekistan. Disputes are subject to the courts of Uzbekistan, without prejudice to mandatory consumer rights you may have where you live.",
        ],
      },
      {
        heading: "Changes",
        paragraphs: [
          "We may update these terms when the store, delivery, payment or legal requirements change. The date at the top shows the latest revision. Continued use after an update means you accept the revised terms for later use and orders. Material changes that affect an open order will be handled fairly under applicable law.",
        ],
      },
    ],
  },
  privacy: {
    intro:
      "This Privacy Policy explains what personal data StoreBox processes when you use our Telegram Mini App and related storefront, why we process it, and the choices you have.",
    updated: UPDATED,
    sections: [
      {
        heading: "Controller and contact",
        paragraphs: [
          `StoreBox is the controller of personal data processed through this store. To exercise your rights or ask a privacy question, use Contact in the app or email ${CONTACT}.`,
        ],
      },
      {
        heading: "Data we process",
        paragraphs: [
          "Account and identity: Telegram user identifiers and profile fields Telegram shares when you open the Mini App, plus display name, email and phone you provide for orders or profile.",
          "Preferences: language (English, Russian or Uzbek), preferred display currency, and related settings.",
          "Orders and pickup: cart and order contents, amounts and currency, payment status, recipient details, and BTS Express pickup fields (region, city, branch and related contacts). Order history is kept so you can review past purchases.",
          "Technical and security data: device and session signals needed to keep the Mini App and sessions secure.",
          "On-device storage: language, currency, recently viewed products, checkout drafts and similar local or session data as described in our Cookies notice.",
          "First-party analytics: page and product views, cart and checkout events, search and session activity, linked to a guest or account identifier we generate. We do not use third-party advertising pixels in the store.",
          "Messages: transactional notices about orders or security (for example via Telegram or email). We do not run a marketing newsletter subscription in the Mini App by default.",
        ],
      },
      {
        heading: "Purposes and legal bases",
        paragraphs: [
          "We process data to run the store (browse, cart, account, checkout, BTS pickup coordination), take and confirm payment, send order and security messages, keep the service secure, understand usage to improve StoreBox, and meet bookkeeping and legal duties.",
          "Where the law requires a basis, we rely on performance of a contract (orders and account), legitimate interests (security, service improvement, first-party analytics in aggregate form), and consent where required.",
        ],
      },
      {
        heading: "Sharing",
        paragraphs: [
          "We share data only with processors needed to run StoreBox: hosting, messaging (including Telegram where you use the Mini App), payment providers you choose at checkout (such as Click, Payme or card processors), and BTS Express (or successor carriers) for pickup directory and fulfilment.",
          "Telegram processes authentication and Mini App data under its own terms when you use Telegram.",
          "We do not sell personal data. We may disclose information if required by law or to protect rights, safety and the integrity of the service.",
        ],
      },
      {
        heading: "Retention",
        paragraphs: [
          "Account data is kept while your account is active and as needed afterward for legal and dispute purposes. Order records are retained for commerce, tax and other legal retention periods.",
          "On-device data remains until you clear site or Telegram WebView storage. Security logs are kept only as long as needed for security and retention rules we apply internally.",
          "Unpaid orders may be cancelled automatically after the payment window expires.",
        ],
      },
      {
        heading: "Your rights",
        paragraphs: [
          "Subject to applicable law, you may request access to, correction of, or deletion of personal data we hold, or object to certain processing. Contact us as above; we will respond within a reasonable time. Some data must be kept where the law requires (for example completed orders).",
          "You can update profile details in the app. Clearing cookies or WebView storage may reset language, empty local cart drafts or sign you out on that device.",
        ],
      },
      {
        heading: "Adults only",
        paragraphs: [
          "StoreBox is a Telegram store platform for adult shoppers. We do not knowingly collect children’s personal data for marketing. Orders and accounts are for adults. If you believe a minor has provided data inappropriately, contact us and we will take appropriate steps.",
        ],
      },
      {
        heading: "Security and international aspects",
        paragraphs: [
          "We focus on customers in Uzbekistan; providers may process data where they host infrastructure. We use appropriate technical and organisational measures to protect personal data.",
          "No internet transmission is completely secure. Protect access to your Telegram account and devices.",
        ],
      },
      {
        heading: "Changes",
        paragraphs: [
          "We may update this Privacy Policy when our practices or legal requirements change. The date above shows the latest revision. The current version is always published on this page.",
        ],
      },
    ],
  },
  cookies: {
    intro:
      "This notice describes cookies and similar storage StoreBox uses so the store can function, remember your choices and understand usage. It forms part of our Privacy Policy.",
    updated: UPDATED,
    sections: [
      {
        heading: "How we use cookies and similar storage",
        paragraphs: [
          "A cookie is a small file stored by your browser or Telegram WebView. We also use local storage and session storage on your device. We use these for essential storefront operation, preferences and first-party analytics. We do not place third-party advertising or social tracking cookies in StoreBox.",
        ],
      },
      {
        heading: "Essential cookies",
        paragraphs: [
          "storebox-locale — remembers the language you chose (English, Russian or Uzbek) for up to one year (SameSite=Lax). Without it, language is taken from the URL and browser settings.",
          "storebox_access and storebox_refresh — httpOnly authentication cookies when a web session is used, so the session stays secure without exposing tokens to page scripts. Clearing them signs you out on that browser.",
        ],
      },
      {
        heading: "Local and session storage",
        paragraphs: [
          "storebox-currency — preferred display currency (USD, UZS or EUR) when not signed in.",
          "storebox-recently-viewed — product references for the recently viewed block on this device only.",
          "storebox-cart-cache — short-lived cache of cart contents for a smoother experience in the current tab.",
          "storebox-pickup — last BTS Express pickup selection drafted at checkout on this device.",
          "storebox-checkout-recipient — recipient name and phone drafted at checkout on this device.",
          "storebox-pulse-guest, storebox-pulse-session, storebox-pulse-q and related keys — support first-party analytics without advertising networks.",
        ],
      },
      {
        heading: "Your choices",
        paragraphs: [
          "You can delete cookies and site data in your browser or Telegram WebView settings. After that you may need to choose language again, local drafts may be cleared, and you may need to sign in again.",
          "Strict blocking of all cookies may prevent sign-in from working where authentication cookies are required for a web session.",
        ],
      },
      {
        heading: "Changes",
        paragraphs: [
          "If we add new cookies or change how storage is used, we will update this page. For the wider picture of personal data, see the Privacy Policy. Related: Terms of Use.",
        ],
      },
    ],
  },
};

const ru: LegalCopy = {
  faqIntro:
    "Кратко о заказах в магазинах StoreBox в Telegram и получении через BTS Express. Если нужно больше — откройте «Контакты» или напишите на hello@storebox.uz.",
  faqItems: [
    {
      id: "orders",
      question: "Как оформить заказ?",
      answer:
        "Откройте StoreBox в Telegram, выберите товары, добавьте их в корзину и перейдите к оформлению. При необходимости войдите через Telegram, выберите пункт BTS Express, подтвердите получателя и оплатите выбранным способом.",
    },
    {
      id: "payment",
      question: "Какие способы оплаты принимаются?",
      answer:
        "В оформлении доступны Click, Payme и банковская карта — если способ включён для магазина. Оплата списывается при подтверждении заказа. Неоплаченные заказы могут истечь по сроку оплаты.",
    },
    {
      id: "shipping",
      question: "Как работает доставка?",
      answer:
        "Заказы готовятся к получению в отделении BTS Express в Узбекистане, которое вы выбираете при оформлении. Мы сообщим, когда заказ можно забрать. Курьерская доставка может появиться позже; варианты «скоро» выбрать нельзя.",
    },
    {
      id: "safety",
      question: "Что важно знать о вещах?",
      answer:
        "На странице каждого изделия — материалы, посадка и уход. Мы продаём отобранные fashion и lifestyle вещи как в описании. Следуйте пометкам по уходу.",
    },
    {
      id: "contact",
      question: "Как связаться с StoreBox?",
      answer:
        "Через «Контакты» в приложении (Telegram, почта или телефон). Отвечаем в рабочие часы по будням.",
    },
  ],
  shippingNotice: {
    paragraphs: [
      "Основной способ получения — пункт BTS Express в Узбекистане, если он показан при оформлении.",
      "Внимательно выберите регион, город и отделение. Мы сообщим, когда заказ будет готов к выдаче.",
      "Если товару нужно больше времени на подготовку, мы скажем об этом до или сразу после подтверждения заказа.",
    ],
  },
  terms: {
    intro:
      "Настоящие Условия использования регулируют доступ к магазину StoreBox в Telegram и на сайте, а также любой заказ у нас. Пользуясь StoreBox, вы соглашаетесь с этими условиями.",
    updated: UPDATED_RU,
    sections: [
      {
        heading: "Кто мы",
        paragraphs: [
          "StoreBox — платформа Telegram-магазинов для взрослых покупателей в Узбекистане и связанных клиентов. Витрина работает как Telegram Mini App и связанный веб-магазин. Цены могут показываться в USD, UZS или EUR в зависимости от настроек.",
          `Вопросы по условиям: «Контакты» в приложении (Telegram, почта или телефон) либо ${CONTACT}.`,
        ],
      },
      {
        heading: "Правоспособность и аккаунт",
        paragraphs: [
          "Чтобы оформить заказ, вы должны быть способны заключать договор по применимому праву. StoreBox — для взрослых покупателей. Для оформления нужен вход в аккаунт.",
          "Вход выполняется через Telegram при использовании Mini App (и связанных сценариев, которые мы включаем). Вы отвечаете за доступ к своему Telegram и за действия в сессии StoreBox.",
          "В профиле можно хранить имя, контакты, язык (английский, русский или узбекский) и валюту отображения. Мы можем ограничить доступ, если разумно полагаем, что условия нарушаются или сервис используется недобросовестно.",
        ],
      },
      {
        heading: "Пользование StoreBox",
        paragraphs: [
          "StoreBox можно использовать для личных покупок в Telegram-магазинах и связанных обращений. Запрещены злоупотребление сервисом, попытки его нарушить, вредный парсинг и доступ иначе, чем через наши интерфейсы.",
          "Каталог, цены, наличие и акции могут меняться без предварительного уведомления. Мы можем временно ограничивать доступ ради обслуживания или безопасности.",
        ],
      },
      {
        heading: "Заказы, цены и оплата",
        paragraphs: [
          "Оформление заказа — предложение купить выбранные товары. Мы принимаем заказ, когда оплата подтверждена и выдано подтверждение. До этого мы можем отклонить или отменить заказ, если товара нет, оплата не проходит, цена или остатки явно ошибочны, либо есть разумные подозрения в мошенничестве.",
          "Цены показываются в выбранной валюте по курсам магазина. К оплате применяется валюта, подтверждённая при оформлении.",
          "Способы оплаты: Click, Payme и банковская карта — в зависимости от того, что включено. Оплата идёт через выбранного провайдера. Неоплаченные заказы могут истечь по сроку.",
        ],
      },
      {
        heading: "Доставка и получение",
        paragraphs: [
          "К заказу применяются способы, доступные при оформлении. Получение в отделении BTS Express в Узбекистане предлагается, где показано. Курьер и другие способы — только если включены; варианты «недоступно» или «скоро» выбрать нельзя.",
          "Укажите точные данные получателя и пункта выдачи. Риск случайной гибели товара переходит по правилам выбранного способа и закона после передачи вам или перевозчику. Доставка может быть бесплатной, если это указано для заказа.",
        ],
      },
      {
        heading: "Вопросы по заказу",
        paragraphs: [
          "Если есть вопрос по заказу, подтверждению оплаты, готовности к выдаче или данным, указанным при оформлении, напишите нам номер заказа. Отвечаем через каналы в разделе «Контакты» в рабочие часы магазина.",
        ],
      },
      {
        heading: "Интеллектуальная собственность",
        paragraphs: [
          "Имя StoreBox, знак, фотографии, описания товаров, дизайн и программное обеспечение принадлежат StoreBox или лицензиарам. Их можно использовать только для просмотра и заказа. Копирование, распространение или коммерческое использование контента без предварительного письменного согласия запрещены.",
        ],
      },
      {
        heading: "Ответственность",
        paragraphs: [
          "Мы стремимся к стабильной работе StoreBox, но не гарантируем бесперебойность и отсутствие ошибок, а также проблем вне нашего разумного контроля. В максимальной мере, допускаемой законом, мы не отвечаем за косвенные убытки от использования магазина или задержек вне нашего контроля (включая перевозчиков и платёжных провайдеров).",
          "Ничто в этих условиях не исключает ответственность, которую нельзя исключить по законам Республики Узбекистан или иным обязательным нормам.",
        ],
      },
      {
        heading: "Применимое право",
        paragraphs: [
          "Условия регулируются законодательством Республики Узбекистан. Споры подлежат рассмотрению судами Узбекистана без ущерба для обязательных прав потребителя по месту вашего проживания.",
        ],
      },
      {
        heading: "Изменения",
        paragraphs: [
          "Мы можем обновлять условия при изменении магазина, доставки, оплаты или требований закона. Дата вверху — последняя редакция. Продолжение пользования после обновления означает согласие с новой редакцией для последующих заказов. Существенные изменения по уже открытому заказу будут урегулированы справедливо по закону.",
        ],
      },
    ],
  },
  privacy: {
    intro:
      "Настоящая Политика конфиденциальности объясняет, какие персональные данные обрабатывает StoreBox при использовании Telegram Mini App и связанной витрины, зачем мы это делаем и какие у вас есть возможности.",
    updated: UPDATED_RU,
    sections: [
      {
        heading: "Оператор и контакты",
        paragraphs: [
          `StoreBox — оператор персональных данных, обрабатываемых через этот магазин. Чтобы реализовать права или задать вопрос о конфиденциальности, используйте «Контакты» в приложении или напишите на ${CONTACT}.`,
        ],
      },
      {
        heading: "Какие данные мы обрабатываем",
        paragraphs: [
          "Аккаунт и личность: идентификаторы и поля профиля Telegram, которыми платформа делится при открытии Mini App, а также имя, почта и телефон, которые вы указываете для заказа или профиля.",
          "Предпочтения: язык (английский, русский или узбекский), валюта отображения и связанные настройки.",
          "Заказы и получение: состав корзины и заказа, суммы и валюта, статус оплаты, данные получателя и поля пункта BTS Express (регион, город, отделение и связанные контакты). История заказов хранится, чтобы вы могли смотреть прошлые покупки.",
          "Технические и безопасные данные: сигналы устройства и сессии, нужные для защиты Mini App и сессий.",
          "Данные на устройстве: язык, валюта, недавно просмотренные товары и аналогичные данные в local/session storage — как в уведомлении о cookies.",
          "Собственная аналитика: просмотры страниц и товаров, события корзины и оформления, поиск и сессия, связанные с гостевым или аккаунтным идентификатором. Рекламных пикселей третьих сторон в магазине нет.",
          "Сообщения: транзакционные уведомления о заказах или безопасности (например через Telegram или почту). Маркетинговой рассылки по умолчанию в Mini App нет.",
        ],
      },
      {
        heading: "Цели и правовые основания",
        paragraphs: [
          "Мы обрабатываем данные, чтобы вести магазин (просмотр, корзина, аккаунт, оформление, координация получения в BTS), принимать и подтверждать оплату, отправлять сообщения по заказам и безопасности, защищать сервис, понимать использование для улучшения StoreBox и выполнять бухгалтерские и законные обязанности.",
          "Где закон требует основание, мы опираемся на исполнение договора (заказы и аккаунт), законный интерес (безопасность, улучшение сервиса, агрегированная аналитика) и согласие — где оно необходимо.",
        ],
      },
      {
        heading: "Передача данных",
        paragraphs: [
          "Данные передаются только обработчикам, нужным для работы StoreBox: хостинг, сообщения (включая Telegram при использовании Mini App), платёжные провайдеры, выбранные при оплате (Click, Payme или карточный процессор), и BTS Express (или преемники) для справочника пунктов и выдачи.",
          "Telegram обрабатывает данные аутентификации и Mini App по своим правилам, когда вы пользуетесь Telegram.",
          "Мы не продаём персональные данные. Раскрытие возможно по закону или для защиты прав, безопасности и целостности сервиса.",
        ],
      },
      {
        heading: "Сроки хранения",
        paragraphs: [
          "Данные аккаунта хранятся, пока аккаунт активен, и далее — сколько нужно для закона и споров. Записи о заказах — в сроки, нужные для торговли, налогов и иных юридических требований.",
          "Данные на устройстве остаются, пока вы не очистите хранилище браузера или WebView Telegram. Журналы безопасности хранятся только столько, сколько нужно по нашим правилам.",
          "Неоплаченные заказы могут быть автоматически отменены после истечения окна оплаты.",
        ],
      },
      {
        heading: "Ваши права",
        paragraphs: [
          "По применимому праву вы можете запросить доступ, исправление или удаление персональных данных либо возразить против определённой обработки. Свяжитесь с нами; мы ответим в разумный срок. Часть данных нужно хранить по закону (например завершённые заказы).",
          "Профиль можно обновить в приложении. Очистка cookies или хранилища WebView может сбросить язык, очистить локальные черновики или потребовать повторный вход.",
        ],
      },
      {
        heading: "Только для взрослых",
        paragraphs: [
          "StoreBox — платформа Telegram-магазинов для взрослых покупателей. Мы сознательно не собираем персональные данные детей для маркетинга. Аккаунты и заказы предназначены для взрослых. Если считаете, что несовершеннолетний передал данные ненадлежащим образом, напишите нам — мы примем меры.",
        ],
      },
      {
        heading: "Безопасность и трансграничные аспекты",
        paragraphs: [
          "Мы ориентируемся на покупателей в Узбекистане; провайдеры могут обрабатывать данные там, где размещена инфраструктура. Мы применяем разумные технические и организационные меры защиты.",
          "Передача данных через интернет не бывает абсолютно безопасной. Защищайте доступ к Telegram и устройствам.",
        ],
      },
      {
        heading: "Изменения",
        paragraphs: [
          "Мы можем обновлять Политику конфиденциальности при изменении практик или требований закона. Дата выше — последняя редакция. Актуальная версия всегда на этой странице.",
        ],
      },
    ],
  },
  cookies: {
    intro:
      "В этом уведомлении описаны cookies и похожие технологии, которые StoreBox использует, чтобы магазин работал, помнил ваши настройки и понимал использование. Оно является частью Политики конфиденциальности.",
    updated: UPDATED_RU,
    sections: [
      {
        heading: "Как мы используем cookies и похожее хранилище",
        paragraphs: [
          "Cookie — небольшой файл в браузере или WebView Telegram. Мы также используем local storage и session storage. Это нужно для работы витрины, предпочтений и собственной аналитики. Рекламных и социальных трекинговых cookies третьих сторон в StoreBox нет.",
        ],
      },
      {
        heading: "Необходимые cookies",
        paragraphs: [
          "storebox-locale — запоминает выбранный язык (английский, русский или узбекский) до одного года (SameSite=Lax). Без него язык берётся из адреса и настроек браузера.",
          "storebox_access и storebox_refresh — httpOnly-cookies аутентификации при веб-сессии, чтобы сессия оставалась защищённой. Их удаление завершает сессию в этом браузере.",
        ],
      },
      {
        heading: "Local и session storage",
        paragraphs: [
          "storebox-currency — валюта отображения (USD, UZS или EUR) без входа.",
          "storebox-recently-viewed — недавно просмотренные товары только на этом устройстве.",
          "storebox-cart-cache — краткий кэш корзины для плавной работы во вкладке.",
          "storebox-pickup — черновик выбора пункта BTS Express при оформлении на этом устройстве.",
          "storebox-checkout-recipient — имя и телефон получателя, сохранённые при оформлении на этом устройстве.",
          "storebox-pulse-guest, storebox-pulse-session, storebox-pulse-q и связанные ключи — собственная аналитика без рекламных сетей.",
        ],
      },
      {
        heading: "Ваш выбор",
        paragraphs: [
          "Cookies и данные сайта можно удалить в настройках браузера или WebView Telegram. После этого может понадобиться снова выбрать язык, локальные черновики могут очиститься, и потребуется повторный вход.",
          "Полная блокировка всех cookies может помешать входу, если для веб-сессии нужны cookies аутентификации.",
        ],
      },
      {
        heading: "Изменения",
        paragraphs: [
          "Если появятся новые cookies или изменится использование хранилища, мы обновим эту страницу. О персональных данных в целом — в Политике конфиденциальности. См. также Условия использования.",
        ],
      },
    ],
  },
};

const uz: LegalCopy = {
  faqIntro:
    "StoreBox da Telegram doʻkon buyurtma qilish hamda BTS Express orqali olish haqida qisqa javoblar. Qoʻshimcha savol uchun Aloqa yoki hello@storebox.uz.",
  faqItems: [
    {
      id: "orders",
      question: "Buyurtmani qanday beraman?",
      answer:
        "Telegramda StoreBox ni oching, mahsulotlarni tanlang, savatga qoʻshing va rasmiylashtirishga oʻting. Kerak boʻlsa Telegram orqali kiring, BTS Express punktini tanlang, qabul qiluvchini tasdiqlang va toʻlov usulini tanlang.",
    },
    {
      id: "payment",
      question: "Qanday toʻlov usullari bor?",
      answer:
        "Rasmiylashtirishda Click, Payme yoki bank kartasi — doʻkon uchun yoqilganida. Toʻlov buyurtma tasdiqlanganda olinadi. Toʻlanmagan buyurtmalar muddati tugashi mumkin.",
    },
    {
      id: "shipping",
      question: "Yetkazib berish qanday ishlaydi?",
      answer:
        "Buyurtmalar Oʻzbekistondagi BTS Express punktidan olish uchun tayyorlanadi — checkoutda tanlaysiz. Tayyor boʻlganda xabar beramiz. Kuryer keyinroq yoqilishi mumkin; «tez orada» deb belgilangan usulni tanlab boʻlmaydi.",
    },
    {
      id: "safety",
      question: "Buyumlar haqida nimalarni bilish kerak?",
      answer:
        "Har bir sahifada material, oʻlchov va parvarish koʻrsatiladi. Tanlangan fashion va lifestyle buyumlarni tavsifdagi kabi sotamiz. Parvarish eslatmalariga amal qiling.",
    },
    {
      id: "contact",
      question: "StoreBox bilan qanday bogʻlanaman?",
      answer:
        "Ilovadagi Aloqa orqali (Telegram, pochta yoki telefon). Ish kunlari ish soatlarida javob beramiz.",
    },
  ],
  shippingNotice: {
    paragraphs: [
      "Asosiy usul — checkoutda koʻrsatilgan Oʻzbekistondagi BTS Express punktidan olish.",
      "Viloyat, shahar va boʻlimni diqqat bilan tanlang. Buyurtma olishga tayyor boʻlganda xabar beramiz.",
      "Tayyorlash koʻproq vaqt olsa, buyurtma tasdiqlanishidan oldin yoki darhol keyin aytamiz.",
    ],
  },
  terms: {
    intro:
      "Ushbu Foydalanish shartlari Telegramdagi va vebdagi StoreBox doʻkonidan foydalanish hamda bizga berilgan buyurtmalarni tartibga soladi. StoreBox dan foydalanib, siz ushbu shartlarga rozilik bildirasiz.",
    updated: UPDATED_UZ,
    sections: [
      {
        heading: "Biz kimiz",
        paragraphs: [
          "StoreBox — Oʻzbekistondagi kattalar va bogʻliq xaridorlar uchun Telegram doʻkon platformasi. Vitrina Telegram Mini App va bogʻliq veb-doʻkon sifatida ishlaydi. Narxlar sozlamaga qarab USD, UZS yoki EUR da koʻrsatilishi mumkin.",
          `Shartlar boʻyicha savollar: ilovadagi Aloqa (Telegram, pochta yoki telefon) yoki ${CONTACT}.`,
        ],
      },
      {
        heading: "Huquqiy layoqat va akkaunt",
        paragraphs: [
          "Buyurtma berish uchun amaldagi qonun boʻyicha shartnoma tuzishga qodir boʻlishingiz kerak. Buyurtmalar kattalar uchun. Rasmiylashtirish uchun akkauntga kirish kerak.",
          "Mini App da kirish Telegram orqali amalga oshiriladi. Telegram akkauntingizga kirish va StoreBox sessiyasidagi harakatlar uchun javobgarsiz.",
          "Profilida ism, aloqa, til (ingliz, rus yoki oʻzbek) va koʻrsatish valyutasini saqlashingiz mumkin. Shartlar buzilsa yoki xizmat notoʻgʻri ishlatilsa, kirishni cheklashimiz mumkin.",
        ],
      },
      {
        heading: "StoreBox dan foydalanish",
        paragraphs: [
          "StoreBox ni shaxsiy xarid va bogʻliq soʻrovlar uchun ishlatishingiz mumkin. Xizmatni suiisteʼmol qilish, buzish, zararli skreyping yoki berilgan interfeyslardan boshqa yoʻl bilan kirish mumkin emas.",
          "Katalog, narxlar, qoldiq va aksiyalar oldindan ogohlantirmasdan oʻzgarishi mumkin. Texnik xizmat yoki xavfsizlik uchun vaqtincha cheklashimiz mumkin.",
        ],
      },
      {
        heading: "Buyurtmalar, narxlar va toʻlov",
        paragraphs: [
          "Buyurtma berish — tanlangan tovarlarni sotib olish taklifi. Toʻlov tasdiqlanib, tasdiqnoma berilganda qabul qilamiz. Shu paytgacha tovar yoʻqligi, toʻlov muvaffaqiyatsizligi, aniq xato narx/qoldiq yoki firibgarlik shubhasi boʻlsa, rad etish yoki bekor qilishimiz mumkin.",
          "Narxlar tanlangan valyutada, doʻkon kurslari boʻyicha koʻrsatiladi. Undiriladigan valyuta — checkoutda tasdiqlangan valyuta.",
          "Toʻlov usullari: Click, Payme va bank kartasi — yoqilganiga qarab. Toʻlov tanlangan provayder orqali. Toʻlanmagan buyurtmalar muddati tugashi mumkin.",
        ],
      },
      {
        heading: "Yetkazib berish va olish",
        paragraphs: [
          "Buyurtmaga checkoutda mavjud usullar qoʻllanadi. Oʻzbekistondagi BTS Express punktidan olish koʻrsatilgan joyda taklif etiladi. Kuryer va boshqalar faqat yoqilganda; «mavjud emas» yoki «tez orada» usulini tanlab boʻlmaydi.",
          "Qabul qiluvchi va punkt maʼlumotlarini toʻgʻri kiriting. Tovar xavfi qonun va tanlangan usul boʻyicha sizga yoki tashuvchiga topshirilgandan keyin oʻtadi. Yetkazib berish buyurtma uchun koʻrsatilganida bepul boʻlishi mumkin.",
        ],
      },
      {
        heading: "Buyurtma boʻyicha yordam",
        paragraphs: [
          "Buyurtma, toʻlov tasdiqi, olishga tayyorlik yoki checkoutda kiritilgan maʼlumotlar boʻyicha savol boʻlsa, buyurtma raqami bilan yozing. Aloqa boʻlimidagi kanallar orqali doʻkon ish soatlarida javob beramiz.",
        ],
      },
      {
        heading: "Intellektual mulk",
        paragraphs: [
          "StoreBox nomi, belgisi, fotosuratlar, tovar matnlari, dizayn va dasturiy taʼminot StoreBox yoki litsenziarlariga tegishli. Ulardan faqat koʻrish va buyurtma uchun foydalanish mumkin. Yozma ruxsatisiz nusxalash, tarqatish yoki tijoriy ishlatish mumkin emas.",
        ],
      },
      {
        heading: "Javobgarlik",
        paragraphs: [
          "StoreBox ni ishonchli ishlatishga intilamiz, lekin uzluksizlik yoki xatosizlikni kafolatlamaymiz. Qonun ruxsat berganicha, doʻkondan foydalanish yoki nazoratimizdan tashqari kechikishlardan (tashuvchi va toʻlov provayderlari) kelib chiqadigan bilvosita zarar uchun javobgar emasmiz.",
          "Ushbu shartlar Oʻzbekiston Respublikasi qonunlari yoki boshqa majburiy normalar boʻyicha chiqarib boʻlmaydigan javobgarlikni cheklamaydi.",
        ],
      },
      {
        heading: "Qoʻllaniladigan huquq",
        paragraphs: [
          "Shartlar Oʻzbekiston Respublikasi qonunlariga boʻysunadi. Nizolar Oʻzbekiston sudlarida koʻriladi — yashash joyingizdagi majburiy isteʼmolchi huquqlariga putur yetkazmasdan.",
        ],
      },
      {
        heading: "Oʻzgarishlar",
        paragraphs: [
          "Doʻkon, yetkazib berish, toʻlov yoki qonun talablari oʻzgarsa, shartlarni yangilashimiz mumkin. Yuqoridagi sana — oxirgi tahrir. Yangilanishdan keyin foydalanish keyingi buyurtmalar uchun yangi tahrirga rozilik demakdir.",
        ],
      },
    ],
  },
  privacy: {
    intro:
      "Ushbu Maxfiylik siyosati StoreBox Telegram Mini App va bogʻliq vitrinadan foydalanganingizda qanday shaxsiy maʼlumotlarni qayta ishlashini, nima uchun va qanday tanlovlaringiz borligini tushuntiradi.",
    updated: UPDATED_UZ,
    sections: [
      {
        heading: "Operator va aloqa",
        paragraphs: [
          `StoreBox ushbu doʻkon orqali qayta ishlanadigan shaxsiy maʼlumotlar operatori. Huquqlaringiz yoki maxfiylik savollari uchun ilovadagi Aloqa yoki ${CONTACT}.`,
        ],
      },
      {
        heading: "Qanday maʼlumotlarni qayta ishlaymiz",
        paragraphs: [
          "Akkaunt va shaxs: Mini App ochilganda Telegram ulashadigan identifikatorlar va profil maydonlari, shuningdek buyurtma yoki profil uchun kiritgan ism, pochta va telefon.",
          "Sozlamalar: til (ingliz, rus yoki oʻzbek), koʻrsatish valyutasi va bogʻliq sozlamalar.",
          "Buyurtmalar va olish: savat/buyurtma tarkibi, summa va valyuta, toʻlov holati, qabul qiluvchi va BTS Express punkt maydonlari (viloyat, shahar, boʻlim). Buyurtmalar tarixi saqlanadi.",
          "Texnik va xavfsizlik maʼlumotlari: Mini App va sessiyalarni himoya qilish uchun qurilma/sessiya signallari.",
          "Qurilmadagi saqlash: til, valyuta, yaqinda koʻrilganlar — Cookies bildirishnomasida.",
          "Birinchi tomon analitika: sahifa va tovar koʻrishlari, savat va checkout, qidiruv; reklama piksellari yoʻq.",
          "Xabarlar: buyurtma yoki xavfsizlik haqida tranzaksiya xabarlari. Mini App da standart marketing byulleteni yoʻq.",
        ],
      },
      {
        heading: "Maqsadlar va huquqiy asoslar",
        paragraphs: [
          "Doʻkonni ishlatish (koʻrish, savat, akkaunt, checkout, BTS olish), toʻlovni qabul qilish, buyurtma/xavfsizlik xabarlarini yuborish, xizmatni himoya qilish, StoreBox ni yaxshilash va buxgalteriya/qonuniy majburiyatlar uchun qayta ishlaymiz.",
          "Qonun talab qilsa: shartnoma ijrosi, qonuniy manfaat (xavfsizlik, yaxshilash, agregat analitika) va kerak boʻlganda rozilik.",
        ],
      },
      {
        heading: "Ulashish",
        paragraphs: [
          "Maʼlumot faqat StoreBox ishlashi uchun kerak boʻlganlarga: hosting, xabarlar (Telegram), checkoutda tanlangan toʻlov provayderlari (Click, Payme yoki karta) va BTS Express (yoki vorislari).",
          "Telegramdan foydalanganda autentifikatsiya va Mini App maʼlumotlari Telegram qoidalariga boʻysunadi.",
          "Shaxsiy maʼlumotlarni sotmaymiz. Qonun talab qilsa yoki huquq/xavfsizlik uchun ochish mumkin.",
        ],
      },
      {
        heading: "Saqlash muddatlari",
        paragraphs: [
          "Akkaunt maʼlumotlari faol boʻlganida va keyin qonun/nizo uchun kerak boʻlganda saqlanadi. Buyurtma yozuvlari savdo, soliq va boshqa qonuniy muddatlar uchun.",
          "Qurilmadagi maʼlumotlar brauzer yoki Telegram WebView omborini tozalamaguncha qoladi.",
          "Toʻlanmagan buyurtmalar toʻlov oynasi tugagach avtomatik bekor qilinishi mumkin.",
        ],
      },
      {
        heading: "Huquqlaringiz",
        paragraphs: [
          "Amaldagi qonun boʻyicha kirish, tuzatish, oʻchirish yoki baʼzi qayta ishlashga eʼtiroz bildirishingiz mumkin. Bizga yozing — oqilona muddatda javob beramiz. Baʼzi maʼlumotlar qonun boʻyicha saqlanishi shart.",
          "Profilni ilovada yangilashingiz mumkin. Cookies/WebView tozalash tilni tiklashi, mahalliy qoralamalarni tozalashi yoki qayta kirishni talab qilishi mumkin.",
        ],
      },
      {
        heading: "Faqat kattalar uchun",
        paragraphs: [
          "StoreBox — kattalar uchun Telegram doʻkon platformasi. Bolalarning shaxsiy maʼlumotlarini marketing uchun ataylab yigʻmaymiz. Akkaunt va buyurtmalar kattalar uchun. Agar voyaga yetmagan notoʻgʻri maʼlumot berganga oʻxshasa, yozing — choralar koʻramiz.",
        ],
      },
      {
        heading: "Xavfsizlik va xalqaro jihatlar",
        paragraphs: [
          "Asosan Oʻzbekiston xaridorlariga eʼtibor qaratamiz; provayderlar infratuzilma joylashgan mamlakatlarda qayta ishlashi mumkin. Mos texnik va tashkiliy choralarni qoʻllaymiz.",
          "Internet orqali uzatish mutlaqo xavfsiz emas. Telegram akkaunti va qurilmalaringizni himoya qiling.",
        ],
      },
      {
        heading: "Oʻzgarishlar",
        paragraphs: [
          "Amaliyot yoki qonun talablari oʻzgarsa, Maxfiylik siyosatini yangilashimiz mumkin. Yuqoridagi sana — oxirgi tahrir. Joriy versiya doim shu sahifada.",
        ],
      },
    ],
  },
  cookies: {
    intro:
      "Ushbu bildirishnomada StoreBox doʻkon ishlashi, tanlovlaringizni eslab qolish va foydalanishni tushunish uchun ishlatadigan cookies va oʻxshash texnologiyalar tavsiflanadi. U Maxfiylik siyosatining bir qismidir.",
    updated: UPDATED_UZ,
    sections: [
      {
        heading: "Cookies va oʻxshash saqlashdan qanday foydalanamiz",
        paragraphs: [
          "Cookie — brauzer yoki Telegram WebView dagi kichik fayl. Shuningdek local storage va session storage ishlatamiz. Bu vitrina, sozlamalar va birinchi tomon analitika uchun. StoreBox da uchinchi tomon reklama cookies yoʻq.",
        ],
      },
      {
        heading: "Zarur cookies",
        paragraphs: [
          "storebox-locale — tanlangan tilni (ingliz, rus yoki oʻzbek) bir yilgacha eslab qoladi (SameSite=Lax).",
          "storebox_access va storebox_refresh — veb-sessiya uchun httpOnly autentifikatsiya cookies. Ularni oʻchirish sessiyani yakunlaydi.",
        ],
      },
      {
        heading: "Local va session storage",
        paragraphs: [
          "storebox-currency — akkauntsiz koʻrsatish valyutasi (USD, UZS yoki EUR).",
          "storebox-recently-viewed — yaqinda koʻrilganlar.",
          "storebox-cart-cache — savat keshi.",
          "storebox-pickup — checkoutdagi BTS Express punkti qoralamasi.",
          "storebox-checkout-recipient — checkoutdagi qabul qiluvchi ismi va telefoni.",
          "storebox-pulse-* — reklamasiz birinchi tomon analitika.",
        ],
      },
      {
        heading: "Tanlovingiz",
        paragraphs: [
          "Cookies va sayt maʼlumotlarini brauzer yoki Telegram WebView sozlamalarida oʻchirishingiz mumkin. Keyin tilni qayta tanlash, mahalliy qoralamalar tozalanishi yoki qayta kirish kerak boʻlishi mumkin.",
          "Barcha cookiesni qatʼiy bloklash kirishga xalaqit berishi mumkin.",
        ],
      },
      {
        heading: "Oʻzgarishlar",
        paragraphs: [
          "Yangi cookies yoki saqlash oʻzgarsa, sahifani yangilaymiz. Shaxsiy maʼlumotlar uchun Maxfiylik siyosati. Tegishli: Foydalanish shartlari.",
        ],
      },
    ],
  },
};

const COPY: Record<Locale, LegalCopy> = { en, ru, uz };

export function getFaq(locale: Locale): { intro: string; items: FaqItem[] } {
  const copy = COPY[locale];
  return { intro: copy.faqIntro, items: copy.faqItems };
}

export function getCareNotice(locale: Locale, kind: "shipping"): CareNotice {
  return COPY[locale].shippingNotice;
}

export function getLegalDoc(locale: Locale, kind: "terms" | "privacy" | "cookies"): LegalDoc {
  return COPY[locale][kind];
}
