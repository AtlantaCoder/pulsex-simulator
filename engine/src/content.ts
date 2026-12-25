/** All names, stories and activity are in-world fiction. No financial services or external feeds. */
import type {Scenario} from './types';
export const names = [
 ['Glitch Finch','FINCH'],['Tape Parade','TAPE'],['Signal Moth','MOTH'],['Orbit Otter','OTTR'],
 ['Moon Sandwich','SANDO'],['Raster Raccoon','RASTR'],['Disco Pebble','PEBBL'],['Moss Radio','MOSS'],
 ['Packet Petrel','PTR'],['Velvet Router','VELV'],['Static Turnip','TRNP'],['Minted Mittens','MITT'],
 ['Paper Meteor','METR'],['Pocket Comet','PCKT'],['Plasma Pudding','PUD'],['Midnight Crouton','CROUT'],
 ['Pixel Pigeon','PIGN'],['Crystal Cassette','CASS'],['Turbo Kettle','KTTL'],['Analog Axolotl','AXOL'],
 ['Soup Frequency','SOUP'],['Quiet Quasar','QSR'],['Buffer Bunny','BNNY'],['Neon Noodle','NOOD'],
] as const;
export const adjectives=['Cosmic','Velvet','Radio','Clockwork','Mirror','Pixel','Static','Night','Sonic','Feral','Solar','Paper','Turbo','Orbit','Frost','Vanilla','Cherry','Pocket','Echo','Loop','Raster','Plasma','Copper','Iris','Ivory','Summer','Indigo','Flash','Mini','Bubble','Alpine','Phantom'];
export const nouns=['Heron','Pancake','Badger','Pudding','Tape','Meerkat','Bean','Moth','Yak','Otter','Kettle','Comet','Finch','Carousel','Mango','Medusa','Daisy','Violin','Panda','Raven','Gecko','Cloud','Jelly','Saturn','Pretzel','Turnip','Palace','Meteor','Spoon','Grove','Modem','Cassette'];
export const colors=['#8c9aff','#62d5b5','#e3bc75','#ec959c','#89c3e3','#a0d39a','#d5a5d6','#abb7cd'];
const lex=new Map<string,string>();
function phrase(en:string,ru:string){lex.set(en,ru);return en}
export const t=phrase;
export const crowdProfiles=[
 {style:t('Patient observer','Терпеливый наблюдатель'),goal:t('Preserve simulated capital','Сохранить игровой капитал')},
 {style:t('Exploring newcomer','Любопытный новичок'),goal:t('Learn market patterns','Изучать поведение рынка')},
 {style:t('Selective large holder','Избирательный крупный держатель'),goal:t('Manage concentration','Управлять концентрацией')},
 {style:t('Project-focused participant','Участник конкретного проекта'),goal:t('Observe project development','Наблюдать развитие проекта')},
 {style:t('Narrative enthusiast','Любитель сюжетов'),goal:t('Follow fictional community news','Следить за игровыми новостями')},
 {style:t('Short-horizon observer','Участник короткого горизонта'),goal:t('Study short-term movement','Изучать короткие колебания')},
 {style:t('New-listing specialist','Наблюдатель новых монет'),goal:t('Explore new listings','Изучать новые монеты')},
 {style:t('Cautious analyst','Осторожный аналитик'),goal:t('Limit uncertain exposure','Ограничивать неопределённые позиции')},
 {style:t('Contrarian observer','Независимый наблюдатель'),goal:t('Test competing hypotheses','Проверять разные гипотезы')},
] as const;
export const failureCaptions={
 liquidity:t('A fictional project lost accessible liquidity. Observe reserve and participant changes; apparent price alone does not establish safety.','У вымышленного проекта снизилась доступная ликвидность. Сравните резервы и действия участников: одна цена не доказывает безопасность.'),
 abandoned:t('Attention to this fictional project declined. Inactive projects may remain quoted but become harder to exchange.','Внимание к этому игровому проекту снизилось. Даже при наличии котировки обмен может стать затруднительным.'),
 confidence:t('Confidence in the fictional project deteriorated. Compare actual fills, concentration and remaining reserves before drawing conclusions.','Доверие к вымышленному проекту ухудшилось. Сравните реальные игровые сделки, концентрацию и остаточные резервы перед выводом.'),
} as const;
export const analysisCaptions={
 thin:t('Reduced simulated liquidity','Сниженная игровая ликвидность'),
 concentration:t('Concentrated simulated holdings','Концентрация игровых активов'),
 young:t('Short fictional listing history','Короткая игровая история'),
 exposure:t('Own simulated inventory exposure','Собственная позиция NPC'),
 basis:t('Own historical acquisition basis','Собственная история покупок NPC'),
 expertise:t('Relevant fictional topic expertise','Индивидуальная тематическая экспертиза NPC'),
 uncertainty:t('Uncorroborated fictional headline','Неподтверждённая игровая публикация'),
 caution:t('Fictional risk exercise','Игровой сценарий риска'),
 awareness:t('Fictional news context','Игровой новостной контекст'),
 ordinary:t('Observed simulated market conditions','Наблюдаемые условия игрового рынка'),
} as const;
export const studioCaptions={
 riskTitle:t('Fictional risk exercise · Dump','Игровой сценарий риска · Дамп'),
 riskBody:t('The sandbox is exploring negative fictional sentiment. Independent NPCs may observe, buy, sell or ignore it. Price changes and outcomes are not guaranteed.','В симуляции запущен сценарий ухудшения игрового настроения. Независимые NPC могут наблюдать, покупать, продавать или игнорировать его. Изменение цены и результат не гарантированы.'),
 interestTitle:t('Fictional attention exercise','Игровая волна внимания'),
 interestBody:t('The sandbox is exploring a synthetic attention event. NPCs may observe, buy, sell or ignore it. No price outcome is guaranteed.','В симуляции запущена игровая волна внимания. NPC могут наблюдать, покупать, продавать или игнорировать её. Изменение цены не гарантировано.'),
 published:t('Private fictional publication','Личная игровая публикация'),
 cooled:t('Initial attention window closed','Первоначальный всплеск внимания закончился'),
 author:t('Studio · simulation','Студия · симуляция'),
};
export function translateEngineText(text:string,locale:string){return locale.toLowerCase().startsWith('ru')?lex.get(text)??text:text}
export const roles=[
 t('Regular observer','Обычный участник'),t('Newcomer','Новичок'),t('Large holder','Крупный держатель'),t('Developer','Разработчик'),
 t('Influencer','Инфлюенсер'),t('Automated scalper NPC','NPC-скальпер'),t('Launch-time sniper NPC','Стартовый NPC-снайпер'),
 t('Suspicious account','Подозрительная учётная запись'),t('Synthetic engagement NPC','NPC искусственной активности')];
