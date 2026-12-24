import { h, icon, link } from '../dom.js';
import { tr } from '../i18n.js';
import { printButton, setText } from '../print.js';

const SOURCES = [
  [['Құран', 'Коран'], [
    ['Арабша мәтін', 'Арабский текст', 'Tanzil', 'tanzil.net', 'https://tanzil.net', 'Осман жазуы, AlQuran Cloud арқылы алынды, QuranEnc мәтінімен салыстырылды.', 'Османское письмо, получено через AlQuran Cloud и сверено с текстом QuranEnc.'],
    ['Қазақша аударма', 'Казахский перевод', 'Халифа Алтай', 'quranenc.com', 'https://quranenc.com/kk/browse/kazakh_altai', 'Мәтін дереккөздегідей, өзгертусіз берілген.', 'Текст приведён как в источнике, без изменений.'],
    ['Орысша аударма', 'Русский перевод', 'Эльмир Кулиев', 'alquran.cloud', 'https://alquran.cloud', 'Мәтін дереккөздегідей, өзгертусіз берілген.', 'Текст приведён как в источнике, без изменений.'],
    ['Оқылуы', 'Транскрипция', 'AlQuran Cloud', 'alquran.cloud', 'https://alquran.cloud', 'Түрік транслитерациясынан кириллицаға автоматты түрде көшірілген, шамамен берілген.', 'Автоматически переведена в кириллицу из турецкой транслитерации, приблизительная.'],
    ['Сүре, пара және бет бөлінісі', 'Деление на суры, джузы и страницы', 'AlQuran Cloud, Quran.com', 'quran.com', 'https://quran.com', '604 беттік Мәдина мұсхафы бойынша.', 'По мединскому мусхафу из 604 страниц.'],
    ['Қарилер дауысы', 'Голоса чтецов', 'Islamic Network', 'islamic.network', 'https://islamic.network', 'Аудио тікелей осы қордан ойнатылады.', 'Аудио воспроизводится прямо с этого ресурса.'],
  ]],
  [['Намаз бен уақыт', 'Намаз и время'], [
    ['Намаз уақыты, Қазақстан', 'Время намаза, Казахстан', 'ҚМДБ', 'muftyat.kz', 'https://www.muftyat.kz', 'Ресми кесте, барлық елді мекендер. Ораза кестесі де осыдан алынады.', 'Официальное расписание для всех населённых пунктов. Из него же берётся график оразы.', 'ДУМК'],
    ['Намаз уақыты, басқа елдер', 'Время намаза, другие страны', 'AlAdhan', 'aladhan.com', 'https://aladhan.com', 'Аймаққа сай есептеу әдісі. Жергілікті мешіттің уақытымен салыстырыңыз.', 'Метод расчёта выбран по региону. Сверяйте с местной мечетью.'],
    ['Намаз бен дәрет үйрену', 'Обучение намазу и омовению', 'ҚМДБ', 'namaz.muftyat.kz', 'https://namaz.muftyat.kz', 'Ханафи мәзһабы. Мәтін ықшамдалған, суреттерді өзіміз салдық.', 'Ханафитский мазхаб. Текст сокращён, рисунки наши.', 'ДУМК'],
    ['Құныт дұғасы', 'Дуа Кунут', 'islam.kz', 'islam.kz', 'https://islam.kz/kk/articles/iman-alippesi/islam-sharttary/namaz-oqu/bes-uaqyt-namazdyn-oqyluy-603/', 'Орысша аудармасы біздікі.', 'Перевод на русский наш.'],
    ['Хижра күнтізбесі', 'Календарь хиджры', 'ҚМДБ', 'muftyat.kz', 'https://www.muftyat.kz', 'Жарияланған айлар ҚМДБ бойынша, кейінгілері Умм әл-Құра бойынша есептеліп, болжам деп белгіленеді.', 'Опубликованные месяцы по данным ДУМК, следующие вычисляются по Умм аль-Кура и помечены как предварительные.', 'ДУМК'],
    ['Дәл уақыт', 'Точное время', 'Vercel', 'vercel.com', 'https://vercel.com', 'Құрылғы сағаты сайт серверінің уақытымен тексеріледі.', 'Часы устройства сверяются с временем сервера сайта.'],
  ]],
  [['Дұға мен зікір', 'Дуа и зикр'], [
    ['Құрандағы дұғалар', 'Дуа из Корана', 'Құран аяттары', null, '#/duas', 'Аяттың нөмірі әр дұғаның жанында тұр.', 'Номер аята указан у каждого дуа.', 'Аяты Корана'],
    ['Күнделікті зікірлер', 'Ежедневные азкары', 'Бұхари, Мүслім, Әбу Дәуіт', 'Hadith API', 'https://github.com/fawazahmed0/hadith-api', 'Арабша мәтіні мен нөмірі хадис жинақтарымен салыстырылған. Мағынасы muftyat.kz, islam.kz сайттарынан, бір бөлігін өзіміз аудардық.', 'Арабский текст и номера сверены со сборниками хадисов. Переводы с muftyat.kz, islam.kz и наши.', 'Аль-Бухари, Муслим, Абу Дауд'],
    ['Намаздағы дұғалардың мағынасы', 'Значения дуа в намазе', 'informburo.kz', 'informburo.kz', 'https://informburo.kz/kaz/tanym/namaz-aldynda-namaz-kezinde-zane-namazdan-keiin-qandai-dugalar-oquga-bolady', 'ҚМДБ ұсынған дұғалар жинағы.', 'Подборка дуа со ссылкой на ДУМК.'],
    ['Ораза дұғалары', 'Дуа в Рамадан', 'Әбу Дәуіт, Ибн Мәжә, informburo.kz', 'informburo.kz', 'https://informburo.kz/kaz/tanym/oraza-2026-saresi-men-auyzasarda-qandai-dugalardy-oquga-bolady', 'Хадис нөмірі дұғаның астында көрсетілген.', 'Номер хадиса указан под каждым дуа.', 'Абу Дауд, Ибн Маджа, informburo.kz'],
    ['Алланың 99 есімі', '99 имён Аллаха', 'asyldin.kz', 'asyldin.kz', 'https://asyldin.kz/article/view/id/15807.html', 'Жамбыл облыстық орталық мешітінің порталы. Мәтін ықшамдалған, орысша аудармасы біздікі.', 'Портал центральной мечети Жамбылской области. Текст сокращён, перевод на русский наш.'],
    ['Есімдердің дыбысы', 'Озвучка имён', 'Mohammed Sadiq, Eesa Inoon, Hakeem.gadi', 'Wikimedia Commons, CC BY-SA', 'https://commons.wikimedia.org/wiki/Special:ListFiles/Sadiqmmm', 'Файлдар бір деңгейге келтірілген.', 'Громкость файлов выровнена.'],
  ]],
  [['Карта мен безендіру', 'Карта и оформление'], [
    ['Қазақстан қалалары', 'Города Казахстана', 'ҚМДБ', 'muftyat.kz', 'https://www.muftyat.kz', 'Елді мекендердің атауы мен координаттары.', 'Названия и координаты населённых пунктов.', 'ДУМК'],
    ['Әлем қалалары', 'Города мира', 'Open-Meteo', 'open-meteo.com', 'https://open-meteo.com', 'Қала атауы бойынша іздеу.', 'Поиск по названию города.'],
    ['Құбыла компасы', 'Компас киблы', 'NOAA, WMM2025', 'ncei.noaa.gov', 'https://www.ncei.noaa.gov/products/world-magnetic-model', 'Магнит өрісінің моделі: компас шынайы солтүстікке түзетіледі.', 'Модель магнитного поля: по ней компас поправляется на истинный север.'],
    ['Ою-өрнек', 'Орнамент', 'Қазақстан туы', 'Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:Flag_of_Kazakhstan.svg', 'Қоғамдық игілік.', 'Общественное достояние.', 'Флаг Казахстана'],
    ['Қаріптер', 'Шрифты', 'Amiri Quran, Golos Text, Lora', 'Google Fonts', 'https://fonts.google.com', 'Еркін лицензия (OFL).', 'Свободная лицензия (OFL).'],
  ]],
];

