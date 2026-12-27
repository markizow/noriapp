# Nori: запуск

## 1. GitHub
Создайте **публичный** репозиторий и загрузите всё содержимое архива, включая скрытую папку `.github` (удобнее через GitHub Desktop).

## 2. База (Neon)
На neon.tech создайте проект и скопируйте строку подключения `postgresql://...?sslmode=require`.

## 3. Сервер (Render)
New → Web Service → ваш репозиторий:
- Root Directory: `server`
- Build Command: `npm install`
- Start Command: `npm start`
- Instance: Free
- Health Check Path: `/health`
- Переменные: `DATABASE_URL` (из Neon), `NODE_VERSION=24`, `TRUST_PROXY=1`

Откройте `https://ИМЯ.onrender.com/health`: должно быть `ok`.

## 4. Переменная для сборки и пинга
GitHub → Settings → Secrets and variables → Actions → Variables:
`SERVER_URL` = `wss://ИМЯ.onrender.com`

## 5. Первый выпуск
Создайте тег `v1.0.0` (Releases → Draft a new release → Choose a tag → Publish). Через несколько минут в релизе появится `Nori-Setup-1.0.0.exe`. Раздавайте его людям. Старую версию Nori перед этим удалите.

## 6. Обновление
Измените код, загрузите на GitHub и выпустите релиз `v1.0.1`. Текст релиза будет виден в приложении. Дождитесь конца сборки (вкладка Actions).

## Пинг
`ping.yml` запускается по расписанию GitHub (cron). GitHub может задерживать запуски и отключает расписание после 60 дней без активности в репозитории. Надёжнее добавить на cron-job.org задание на `https://ИМЯ.onrender.com/health` раз в 10 минут.
