import { plural } from "./plural";

/**
 * Source catalogue. Every other language must provide the same keys with the
 * same parameters; the Catalogue type and tests/i18n.test.ts enforce it.
 */
export const ru = {
  "app.title": "Тихолесье — маленький сосед",
  "app.name": "Тихолесье",
  "app.brand": "тихолесье",
  "app.tagline": "маленький сосед",
  "app.chapter": "ПЕРВАЯ ГЛАВА",
  "app.version": (p: { xp: number }) =>
    `Прототип 0.2 · ${p.xp} XP · без рекламы`,
  "app.footer": "Никуда не спешим. Вас здесь ждут.",

  /** Only for a new game; from then on the name belongs to the player. */
  "pet.name": "Мох",

  "loading.opening": "Открываем дверь в маленький дом…",
  "loading.failed": "Не удалось открыть ваш дом. Сохранение не заменено.",
  "loading.retry": "Попробовать снова",
  "loading.import": "Загрузить сохранение из файла",

  "intro.eyebrow": "ВАШЕ МАЛЕНЬКОЕ МЕСТО",
  "intro.title": "Дома хорошо.",
  "intro.text": "Немного заботы. Немного тишины. И вы рядом.",
  "wallet.unit": (p: { count: number }) =>
    plural("ru", p.count, { one: "монета", few: "монеты", other: "монет" }),

  "notice.recovery":
    "Основное сохранение повреждено. Показана резервная копия. Продолжение возможно после восстановления.",
  "notice.recover": "Восстановить резерв",
  "notice.reload": "Загрузить последнее сохранение",

  "home.region": "Дом питомца",
  "home.level": (p: { level: number }) => `Уровень ${p.level}`,
  "save.busy": "Сохраняем…",
  "save.failed": "Изменение не сохранено",
  "save.backup": "Резервная копия",
  "save.done": "✓ Сохранено на устройстве",
  "room.day": "Тихий день у леса",

  "stat.fullness": "Сытость",
  "stat.energy": "Энергия",
  "stat.joy": "Радость",
  "stat.cleanliness": "Чистота",

  "care.feed": "Угостить",
  "care.feed.help": "Бесплатно",
  "care.pet": "Погладить",
  "care.pet.help": "Быть рядом",
  "care.wash": "Умыть",
  "care.wash.help": "Чистые лапки",
  "care.rest": "Передохнуть",
  "care.rest.help": "Без спешки",

  "corner.bare.name": "Новый дом",
  "corner.reading.name": "Уголок историй",
  "corner.reading.description": "Лампа, книга и время друг для друга.",
  "corner.meadow.name": "Тихий сад",
  "corner.meadow.description": "Мягкий коврик и шорох листьев.",

  "story.reading.title": "Ещё одну страничку",
  "story.reading.text":
    "Он придвинулся к книге и положил лапу на страницу. Кажется, у этой истории теперь два читателя.",
  "story.reading.hint": "Угостите соседа и выберите «Уголок историй».",
  "story.reading.action": "Почитать вместе",
  "story.reading.habit": "Любитель историй",
  "story.reading.interest": "Интерес к историям",
  "story.meadow.title": "Можно просто быть рядом",
  "story.meadow.text":
    "Листья тихо зашуршали. Маленький сосед устроился рядом — и ничего больше не нужно было делать.",
  "story.meadow.hint": "Погладьте соседа и выберите «Тихий сад».",
  "story.meadow.action": "Посидеть вместе",
  "story.meadow.habit": "Ценитель тишины",
  "story.meadow.interest": "Любовь к тишине",
  "story.again": "Пережить момент снова",
  "story.result": "ВАШ МОМЕНТ",
  "story.openAlbum": "Открыть альбом →",

  "tabs.region": "Занятия и воспоминания",
  "tabs.nav": "Ваш дом",
  "tabs.home": "Сегодня",
  "tabs.corner": "Уголок",
  "tabs.album": "Альбом",
  "tabs.workshop": "Мастерская",

  "today.eyebrow": "МАЛЕНЬКИЕ ШАГИ",
  "today.title": "Обживаемся вместе",
  "today.draft": "Продолжить открытку",
  "today.create": "Создать открытку вместе",
  "today.calm": "Здесь нет срочных дел. Выберите то, что хочется сейчас.",
  "today.step.feed": "Угостите соседа",
  "today.step.feed.help": "Тёплый приём начинается с заботы.",
  "today.step.corner": "Выберите свой уголок",
  "today.step.corner.help": "Книга или шорох листьев?",
  "today.step.story": "Разделите маленький момент",
  "today.step.story.help": "Он останется в вашем альбоме.",
  "today.arrange": "Обустроить уголок",

  "nudge.region": "Идея на сейчас",
  "nudge.eyebrow": "СЕЙЧАС РЯДОМ",
  "nudge.fullCorner.title": "Сосед уже сыт",
  "nudge.fullCorner.detail":
    "Можно выбрать тихий уголок или просто побыть рядом.",
  "nudge.fullPet.title": "Сосед уже сыт",
  "nudge.fullPet.detail":
    "Не нужно угощать сейчас — можно погладить его или выбрать другой уголок.",
  "nudge.firstFeed.title": "Начать с угощения",
  "nudge.firstFeed.detail": "Короткий способ узнать, как сосед реагирует.",
  "nudge.chooseCorner.title": "Выбрать уголок",
  "nudge.chooseCorner.detail": "Книга или листья помогут создать настроение.",
  "nudge.feedToRead.title": "Сначала угостить соседа",
  "nudge.feedToRead.detail": "К чтению можно перейти сразу после еды.",
  "nudge.petToRest.title": "Рядом будет теплее",
  "nudge.petToRest.detail": "Поглаживание открывает тихий сад.",
  "nudge.shareStory.title": "Разделить момент",
  "nudge.shareStory.detail": "Небольшая сцена останется в альбоме.",
  "nudge.makeCard.title": "Сделать вещь вместе",
  "nudge.makeCard.detail": "Начните открытку из свободных материалов.",
  "nudge.changeMood.title": "Выбрать настроение",
  "nudge.changeMood.detail": "Меняйте уголок или просто побудьте рядом.",
  "nudge.action.story": "Провести время вместе",
  "nudge.action.workshop": "Открыть мастерскую",
  "nudge.action.corner": "Выбрать уголок",

  "habit.eyebrow": "ПРИВЫЧКИ ПОЯВЛЯЮТСЯ НЕ СПЕША",
  "habit.days": (p: { count: number }) => `${p.count}/3 дней`,
  "habit.note":
    "Повторите занятие в три разных дня. Пропуск ничего не отнимает.",

  "corners.eyebrow": "ДОМ С ВАШИМ ХАРАКТЕРОМ",
  "corners.title": "Уют — в деталях",
  "corners.note": "Оба уголка и шарф уже ваши. Меняйте их сколько хочется.",
  "corners.back": "Вернуться к соседу →",
  "corners.footnote": "Другой уголок — другое совместное занятие.",
  "scarf.name": "Мягкий глиняный шарф",
  "scarf.on": "Надеть",
  "scarf.off": "Снять",

  "album.eyebrow": "ТО, ЧТО ОСТАНЕТСЯ С ВАМИ",
  "album.title": "Наши воспоминания",
  "album.count": (p: { count: number }) =>
    `${p.count}/2 маленьких историй первой главы.`,
  "album.empty": "Первая страничка пока пуста.",
  "album.emptyHelp":
    "Позаботьтесь о соседе, выберите уголок и проведите время вместе.",
  "album.scarf": "в шарфе",
  "album.footnote": "Повторяйте любимые моменты. Воспоминания не исчезают.",

  "settings.title": "Ваш маленький дом",
  "settings.open": "Настройки",
  "settings.close": "Закрыть настройки",
  "settings.name": "Как зовут соседа?",
  "settings.saveName": "Сохранить имя",
  "settings.language": "Язык",
  "settings.motion": "Уменьшить движение",
  "settings.on": "Включено",
  "settings.off": "Выключено",
  "settings.export": "Скачать копию сохранения",
  "settings.import": "Загрузить копию сохранения",
  "settings.confirmImport":
    "Загрузить сохранение и заменить текущее? Текущая игра останется в резервной копии.",
  "settings.storage":
    "Дом хранится в этом браузере. Очистка данных браузера удалит прогресс. Импорт заменяет игру только после подтверждения и сохраняет текущее состояние в резервной копии.",
  "settings.habits":
    "Привычки: новый день начинается в 04:00 UTC. Повторять занятия каждый день не обязательно.",

  "workshop.eyebrow": "ВЕЩЬ, КОТОРУЮ ВЫ СОЗДАЛИ",
  "workshop.title": "Мастерская открыток",
  "workshop.intro":
    "Устройтесь рядом. Выберите рисунок и цвет — сосед оставит на бумаге след лапки.",
  "workshop.seat": "1. Где устроимся?",
  "workshop.seat.cushion": "Мягкая подушка",
  "workshop.seat.stool": "Деревянный табурет",
  "workshop.tool": "2. Чем рисуем?",
  "workshop.tool.pencils": "Карандаши",
  "workshop.tool.stamps": "Штампы",
  "workshop.free":
    "Все материалы бесплатны. Любая пара подходит для обоих рисунков.",
  "workshop.start": "Взять чистый лист",
  "workshop.startHelp": "Сначала выберите место и материалы.",
  "workshop.draft": "Текущая открытка",
  "workshop.motif": "3. Что нарисуем?",
  "workshop.motif.leaf": "Лист",
  "workshop.motif.star": "Звезда",
  "workshop.color": "4. Добавим цвет",
  "workshop.color.sage": "Шалфей",
  "workshop.color.clay": "Глина",
  "workshop.autosave": "Черновик сохраняется после каждого шага.",
  "workshop.finish": "Поставить открытку дома",
  "workshop.cancel": "Отложить этот лист",
  "workshop.done": "Готовая открытка",
  "workshop.shown": "На вашей выставке",
  "workshop.authors": (p: { name: string; date: string }) =>
    `Авторы: ${p.name} и вы · ${p.date}`,
  "workshop.footnote":
    "Дома выставлена одна работа. Новая готовая открытка заменит прежнюю. За повторы нет монет или XP — только ваши идеи.",
  "postcard.label": (p: { motif: string; color: string }) =>
    `Открытка: ${p.motif}, ${p.color}`,
  "postcard.leaf": "лист",
  "postcard.star": "звезда",
  "postcard.blank": "чистый лист",
  "postcard.sage": "шалфей",
  "postcard.clay": "глина",
  "postcard.noColor": "без цвета",
  "workbench.label": (p: { seat: string; tool: string }) =>
    `Мастерская: ${p.seat}, ${p.tool}`,
  "workbench.cushion": "подушка",
  "workbench.stool": "табурет",
  "workbench.pencils": "карандаши",
  "workbench.stamps": "штампы",
  "workbench.none": "без материалов",

  "scene.label": (p: { name: string; corner: string }) =>
    `Комната питомца ${p.name}. ${p.corner}`,
  "scene.bare": "Уютная комната у леса.",
  "scene.reading": "Уголок с книгой и лампой.",
  "scene.meadow": "Уголок с растениями и ковриком.",
  "scene.touch": "Нажмите или проведите, чтобы погладить",
  "scene.fallback": "Упрощённый вид · все действия доступны ниже",

  "message.welcome": "Здесь вам всегда рады.",
  "message.loaded": "Ваш маленький дом на месте.",
  "message.backupFound":
    "Найден резерв. Для продолжения подтвердите восстановление.",
  "message.recovered": "Предыдущее сохранение восстановлено.",
  "message.imported": "Сохранение загружено из файла.",
  "message.seat": "Место готово. Оба варианта одинаково удобны.",
  "message.tool": "Материалы на месте. Можно творить вместе.",
  "message.create": "Сосед придерживает бумагу. Что нарисуем?",
  "message.motif": "Появился контур. Сосед следит за вашей рукой.",
  "message.color": "Сосед добавил маленькую точку своей лапой.",
  "message.cancel": "Лист отложен. Готовая открытка осталась на месте.",
  "message.finish":
    "Ваша открытка теперь дома. Можно сделать новую в любое время.",
  "message.name": (p: { name: string }) =>
    `Теперь вашего соседа зовут ${p.name}.`,
  "message.feed": "Вкусно! Сосед довольно прикрыл глаза.",
  "message.full": "Сосед уже сыт. Можно просто посидеть рядом.",
  "message.pet": "Он потянулся навстречу вашей ладони.",
  "message.wash": "Чистые лапки — и можно снова исследовать дом.",
  "message.rest": "Небольшая передышка. Здесь можно никуда не спешить.",
  "message.corner.bare": "Дома теперь новый дом.",
  "message.corner.reading": "Дома теперь уголок историй.",
  "message.corner.meadow": "Дома теперь тихий сад.",
  "message.scarfOn": "Мягкий шарф очень ему идёт.",
  "message.scarfOff": "Шарф аккуратно убран.",
  "message.motion": "Настройка движения сохранена.",
  "message.storyAgain": "Знакомый момент. Можно пережить его ещё раз.",
  "message.storyNew": "Воспоминание сохранено. +20 монет и +20 XP.",

  "error.storage": "Сохранение недоступно. Попробуйте ещё раз.",
  "error.quota":
    "Хранилище браузера заполнено. Освободите место и повторите — игра не изменена.",
  "error.conflict":
    "Дом изменился в другой вкладке. Загрузите последнее сохранение.",
  "error.importConflict":
    "Дом изменился в другой вкладке. Загрузите последнее сохранение и подтвердите импорт ещё раз.",
  "error.newerSave":
    "Сохранение создано новой версией приложения и не будет заменено.",
  "error.newerBackup":
    "Резервная копия создана новой версией. Она не будет перезаписана.",
  "error.newerFile":
    "Сохранение создано новой версией приложения. Оно не будет загружено.",
  "error.unreadable":
    "Сохранение повреждено, исправной резервной копии нет. Данные не изменены.",
  "error.counterFull": "Счётчик сохранений исчерпан. Изменения не записаны.",
  "error.counterNearlyFull":
    "Локальный счётчик сохранений почти исчерпан. Импорт отменён, чтобы сохранить возможность дальнейших действий.",
  "error.fileTooLarge": "Файл сохранения слишком большой.",
  "error.fileNotJson": "Файл не является корректным JSON-сохранением.",
  "error.fileInvalid": "Файл поврежден или имеет неподдерживаемый формат.",
  "error.fileUnreadable": "Не удалось прочитать файл сохранения.",
  "error.oldTab": "Закройте старую вкладку игры и повторите.",
  "error.open": "Не удалось открыть сохранение.",
  "error.save": "Не удалось сохранить. Изменение отменено.",
  "error.recover": "Не удалось восстановить резерв.",
  "error.check": "Не удалось проверить сохранение.",
  "error.import": "Не удалось заменить сохранение. Изменение отменено.",
  "error.needWorkspace": "Выберите место и материалы в мастерской.",
  "error.draftExists": "Сначала закончите или отложите текущий рисунок.",
  "error.needPaper": "Сначала возьмите чистый лист.",
  "error.needMotif": "Сначала выберите рисунок.",
  "error.needMotifAndColor": "Выберите рисунок и цвет.",
};
