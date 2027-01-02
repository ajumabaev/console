import type { Locale } from "@/types/landing";

export type AuthCopy = {
  loginTitle: string;
  loginSubtitle: string;
  registerTitle: string;
  registerSubtitle: string;
  firstName: string;
  lastName: string;
  lastNameOptional: string;
  phone: string;
  login: string;
  password: string;
  confirmPassword: string;
  newPassword: string;
  forgotPassword: string;
  submit: string;
  registerSubmit: string;
  sendCode: string;
  verifyCode: string;
  savePassword: string;
  noAccount: string;
  register: string;
  hasAccount: string;
  signIn: string;
  rememberedPassword: string;
  toSignIn: string;
  showPassword: string;
  hidePassword: string;
  acceptBefore: string;
  acceptTerms: string;
  acceptAnd: string;
  acceptPrivacy: string;
  acceptAfter: string;
  recovery: {
    title: string;
    phoneSubtitle: string;
    codeSubtitle: string;
    codeLabel: string;
    passwordSubtitle: string;
  };
  registerCodeTitle: string;
  registerCodeSubtitle: string;
  resendCode: string;
  successLogin: string;
  successRegister: string;
  successPasswordReset: string;
  toastSessionExpired: string;
  toastAuthRequired: string;
  errors: {
    firstNameRequired: string;
    phoneRequired: string;
    loginRequired: string;
    phoneInvalid: string;
    passwordRequired: string;
    passwordShort: string;
    confirmRequired: string;
    passwordMismatch: string;
    codeRequired: string;
    codeInvalid: string;
    codeWrong: string;
    codeLocked: string;
    codeExpired: string;
    invalidCredentials: string;
    phoneTaken: string;
    smsSendFailed: string;
    rateLimited: string;
    deviceMismatch: string;
    generic: string;
  };
};

