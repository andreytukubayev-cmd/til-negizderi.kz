// Какие ответы подходят к вопросу по смыслу, кроме своего (тот же номер подходит всегда).
// По строке на тему: шесть вопросов через запятую, в каждом номера подходящих ответов среднего колеса.
// Сомнительный ответ принимаем: напрасное «не подходит» хуже, чем лишнее «подошло».
const Answers = (() => {
    const ALSO = {
        stud_stolovaya: ',025,,2,,', stud_aeroport: '4,,5,5,0,', stud_soveshanie: ',34,4,14,3,24', stud_biblioteka: ',025,03,2,0,012',
        stud_para: ',,,4,3,', stud_obshezhitie: ',,1,124,,', stud_sportzal: '4,5,,02,0,014', stud_dekanat: ',2,,024,12,0124',
        stud_vyhodnye: '45,0345,01345,5,015,3', stud_proekt: '134,,345,0,0,1', stud_stipendiya: '1,04,,,01,', stud_transport: '1,0,4,,2,0',
        stud_bolnica: '235,,03,025,1,', prof_soveshanie: ',,,,,', prof_urok: ',03,,4,,4', prof_subbotnik: ',5,,,2,1',
        prof_konferenciya: '3,23,3,,3,', prof_zhurnal: '2,2,01,,,3', prof_rodit_sobran: '5,,4,,2,0', prof_plan_otchet: '5,3,,5,15,0',
        prof_povishenie_kvalif: ',5,,,,', prof_stolovaya: ',,,5,,3', prof_konflikt_stud: '123,23,135,1,5,24', prof_konflikt_kollegi: '12,0,1,,,',
        spec_priem_grazhdan: '1,0,,,,', spec_planovoe_soveschanie: ',,,,1,', spec_proverka_kontrol: ',,4,5,2,0', spec_dokumentooborot: '5,3,,1,0,0',
        spec_policia: ',0,0,,,0', spec_tender: '1,,1,0,,3', spec_sluzhebnaya: '4,35,,1,0,13', spec_tson: ',,0,,2,', spec_atestacia: ',,,,,',
        spec_konflikt_nachalnik: '12,02,01,5,,3', spec_telefon_grazhdanin: '1,0,,5,235,', spec_telefon_kollegi: '1,0,,4,3,',
        easy_salem: '1,,,4,3,', easy_kafe: '5,2,,,,0', easy_koshe: ',0,,,0,1', easy_duken: ',,,,0,', easy_uaqyt: ',,3,,,4', easy_telefon: ',02,0,,,', easy_densaulyq: '1,0,5,,,012', easy_qonaq: '1,,,,,',
        long_dos: '4,,,,,', long_pater: '5,,,,,', long_emhana: ',,,,,', long_zhol: ',,,,,', long_zhumys: ',,,,,', long_sheber: ',2,,,,', long_dastur: ',,,,,', long_pikir: ',,,,,',
        shk_utro: ',,,,3,', shk_doroga: ',,,5,,', shk_urok: '3,3,35,,3,3', shk_peremena: ',3,,,,', shk_stolovaya: ',,,,,4', shk_kontrolnaya: ',,4,,,',
        shk_kruzhok: '1,03,,,,', shk_druzya: '2,,0,,,', shk_domashka: ',3,5,,2,', shk_prazdnik: ',,,,,0', shk_telefon: ',,5,2,,', shk_magazin: ',,,,,', shk_video: ',,,,,', shk_chat: ',,,,,', shk_dostavka: ',0,,,,'
    };

    // Для наборов, которые собрали люди или ИИ, смотрим только на вид вопроса и ответа
    const first = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9:?, ]/g, ' ').trim();
    const starts = (s, words) => new RegExp(`^(${words})(?![а-я])`).test(s);
    const WEEK = /понедельник|вторник|сред[уы]|четверг|пятниц|суббот|воскресень|завтра|сегодня|вечером|утром|час|минут|недел|месяц|январ|феврал|март|апрел|ма[ея]|июн|июл|август|сентябр|октябр|ноябр|декабр|год|скоро|поздн|днем|ночью/;
    function kindOfQuestion(ru) {
        const q = first(ru), has = words => new RegExp(`(^|[ ,])(${words})(?![а-я])`).test(q);
        if (!/\?\s*$/.test(ru)) return '';
        if (has('сколько стоит|сколько стоят|какая цена|почем')) return 'price';
        if (has('когда|во сколько|который час')) return 'time';
        if (has('где|куда|откуда')) return 'place';
        if (has('кто|кого|кому|с кем')) return 'person';
        return has('что|чего|чем|как|какой|какая|какое|какие|какую|каком|почему|зачем|сколько|чей|чья|о чем') ? 'open' : 'yesno';
    }
    function kindOfAnswer(ru) {
        const a = first(ru);
        if (starts(a, 'да|нет|конечно|еще нет|пока нет|ага|не')) return 'yesno';
        if (/тенге|тг(?![а-я])|рубл|доллар|бесплатн/.test(a)) return 'price';
        if (/\d:\d\d/.test(a) || WEEK.test(a)) return 'time';
        if (/этаж|кабинет|справа|слева|рядом|здесь|там(?![а-я])|напротив|улиц|за углом/.test(a)) return 'place';
        return '';
    }
    function alike(question, answer) {
        const q = kindOfQuestion(question), a = kindOfAnswer(answer);
        if (!q || !a || q === a) return true;       // непонятно, значит не придираемся
        if (q === 'yesno') return false;            // «Есть суп?» и «500 тенге» разбирает только список выше
        return a !== 'yesno' && q === 'open';
    }

    // Подходит ли ответ a к вопросу q
    function fits(theme, data, q, a) {
        if (q === a) return true;
        const row = ALSO[theme];
        return row ? row.split(',')[q].includes(a) : alike(data.outer[q]?.ru, data.middle[a]?.ru);
    }
    const wrong = (theme, data, q) => [0, 1, 2, 3, 4, 5].filter(a => !fits(theme, data, q, a));
    return { ALSO, fits, wrong, alike };
})();
if (typeof module !== 'undefined') module.exports = Answers;
else window.Answers = Answers;