export default async function sources() {
  const title = tr('Дереккөздер', 'Источники');
  const lead = tr('Сайттағы әр мәтін, уақыт және дыбыс қайдан алынғаны.', 'Откуда взяты все тексты, время и звук на сайте.');
  const all = SOURCES.flatMap(([, items]) => items);
  const drop = setText({
    name: title, title, lines: [lead],
    items: all.map(([kk, ru, name, site, , a, b, other], i) => ({ mark: i + 1, title: tr(kk, ru), text: `${tr(name, other || name)}${site && !name.includes(site) ? `, ${site}` : ''}. ${tr(a, b)}` })),
    notes: '',
  });
  return {
    title,
    node: h('div', { class: 'stack' },
      h('header', { class: 'page-head split' }, h('div', {}, h('h1', {}, title), h('p', { class: 'muted' }, lead)), printButton()),
      h('div', { class: 'sources' }, SOURCES.map(([name, items]) => h('section', { class: 'card' }, h('h2', {}, tr(...name)),
        h('div', { class: 'source-list' }, items.map(([kk, ru, author, site, url, a, b, other]) => {
          const outside = url.startsWith('http');
          return link(url, { class: 'source', target: outside && '_blank', rel: outside && 'noopener noreferrer' },
            h('span', { class: 'row-text' }, h('small', {}, tr(kk, ru)), h('strong', {}, tr(author, other || author)), h('span', { class: 'muted' }, tr(a, b)), site && !author.includes(site) && h('span', { class: 'source-site' }, site)),
            icon('chevron'));
        }))))),
      h('p', { class: 'notice' }, tr('Қате байқасаңыз, діни мәтінді имамнан немесе түпнұсқадан тексеріңіз.', 'Если заметили неточность, сверьте религиозный текст с первоисточником или спросите имама.'))),
    destroy: drop,
  };
}
