# Настройка входа через Google и Apple (OAuth 2.0 / OIDC)

Кнопки быстрого входа на `/auth/login` и `/auth/register` активируются **автоматически**, как только в переменных окружения (`.env` / Railway Variables) заданы ключи соответствующего провайдера. Пока ключи не заданы, сайт работает в обычном режиме без изменений.

> Сотрудники и администраторы (`SUPER_ADMIN`, `SALES_MANAGER` и т.д.) намеренно **не могут** входить через Google/Apple — для них сохраняется обязательный вход по паролю и одноразовому коду на почту (`STAFF_EMAIL_OTP_REQUIRED`).

---

## 1. Подключение Google (бесплатно, ~5 минут)

1. Откройте [Google Cloud Console](https://console.cloud.google.com/).
2. Создайте проект (например, `StroySnab`) или выберите существующий.
3. Перейдите в **APIs & Services → OAuth consent screen**:
   - Выберите **External**.
   - Заполните название (`StroySnab.tj`), email поддержки и добавьте домен `stroysnab.tj` в **Authorized domains**.
   - В Scopes оставьте базовые `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - Переведите статус публикации в **In production** (чтобы входить могли любые покупатели, а не только тестовые аккаунты).
4. Перейдите в **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized JavaScript origins**:
     - `https://www.stroysnab.tj`
     - `http://localhost:3000` (для локальной проверки)
   - **Authorized redirect URIs**:
     - `https://www.stroysnab.tj/api/auth/oauth/google/callback`
     - `http://localhost:3000/api/auth/oauth/google/callback`
5. Скопируйте выданные значения в переменные окружения:
   ```env
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-...
   AUTH_OAUTH_STATE_SECRET=случайная-длинная-строка-минимум-32-символа
   ```

---

## 2. Подключение Sign in with Apple (требуется Apple Developer Program — $99/год)

1. Войдите в [Apple Developer Portal](https://developer.apple.com/account/resources/identifiers/list).
2. **App ID**: создайте или откройте App ID и включите галочку **Sign In with Apple**.
3. **Services ID** (**Identifiers → `+` → Services IDs**):
   - Создайте идентификатор, например `tj.stroysnab.web` — это и будет `APPLE_CLIENT_ID`.
   - Включите **Sign In with Apple → Configure**:
     - **Domains and Subdomains**: `www.stroysnab.tj`
     - **Return URLs**: `https://www.stroysnab.tj/api/auth/oauth/apple/callback`
   *(Apple не разрешает `http://localhost` в Return URLs — тестирование Apple выполняется на HTTPS-домене или через HTTPS-туннель.)*
4. **Keys** (**Keys → `+`**):
   - Создайте ключ, отметьте **Sign In with Apple**, привяжите к вашему Primary App ID.
   - Скачайте файл `AuthKey_XXXXXXXXXX.p8` (скачивается только один раз) и скопируйте **Key ID** (`APPLE_KEY_ID`).
   - В правом верхнем углу кабинета Apple Developer скопируйте ваш **Team ID** (`APPLE_TEAM_ID`, 10 символов).
5. Добавьте переменные окружения на сервер (переносы строк из `.p8` замените на `\n` в одну строку или вставьте многострочное значение в Railway):
   ```env
   APPLE_CLIENT_ID=tj.stroysnab.web
   APPLE_TEAM_ID=ABCDE12345
   APPLE_KEY_ID=XYZ9876543
   APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIGTAgEAMBMGByqGSM49...\n-----END PRIVATE KEY-----"
   AUTH_OAUTH_STATE_SECRET=случайная-длинная-строка-минимум-32-символа
   ```