export const authCopy: Record<Locale, AuthCopy> = {
  en: {
    loginTitle: "Sign in",
    loginSubtitle: "Sign in to the admin panel",
    registerTitle: "Registration",
    registerSubtitle: "Create an account and get started",
    firstName: "First name",
    lastName: "Last name",
    lastNameOptional: "(optional)",
    phone: "Phone number",
    login: "Login",
    password: "Password",
    confirmPassword: "Confirm password",
    newPassword: "New password",
    forgotPassword: "Forgot password?",
    submit: "Continue",
    registerSubmit: "Register",
    sendCode: "Send code",
    verifyCode: "Confirm",
    savePassword: "Save password",
    noAccount: "Don't have an account?",
    register: "Register",
    hasAccount: "Already have an account?",
    signIn: "Sign in",
    rememberedPassword: "Remembered your password?",
    toSignIn: "Sign in",
    showPassword: "Show password",
    hidePassword: "Hide password",
    acceptBefore: "By continuing, you accept the",
    acceptTerms: "Terms of use",
    acceptAnd: "and the",
    acceptPrivacy: "Privacy policy",
    acceptAfter: ".",
    successLogin: "Welcome back!",
    successRegister: "Account created. Welcome!",
    successPasswordReset: "Password updated. You can sign in now.",
    toastSessionExpired: "Session expired — sign in again",
    toastAuthRequired: "Please sign in to continue",
    registerCodeTitle: "Confirm your phone",
    registerCodeSubtitle: "Enter the 6-digit code sent to your number",
    resendCode: "Resend code",
    recovery: {
      title: "Password recovery",
      phoneSubtitle: "Enter the phone number linked to your account",
      codeSubtitle: "Enter the 6-digit code we sent you",
      codeLabel: "Confirmation code",
      passwordSubtitle: "Create a new password",
    },
    errors: {
      firstNameRequired: "Enter your first name",
      phoneRequired: "Enter your phone number",
      loginRequired: "Enter your login",
      phoneInvalid: "Enter a complete number: 9 digits after +998",
      passwordRequired: "Enter your password",
      passwordShort: "Password must be at least 8 characters",
      confirmRequired: "Confirm your password",
      passwordMismatch: "Passwords do not match",
      codeRequired: "Enter the confirmation code",
      codeInvalid: "Enter the 6-digit code",
      codeWrong: "Wrong code. Please try again.",
      codeLocked: "Too many attempts. Request a new code.",
      codeExpired: "Code expired. Request a new one.",
      invalidCredentials: "Wrong login or password",
      phoneTaken: "This phone is already registered",
      smsSendFailed: "Could not send the code. Try again later.",
      rateLimited: "Too many requests. Please wait and try again.",
      deviceMismatch: "Continue in the same browser where you started this step.",
      generic: "Something went wrong. Please try again.",
    },
  },
  ru: {
    loginTitle: "Вход",
    loginSubtitle: "Войдите в админ-панель",
    registerTitle: "Регистрация",
    registerSubtitle: "Создайте аккаунт и начните работу",
    firstName: "Имя",
    lastName: "Фамилия",
    lastNameOptional: "(необязательно)",
    phone: "Номер телефона",
    login: "Логин",
    password: "Пароль",
    confirmPassword: "Подтвердите пароль",
    newPassword: "Новый пароль",
    forgotPassword: "Забыли пароль?",
    submit: "Продолжить",
    registerSubmit: "Зарегистрироваться",
    sendCode: "Отправить код",
    verifyCode: "Подтвердить",
    savePassword: "Сохранить пароль",
    noAccount: "Нет аккаунта?",
    register: "Регистрироваться",
    hasAccount: "Уже есть аккаунт?",
    signIn: "Войти",
    rememberedPassword: "Вспомнили пароль?",
    toSignIn: "К входу",
    showPassword: "Показать пароль",
    hidePassword: "Скрыть пароль",
    acceptBefore: "Продолжая, вы принимаете",
    acceptTerms: "Условия использования",
    acceptAnd: "и",
    acceptPrivacy: "Политику конфиденциальности",
    acceptAfter: ".",
    successLogin: "С возвращением!",
    successRegister: "Аккаунт создан. Добро пожаловать!",
    successPasswordReset: "Пароль обновлён. Теперь можно войти.",
    toastSessionExpired: "Сессия истекла — войдите снова",
    toastAuthRequired: "Войдите, чтобы продолжить",
    registerCodeTitle: "Подтвердите телефон",
    registerCodeSubtitle: "Введите 6-значный код, отправленный на ваш номер",
    resendCode: "Отправить код ещё раз",
    recovery: {
      title: "Восстановление пароля",
      phoneSubtitle: "Укажите номер телефона, привязанный к аккаунту",
      codeSubtitle: "Введите 6-значный код из сообщения",
      codeLabel: "Код подтверждения",
      passwordSubtitle: "Придумайте новый пароль",
    },
    errors: {
      firstNameRequired: "Введите имя",
      phoneRequired: "Введите номер телефона",
      loginRequired: "Введите логин",
      phoneInvalid: "Введите полный номер: 9 цифр после +998",
      passwordRequired: "Введите пароль",
      passwordShort: "Пароль должен быть не короче 8 символов",
      confirmRequired: "Подтвердите пароль",
      passwordMismatch: "Пароли не совпадают",
      codeRequired: "Введите код подтверждения",
      codeInvalid: "Введите 6-значный код",
      codeWrong: "Неверный код. Попробуйте ещё раз.",
      codeLocked: "Слишком много попыток. Запросите новый код.",
      codeExpired: "Код истёк. Запросите новый.",
      invalidCredentials: "Неверный логин или пароль",
      phoneTaken: "Этот номер уже зарегистрирован",
      smsSendFailed: "Не удалось отправить код. Попробуйте позже.",
      rateLimited: "Слишком много запросов. Подождите и попробуйте снова.",
      deviceMismatch: "Продолжите в том же браузере, где начали этот шаг.",
      generic: "Что-то пошло не так. Попробуйте ещё раз.",
    },
  },
  uz: {
    loginTitle: "Kirish",
    loginSubtitle: "Admin paneliga kiring",
    registerTitle: "Ro'yxatdan o'tish",
    registerSubtitle: "Hisob yarating va ishni boshlang",
    firstName: "Ism",
    lastName: "Familiya",
    lastNameOptional: "(ixtiyoriy)",
    phone: "Telefon raqami",
    login: "Login",
    password: "Parol",
    confirmPassword: "Parolni tasdiqlang",
    newPassword: "Yangi parol",
    forgotPassword: "Parolni unutdingizmi?",
    submit: "Davom etish",
    registerSubmit: "Ro'yxatdan o'tish",
    sendCode: "Kod yuborish",
    verifyCode: "Tasdiqlash",
    savePassword: "Parolni saqlash",
    noAccount: "Hisobingiz yo'qmi?",
    register: "Ro'yxatdan o'tish",
    hasAccount: "Hisobingiz bormi?",
    signIn: "Kirish",
    rememberedPassword: "Parolni esladingizmi?",
    toSignIn: "Kirishga",
    showPassword: "Parolni ko'rsatish",
    hidePassword: "Parolni yashirish",
    acceptBefore: "Davom etib, siz",
    acceptTerms: "Foydalanish shartlari",
    acceptAnd: "va",
    acceptPrivacy: "Maxfiylik siyosati",
    acceptAfter: "ni qabul qilasiz.",
    successLogin: "Xush kelibsiz!",
    successRegister: "Hisob yaratildi. Xush kelibsiz!",
    successPasswordReset: "Parol yangilandi. Endi kirishingiz mumkin.",
    toastSessionExpired: "Sessiya tugadi — qayta kiring",
    toastAuthRequired: "Davom etish uchun kiring",
    registerCodeTitle: "Telefonni tasdiqlang",
    registerCodeSubtitle: "Raqamingizga yuborilgan 6 xonali kodni kiriting",
    resendCode: "Kodni qayta yuborish",
    recovery: {
      title: "Parolni tiklash",
      phoneSubtitle: "Hisobingizga bog'langan telefon raqamini kiriting",
      codeSubtitle: "Yuborilgan 6 xonali kodni kiriting",
      codeLabel: "Tasdiqlash kodi",
      passwordSubtitle: "Yangi parol o'ylab toping",
    },
    errors: {
      firstNameRequired: "Ismingizni kiriting",
      phoneRequired: "Telefon raqamingizni kiriting",
      loginRequired: "Loginni kiriting",
      phoneInvalid: "To'liq raqam kiriting: +998 dan keyin 9 ta raqam",
      passwordRequired: "Parolni kiriting",
      passwordShort: "Parol kamida 8 belgidan iborat bo'lishi kerak",
      confirmRequired: "Parolni tasdiqlang",
      passwordMismatch: "Parollar mos kelmaydi",
      codeRequired: "Tasdiqlash kodini kiriting",
      codeInvalid: "6 xonali kodni kiriting",
      codeWrong: "Kod noto'g'ri. Qayta urinib ko'ring.",
      codeLocked: "Urinishlar ko'p. Yangi kod so'rang.",
      codeExpired: "Kod muddati tugadi. Yangi kod so'rang.",
      invalidCredentials: "Login yoki parol noto'g'ri",
      phoneTaken: "Bu raqam allaqachon ro'yxatdan o'tgan",
      smsSendFailed: "Kod yuborilmadi. Keyinroq urinib ko'ring.",
      rateLimited: "So'rovlar ko'p. Biroz kuting va qayta urinib ko'ring.",
      deviceMismatch: "Bu bosqichni boshlagan brauzerda davom eting.",
      generic: "Xatolik yuz berdi. Qayta urinib ko'ring.",
    },
  },
};