export const actorNames=['Mara Finch','Ellis Frame','Tarn Archive','Kei Studio','Rook Bulletin','Index Node','First Frame','Alias Nine','Echo Relay'];
export const acts=[
 t('Compared the latest reports','Сопоставил последние сообщения'),t('Discovered this project','Заметил проект'),t('Changed its observed share','Изменил свою долю'),t('Published a project note','Опубликовал заметку о проекте'),
 t('Shared a briefing','Поделился обзором'),t('Refreshed an activity signal','Обновил сигнал активности'),t('Appeared at launch','Появился при запуске'),
 t('Appeared in a flagged cluster','Замечен в отмеченной группе'),t('Repeated a previous reaction','Повторил прежнюю реакцию')];
export const sources=['Sable Dispatch','The Frame Desk','Cloudline Wire','Night Archive','Atlas Room','The Loop Journal'];
// News, story bodies and social replies are wholly original fiction.
export const stories=[
 [t('A pigeon conducts the rooftop orchestra','Голубь дирижирует оркестром на крыше'),t('A short clip from a fictional rooftop rehearsal is circulating. Several projects have adopted the same motif.','По сети расходится ролик с вымышленной репетиции на крыше. Сразу несколько проектов выбрали тот же мотив.')],
 [t('The kettle choir broadcasts at midnight','Чайниковый хор выходит в эфир в полночь'),t('A late-night sound experiment has turned an ordinary kitchen object into an in-world meme.','Ночной звуковой эксперимент превратил обычный кухонный предмет во внутриигровой мем.')],
 [t('An illustrator rediscovers the paper moon','Иллюстратор заново открывает бумажную луну'),t('An old hand-cut poster has resurfaced in the archive. New imitators are claiming its imagery.','В архиве нашли старый бумажный плакат. Новые подражатели уже присваивают его образы.')],
 [t('Festival mascot steals the curtain call','Талисман фестиваля затмил актёров на поклоне'),t('A fictional stage mascot accidentally took the final bow and inspired a wave of related projects.','Вымышленный талисман случайно вышел на финальный поклон и вдохновил целую волну проектов.')],
 [t('Claims about a glass moon divide the studio','Слухи о стеклянной луне раскололи студию'),t('A creator has repeated a striking claim without a primary source. The desk is comparing independent accounts.','Автор повторил громкий слух без первоисточника. Редакция сверяет независимые свидетельства.')],
 [t('Cloud portrait goes viral overnight','Портрет в облаках за ночь стал вирусным'),t('A fictional photograph is being shared far more widely than its original caption. Context remains incomplete.','Вымышленное фото разошлось гораздо шире исходной подписи. Контекст пока неясен.')],
 [t('Workshop debuts a pocket weather station','Мастерская представила карманную метеостанцию'),t('A tabletop invention from the virtual studio prompted a stream of community interpretations.','Настольное изобретение виртуальной студии вызвало поток интерпретаций сообщества.')],
 [t('Arcade championship ends in an unlikely draw','Аркадный чемпионат завершился неожиданной ничьей'),t('A simulated arcade match has created a shared catchphrase. Several communities are using it independently.','Вымышленный матч породил общую крылатую фразу. Несколько сообществ независимо друг от друга стали её использовать.')],
 [t('Archive corrects a miscaptioned poster','Архив исправил неверную подпись к плакату'),t('The archive published a correction after comparing its own record with the circulating claim.','Архив опубликовал поправку, сопоставив свою запись с популярной версией.')],
] as const;
// Contemporary broad culture-inspired fictional stories, independent of any
// real publisher, named person, or external market. Used only by crowd-5.
export const seasonalFiction=[
 [t('Winter otter postcard gets a second life','Зимняя открытка с выдрой получила вторую жизнь'),t('An imaginary community art workshop is remixing a handmade winter mascot. The studio lists its own fictional entries.','Воображаемая творческая мастерская переосмысляет самодельный зимний талисман. Студия публикует только свои вымышленные работы.')],
 [t('Retro pixel picnic opens in the arcade','В аркаде открылся ретропикник из пикселей'),t('A simulated indie game challenge invites players to build a tiny pixel village from shared fictional assets.','Вымышленный конкурс независимых игр предлагает построить маленькую пиксельную деревню из общих игровых элементов.')],
 [t('Paper constellations fill the maker gallery','Галерея мастеров заполнилась бумажными созвездиями'),t('The fictional astronomy club displays handcrafted stars in a community art exhibit. No outside scientific claim is made.','Вымышленный астрономический клуб показывает самодельные звёзды на выставке сообщества. Это не утверждение о реальном научном открытии.')],
 [t('An imaginary food festival votes for a tiny pastry','Воображаемый гастрономический фестиваль выбирает крошечное пирожное'),t('Several fictional cooks submit their own miniature recipes and mascots to a playful studio poll.','Несколько вымышленных поваров отправили миниатюрные рецепты и талисманы на шуточное голосование студии.')],
 [t('Community music workshop trades eight-bar loops','Музыкальная мастерская обменивается восьмитактовыми идеями'),t('The virtual studio hosts an original music-themed creative challenge. Its fictional participants are comparing their own ideas.','Виртуальная студия проводит творческий конкурс на музыкальную тему. Вымышленные участники сравнивают собственные идеи.')],
 [t('Craft club builds a miniature snowy railway','Клуб мастеров строит миниатюрную снежную железную дорогу'),t('A fictional tabletop project has prompted imaginative sketches across the studio. The desk separates sketches from completed builds.','Вымышленный настольный проект вдохновил эскизы в разных уголках студии. Редакция отличает наброски от завершённых работ.')],
 [t('A virtual observatory corrects its robot mascot caption','Виртуальная обсерватория поправляет подпись к роботу-талисману'),t('The fictional archive updated a caption after checking its own project notes. Earlier interpretations remain available for study.','Вымышленный архив уточнил подпись после проверки собственных заметок. Прежние интерпретации доступны для изучения.')],
 [t('The studio opens a year-end miniature art exchange','Студия открыла обмен миниатюрными работами к концу года'),t('A make-believe gallery invites creators to share original small crafts. Participation is a fictional event, not real news.','Воображаемая галерея приглашает авторов поделиться оригинальными маленькими поделками. Участие — игровое событие, а не реальная новость.')],
] as const;
// Original fictional Chinese-language meme studio. Names are invented in-game;
// language is a community theme, never an ethnicity or nationality attribute.
export const cnMemeNames=[['云团漫游','YUNTU'],['月饼彗星','BINGSTAR'],['纸灯小宇宙','PAPERLIT'],['松鼠茶会','TEATREE'],['软糖小卫星','GUMSAT'],['星星邮局','STARPOST'],['小猫收音机','MEOWRAD'],['蓝鲸的雨伞','WHALEUM'],['熊猫滑板社','PANDASK'],['像素桂花','PIXFLOW'],['气泡气象站','BUBBLEWX'],['月亮书签','MOONTAG']] as const;
export const cnActorNames=['云页','星灯','纸舟','竹影','月光邮局','小风窗','晨露','青石','回声册'];
export const cnSources=['纸舟电台','微光通讯','云端画室'];
export const cnStories=[
 [t('A paper-lantern meme circulates in the fictional Chinese-language community','В вымышленном китайскоязычном сообществе обсуждают мем с бумажным фонариком'),t('An original fictional drawing by the in-game studio inspired a series of invented projects. No external market or real asset is referenced.','Оригинальный вымышленный рисунок игровой студии вдохновил несколько придуманных проектов. Реальные активы и рынки здесь не используются.')],
 [t('The fictional cloud-cat sticker becomes popular','В вымышленном китайскоязычном чате набирает популярность стикер с облачным котом'),t('The fictional community is sharing an animated sticker, and some in-world participants are paying attention to related projects.','Вымышленное сообщество делится анимированным стикером; часть игровых участников заинтересовалась связанными проектами.')],
 [t('The fictional moon postcard club attracts new members','Вымышленный китайскоязычный клуб лунных открыток привлекает новых участников'),t('An imaginary creative event prompted new original memes. Attention may rise or fade as the simulation unfolds.','Воображаемое творческое событие породило новые оригинальные мемы. Интерес может расти или угасать по мере развития симуляции.')],
] as const;
export const cnWaveLabel=t('Fictional large-holder demand wave in the Chinese-language community','Игровая волна спроса крупных участников китайскоязычного сообщества');
export const cnCoolingLabel=t('The fictional demand wave ends; later prices depend on actual swaps','Игровая волна спроса завершилась; дальнейшая цена зависит от реальных внутриигровых сделок');
export const captions={
 origin:t('First fictional report','Первое вымышленное сообщение'), relay:t('Picked up by the community','Подхвачено сообществом'), check:t('Independent desk adds context','Независимая редакция добавила контекст'),
 open:t('Project first observed','Проект впервые замечен'), attention:t('Community attention increased','Внимание сообщества выросло'), migrate:t('Project reached its next stage','Проект перешёл на следующий этап'),
 late:t('Attention returned to baseline','Внимание вернулось к обычному уровню'),
 replies:[t('Is there an independent source?','Есть ли независимый источник?'),t('The timeline is more useful than the headline.','Хронология полезнее одного заголовка.'),t('Keeping this on my observation list.','Оставлю это в списке наблюдений.')],
};
export const scenarioDescriptions:Record<Scenario,string>={
 growth:t('Steady community growth','Постепенный рост сообщества'),viral:t('Viral attention wave','Волна вирусного интереса'),fade:t('Attention rapidly fades','Быстрое угасание внимания'),
 panic:t('A broad panic wave','Волна массовой паники'),recovery:t('Community activity recovers','Активность сообщества восстанавливается'),sideways:t('A quiet sideways phase','Спокойная боковая фаза'),
 abandoned:t('Development updates stop','Обновления проекта прекратились'),fraud:t('An investigation confirms misleading claims','Расследование выявило вводящие в заблуждение заявления'),comeback:t('An old meme returns','Старый мем снова популярен'),
};
export const sig={
 concentration:t('Concentrated ownership','Высокая концентрация долей'), bots:t('Repeated synthetic engagement','Повторяющаяся искусственная активность'),
 source:t('No independent source','Нет независимого источника'), gap:t('Developer updates stopped','Обновления разработчика прекратились'),
 clone:t('Identity overlaps another project','Название и образ совпадают с другим проектом'), pool:t('Virtual liquidity disappeared','Виртуальная ликвидность исчезла'),
 silence:t('Community activity vanished','Активность сообщества исчезла'), counts:t('Displayed reach disagrees with distinct participants','Заявленный охват расходится с числом уникальных участников'),
};
export const otherOptions=[
 t('A bright avatar proves the claim','Яркий аватар доказывает заявление'),t('A short ticker confirms the source','Короткий тикер подтверждает источник'),
 t('Recent popularity guarantees authenticity','Недавняя популярность гарантирует подлинность'),t('A price move alone identifies the cause','Одно изменение цены раскрывает причину'),
];
export const patterns=[
 ['rug',t('Vanishing pool','Исчезнувший пул'),sig.pool,sig.concentration,t('The archived reserve fell while control was concentrated. Compare the sequence with other records; a price fall alone proves nothing.','Архивный резерв сократился при концентрированном контроле. Сверяйте последовательность с другими данными: одно падение цены ничего не доказывает.')],
 ['developer',t('The silent studio','Замолчавшая студия'),sig.gap,sig.silence,t('Promised updates stopped before engagement declined. Check old statements and look for independent evidence of ongoing work.','Обещанные обновления прекратились до снижения интереса. Сверяйте старые заявления и ищите независимые подтверждения работы.')],
 ['boost',t('The echo chamber','Эхо-камера'),sig.bots,sig.counts,t('Repetitive reactions came from a narrow set of profiles. Broad reach did not translate into independent participation.','Однотипные реакции исходили от узкой группы профилей. Большой охват не означал независимого участия.')],
 ['community',t('The hollow crowd','Мнимая толпа'),sig.counts,sig.bots,t('The reported audience grew without a corresponding increase in distinct voices. Inspect different sources rather than trusting a single counter.','Заявленная аудитория росла без роста числа самостоятельных голосов. Сопоставляйте разные источники вместо доверия одному счётчику.')],
 ['false-news',t('An unverified headline','Непроверенный заголовок'),sig.source,sig.counts,t('A second account repeated the original claim but did not independently verify it. Trace the report back to its first source.','Второй аккаунт повторил исходное сообщение, но не проверил его независимо. Проследите сообщение до первоисточника.')],
 ['clone',t('Two similar identities','Два похожих образа'),sig.clone,sig.source,t('A new project borrowed another project’s visual identity. Compare the original timeline and listed author rather than relying on a logo.','Новый проект заимствовал образ другого. Сверяйте исходную хронологию и автора, а не только логотип.')],
 ['concentration',t('A small circle','Узкий круг'),sig.concentration,sig.pool,t('The largest profiles controlled an outsized share. Compare the distribution through time before interpreting community support.','Крупнейшие профили контролировали непропорционально большую долю. Сравните распределение во времени, прежде чем оценивать поддержку сообщества.')],
 ['statistics',t('Conflicting counters','Противоречивые счётчики'),sig.counts,sig.source,t('The activity counter and distinct participants told different stories. Compare measurement definitions and independent evidence.','Счётчик активности и число участников показали разное. Сопоставьте определения метрик и независимые данные.')],
 ['disappearance',t('A sudden silence','Внезапная тишина'),sig.silence,sig.bots,t('A sharp drop followed synchronized activity. The sequence merits investigation, but an isolated quiet period does not establish fraud.','После синхронной активности произошёл резкий спад. Последовательность заслуживает проверки, но один период тишины не доказывает мошенничество.')],
] as const;
