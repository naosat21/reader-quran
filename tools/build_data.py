import difflib, json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(sys.argv[1])
OUT = ROOT / "data"
AQ = "https://api.alquran.cloud/v1/"
SOURCES = {
    "ar.json": AQ + "quran/quran-uthmani",
    "trtr.json": AQ + "quran/tr.transliteration",
    "kul.json": AQ + "quran/ru.kuliev",
    "meta.json": AQ + "meta",
    "chapters.json": "https://api.quran.com/api/v4/chapters?language=en",
    **{f"kk/{i}.json": f"https://quranenc.com/api/v1/translation/sura/kazakh_altai/{i}" for i in range(1, 115)},
    **{f"cities/{i}.json": f"https://api.muftyat.kz/cities/?page={i}" for i in range(1, 58)},
}

KK = """Әл-Фатиха|Әл-Бақара|Әли Ғимран|Ән-Ниса|Әл-Мәида|Әл-Әнғам|Әл-Ағраф|Әл-Әнфәл|Әт-Тәуба|Юнус|Һуд|Юсуф|Әр-Рағд|Ибраһим|Әл-Хижр|Ән-Нахл|Әл-Исра|Әл-Кәһф|Мәрйәм|Та Һа|Әл-Әнбия|Әл-Хаж|Әл-Муъминун|Ән-Нур|Әл-Фурқан|Әш-Шуғара|Ән-Нәмл|Әл-Қасас|Әл-Ғанкәбут|Әр-Рум|Луқман|Әс-Сәжда|Әл-Ахзаб|Сәба|Фатир|Йа Син|Әс-Саффат|Сад|Әз-Зумәр|Ғафир|Фуссилат|Әш-Шура|Әз-Зұхруф|Әд-Духан|Әл-Жасия|Әл-Ахқаф|Мұхаммад|Әл-Фатх|Әл-Хұжұрат|Қаф|Әз-Зарият|Әт-Тұр|Ән-Нәжм|Әл-Қамар|Әр-Рахман|Әл-Уақиға|Әл-Хадид|Әл-Мұжадала|Әл-Хашр|Әл-Мұмтахана|Әс-Сафф|Әл-Жұмуға|Әл-Мұнафиқун|Әт-Тағабун|Әт-Талақ|Әт-Тахрим|Әл-Мұлк|Әл-Қалам|Әл-Хаққа|Әл-Мағариж|Нұх|Әл-Жин|Әл-Музаммил|Әл-Муддәссир|Әл-Қияма|Әл-Инсан|Әл-Мұрсалат|Ән-Нәба|Ән-Назиғат|Ғабаса|Әт-Тәкуир|Әл-Инфитар|Әл-Мұтаффифин|Әл-Иншиқақ|Әл-Бұрұж|Әт-Тариқ|Әл-Ағла|Әл-Ғашия|Әл-Фажр|Әл-Бәләд|Әш-Шәмс|Әл-Ләйл|Әд-Духа|Әш-Шәрх|Әт-Тин|Әл-Ғаләқ|Әл-Қадр|Әл-Баййина|Әз-Зәлзәлә|Әл-Ғадият|Әл-Қариға|Әт-Такасур|Әл-Ғаср|Әл-Һумаза|Әл-Фил|Құрайш|Әл-Мағун|Әл-Кәусәр|Әл-Кәфирун|Ән-Наср|Әл-Мәсәд|Әл-Ихлас|Әл-Фәләқ|Ән-Нас""".split("|")
RU = """Аль-Фатиха|Аль-Бакара|Аль Имран|Ан-Ниса|Аль-Маида|Аль-Анам|Аль-Араф|Аль-Анфаль|Ат-Тауба|Юнус|Худ|Юсуф|Ар-Раад|Ибрахим|Аль-Хиджр|Ан-Нахль|Аль-Исра|Аль-Кахф|Марьям|Та Ха|Аль-Анбийа|Аль-Хаджж|Аль-Муминун|Ан-Нур|Аль-Фуркан|Аш-Шуара|Ан-Намль|Аль-Касас|Аль-Анкабут|Ар-Рум|Лукман|Ас-Саджда|Аль-Ахзаб|Саба|Фатыр|Йа Син|Ас-Саффат|Сад|Аз-Зумар|Гафир|Фуссылат|Аш-Шура|Аз-Зухруф|Ад-Духан|Аль-Джасийа|Аль-Ахкаф|Мухаммад|Аль-Фатх|Аль-Худжурат|Каф|Аз-Зарийат|Ат-Тур|Ан-Наджм|Аль-Камар|Ар-Рахман|Аль-Вакиа|Аль-Хадид|Аль-Муджадила|Аль-Хашр|Аль-Мумтахана|Ас-Сафф|Аль-Джумуа|Аль-Мунафикун|Ат-Тагабун|Ат-Талак|Ат-Тахрим|Аль-Мульк|Аль-Калам|Аль-Хакка|Аль-Мааридж|Нух|Аль-Джинн|Аль-Муззаммиль|Аль-Муддассир|Аль-Кийама|Аль-Инсан|Аль-Мурсалат|Ан-Наба|Ан-Назиат|Абаса|Ат-Таквир|Аль-Инфитар|Аль-Мутаффифин|Аль-Иншикак|Аль-Бурудж|Ат-Тарик|Аль-Аля|Аль-Гашийа|Аль-Фаджр|Аль-Балад|Аш-Шамс|Аль-Лайл|Ад-Духа|Аш-Шарх|Ат-Тин|Аль-Алак|Аль-Кадр|Аль-Баййина|Аз-Зальзаля|Аль-Адийат|Аль-Кариа|Ат-Такасур|Аль-Аср|Аль-Хумаза|Аль-Филь|Курайш|Аль-Маун|Аль-Каусар|Аль-Кафирун|Ан-Наср|Аль-Масад|Аль-Ихлас|Аль-Фаляк|Ан-Нас""".split("|")

