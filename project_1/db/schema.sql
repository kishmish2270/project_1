create table if not exists users (
  id integer primary key autoincrement,
  login text not null unique,
  password text not null,
  fullname text not null,
  phone text not null,
  email text not null
);

create table if not exists requests (
  id integer primary key autoincrement,
  user_id integer not null,
  room text not null,
  start_date text not null,
  payment text not null,
  status text not null default 'новая',
  review text default '',
  foreign key (user_id) references users(id)
);