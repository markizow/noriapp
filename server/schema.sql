-- Выполнять не обязательно: сервер сам создаёт эти таблицы при первом запуске.
-- Для ручного создания: Neon → SQL Editor → вставить и нажать Run.
create table if not exists users_v2 (
  name    text primary key, -- имя пользователя
  salt    text,             -- соль для ключей на клиенте
  pepper  text,             -- соль серверного хеша
  hash    text,             -- хеш ключа входа (не пароль)
  pub     text,             -- публичный ключ
  profile text              -- профиль, зашифрован ключом DATA_KEY
);
create table if not exists queue_v2 (
  sender    text,
  id        text,
  recipient text,
  body      text,           -- недоставленное сообщение, зашифровано дважды
  at        bigint,         -- время в миллисекундах
  primary key (sender, id, recipient)
);