TR = {"a": "а", "e": "ә", "i": "и", "ı": "ы", "u": "у", "ü": "у", "o": "о", "ö": "ө", "â": "аа", "î": "ии", "û": "уу",
      "b": "б", "c": "ж", "ç": "ч", "d": "д", "ḍ": "д", "f": "ф", "g": "ғ", "ğ": "ғ", "h": "һ", "ḥ": "х", "ḫ": "х",
      "j": "ж", "k": "к", "ḳ": "қ", "l": "л", "m": "м", "n": "н", "p": "п", "r": "р", "s": "с", "ŝ": "с", "ṣ": "с",
      "ş": "ш", "t": "т", "ṭ": "т", "y": "й", "z": "з", "ẕ": "з", "ż": "з", "`": "ʻ", "'": "ʼ", "’": "ʼ"}
UNKNOWN = set()


def fetch(item):
    name, url = item
    path = CACHE / name
    if path.exists() and path.stat().st_size:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    path.write_bytes(urllib.request.urlopen(req, timeout=60).read())


def load(name):
    return json.loads((CACHE / name).read_text(encoding="utf-8"))


def cyrillic(text):
    text = text.strip().lower()
    out = []
    for i, ch in enumerate(text):
        nxt = text[i + 1] if i + 1 < len(text) else ""
        if ch == "v":
            out.append("в" if nxt in "uüûv" and nxt else "у")
        elif ch in TR:
            out.append(TR[ch])
        elif ch in " -.,;:!?()\n":
            out.append(ch)
        else:
            UNKNOWN.add(ch)
            out.append(ch)
    return re.sub(r"\s+", " ", "".join(out))


def skeleton(text):
    text = re.sub("[ٱأإآ]", "ا", text).replace("ى", "ي").replace("ی", "ي")
    return re.sub("[^\u0621-\u064a]", "", text)


def check(ok, msg):
    if not ok:
        sys.exit("ОШИБКА: " + msg)


with ThreadPoolExecutor(4) as pool:
    list(pool.map(fetch, SOURCES.items()))

