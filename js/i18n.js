import { state } from './store.js';

export const tr = (kk, ru) => (state.lang === 'ru' ? ru : kk);
export const APP_NAME = 'Shapagat';

const MONTHS = {
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};
const MONTHS_TO = ['қаңтарға', 'ақпанға', 'наурызға', 'сәуірге', 'мамырға', 'маусымға', 'шілдеге', 'тамызға', 'қыркүйекке', 'қазанға', 'қарашаға', 'желтоқсанға'];
const MONTHS_FROM = ['қаңтардан', 'ақпаннан', 'наурыздан', 'сәуірден', 'мамырдан', 'маусымнан', 'шілдеден', 'тамыздан', 'қыркүйектен', 'қазаннан', 'қарашадан', 'желтоқсаннан'];
const MONTHS_ALONE = {
  kk: MONTHS.kk,
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
};
const DAYS = {
  kk: ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'],
  ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
};
const DAYS_SHORT = { kk: ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб'], ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] };
const HIJRI = {
  kk: ['Мұхаррам', 'Сафар', 'Рабиғул әууәл', 'Рабиғул ахир', 'Жұмадәл әууәл', 'Жұмадәл ахир', 'Ережеп', 'Шағбан', 'Рамазан', 'Шәууәл', 'Зұлқағда', 'Зұлхижжа'],
  ru: ['Мухаррам', 'Сафар', 'Раби аль-авваль', 'Раби ас-сани', 'Джумада аль-уля', 'Джумада ас-сани', 'Раджаб', 'Шаабан', 'Рамадан', 'Шавваль', 'Зуль-каада', 'Зуль-хиджа'],
};
const PRAYER_NAMES = {
  fajr: ['Таң', 'Фаджр'],
  sunrise: ['Күн шығуы', 'Восход'],
  dhuhr: ['Бесін', 'Зухр'],
  asr: ['Екінті', 'Аср'],
  maghrib: ['Ақшам', 'Магриб'],
  isha: ['Құптан', 'Иша'],
};

const UNTIL = {
  fajr: ['Таңға дейін', 'До Фаджра'],
  dhuhr: ['Бесінге дейін', 'До Зухра'],
  asr: ['Екінтіге дейін', 'До Асра'],
  maghrib: ['Ақшамға дейін', 'До Магриба'],
  isha: ['Құптанға дейін', 'До Иши'],
};

const parts = (date) => {
  const d = new Date(`${date}T00:00:00Z`);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() };
};

const solid = (text) => text.replaceAll(' ', '\u00a0');
export const formatDate = (date, withYear = false) => {
  const p = parts(date);
  const day = `${p.d} ${MONTHS[state.lang][p.m]}`;
  return solid(withYear ? tr(`${p.y} жылғы ${day}`, `${day} ${p.y}`) : day);
};
export const untilDate = (date) => {
  const p = parts(date);
  return tr(`${solid(`${p.y} жылғы ${p.d} ${MONTHS_TO[p.m]}`)} дейін`, `до ${formatDate(date, true)}`);
};
export const nightOf = (from, to) => {
  const [a, b] = [parts(from), parts(to)];
  return tr(`${solid(`${b.y} жылғы ${a.d} ${MONTHS_FROM[a.m]}`)} ${solid(`${b.d} ${MONTHS_TO[b.m]} қараған түн`)}`, `ночь с ${formatDate(from)} на ${formatDate(to, true)}`);
};
export const weekday = (date) => DAYS[state.lang][parts(date).w];
export const weekdayShort = (date) => DAYS_SHORT[state.lang][parts(date).w];
export const monthTitle = (date) => tr(`${parts(date).y} жыл, ${MONTHS_ALONE.kk[parts(date).m]}`, `${MONTHS_ALONE.ru[parts(date).m]} ${parts(date).y}`);
export const hijriMonth = (m) => HIJRI[state.lang][m - 1];
export const hijriDay = (x) => `${x.d} ${hijriMonth(x.m)}`;
export const formatHijri = (x) => tr(`${x.d} ${hijriMonth(x.m)} ${x.y} ж.`, `${x.d} ${hijriMonth(x.m)} ${x.y} г. х.`);
export function hijriSpan(from, to) {
  const year = (x) => solid(tr(`${x.y} ж.`, `${x.y} г. х.`));
  if (from.m === to.m) return `${hijriMonth(from.m)} ${year(from)}`;
  return `${hijriMonth(from.m)}${from.y === to.y ? '' : ` ${year(from)}`} – ${hijriMonth(to.m)} ${year(to)}`;
}
export const prayerName = (key) => tr(...PRAYER_NAMES[key]);

export const untilPrayer = (key) => tr(...UNTIL[key]);

export function plural(n, one, few, many) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  return a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}
export const ayahs = (n) => tr(`${n} аят`, `${n} ${plural(n, 'аят', 'аята', 'аятов')}`);
export const days = (n) => tr(`${n} күн`, `${n} ${plural(n, 'день', 'дня', 'дней')}`);

export function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const h = hours ? solid(tr(`${hours} сағ`, `${hours} ч`)) : '';
  return [h, (rest > 0 || !hours) && solid(`${rest} мин`)].filter(Boolean).join('\u00a0');
}