ar, tr, ru = (load(n)["data"]["surahs"] for n in ("ar.json", "trtr.json", "kul.json"))
meta = load("meta.json")["data"]["surahs"]["references"]
chapters = load("chapters.json")["chapters"]
check(len(KK) == len(RU) == len(set(KK)) == len(set(RU)) == 114, "названия сур")

surahs, files, total = [], {}, 0
for n in range(1, 115):
    A, T, R = (x[n - 1]["ayahs"] for x in (ar, tr, ru))
    K = load(f"kk/{n}.json")["result"]
    count = meta[n - 1]["numberOfAyahs"]
    check(len(A) == len(T) == len(R) == len(K) == count == chapters[n - 1]["verses_count"], f"число аятов {n}")
    place = {"Meccan": "makkah", "Medinan": "madinah"}[meta[n - 1]["revelationType"]]
    check(place == chapters[n - 1]["revelation_place"], f"место ниспослания {n}")
    arabic = []
    for i in range(count):
        total += 1
        ref = f"{n}:{i + 1}"
        check(A[i]["numberInSurah"] == T[i]["numberInSurah"] == R[i]["numberInSurah"] == int(K[i]["aya"]) == i + 1, "порядок " + ref)
        check(A[i]["number"] == T[i]["number"] == R[i]["number"] == total and int(K[i]["sura"]) == n, "сквозной номер " + ref)
        text = A[i]["text"].replace("\ufeff", "").strip()
        if i == 0 and n not in (1, 9):
            words = text.split()
            check(skeleton("".join(words[:4])) == skeleton(ar[0]["ayahs"][0]["text"]), "бисмилля " + ref)
            text = " ".join(words[4:])
        ratio = difflib.SequenceMatcher(None, skeleton(text), skeleton(K[i]["arabic_text"]), autojunk=False).ratio()
        check(ratio > 0.85, f"арабский текст двух источников расходится {ref} ({ratio:.2f})")
        check(all(x.strip() for x in (text, T[i]["text"], R[i]["text"], K[i]["translation"])), "пустой текст " + ref)
        arabic.append(text)
    files[n] = {
        "ar": arabic,
        "kk": [k["translation"].strip() for k in K],
        "ru": [r["text"].strip() for r in R],
        "tr": [cyrillic(t["text"]) for t in T],
        "juz": [a["juz"] for a in A],
        "page": [a["page"] for a in A],
        "sajda": [a["numberInSurah"] for a in A if a["sajda"]],
    }
    surahs.append({"kk": KK[n - 1], "ru": RU[n - 1], "ar": chapters[n - 1]["name_arabic"], "count": count,
                   "place": place, "first": A[0]["number"], "page": A[0]["page"], "juz": A[0]["juz"]})
check(total == 6236, "всего аятов")
check(sum(len(f["sajda"]) for f in files.values()) in (14, 15), "сажда")
check(not UNKNOWN, f"неизвестные знаки транскрипции {UNKNOWN}")

flat = [a for s in ar for a in s["ayahs"]]
owner = [(s["number"], a["numberInSurah"]) for s in ar for a in s["ayahs"]]
def starts(key, n):
    found = {}
    for a, o in zip(flat, owner):
        found.setdefault(a[key], o)
    check(sorted(found) == list(range(1, n + 1)), key)
    return [found[i] for i in range(1, n + 1)]
juzs, pages = starts("juz", 30), starts("page", 604)

seen, cities = set(), []
for i in range(1, 58):
    for c in load(f"cities/{i}.json")["results"]:
        if c["id"] in seen:
            continue
        seen.add(c["id"])
        check(c["timezone"] == "5", "часовой пояс " + c["title"])
        area = ", ".join(x for x in (c["district"], c["region"]) if x)
        cities.append([c["title"].strip(), area, c["lat"], c["lng"]])
check(len(cities) > 5000, "города")

def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
write(OUT / "surahs.json", {"surahs": surahs, "juzs": juzs, "pages": pages})
write(OUT / "cities.json", cities)
for n, f in files.items():
    write(OUT / "quran" / f"{n}.json", f)
print(f"OK: 114 сур, {total} аятов, {len(cities)} населённых пунктов")
