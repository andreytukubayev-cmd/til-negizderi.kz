// Где происходит разговор: фон сцены и место персонажей на нём
window.Places = (() => {
    // Один фон на все диалоги темы
    const PLACES = {
        canteen: 'stud_stolovaya prof_stolovaya shk_stolovaya shk_magazin easy_kafe easy_duken long_dos', station: 'stud_aeroport long_zhol', library: 'stud_biblioteka shk_domashka', dorm: 'stud_obshezhitie shk_utro shk_prazdnik shk_telefon shk_video shk_chat shk_dostavka easy_qonaq long_pater long_sheber long_dastur',
        gym: 'stud_sportzal shk_kruzhok', clinic: 'stud_bolnica easy_densaulyq long_emhana', street: 'stud_transport shk_doroga easy_koshe', yard: 'stud_vyhodnye prof_subbotnik shk_druzya long_pikir', police: 'spec_policia',
        classroom: 'stud_para stud_proekt prof_urok prof_plan_otchet prof_povishenie_kvalif shk_urok shk_kontrolnaya',
        meeting: 'stud_soveshanie prof_soveshanie prof_konferenciya prof_metodobiedinenie prof_rodit_sobran spec_planovoe_soveschanie spec_tender spec_atestacia',
        cabinet: 'stud_dekanat prof_zhurnal prof_konflikt_kollegi spec_proverka_kontrol spec_dokumentooborot spec_sluzhebnaya spec_konflikt_nachalnik spec_telefon_grazhdanin spec_telefon_kollegi easy_telefon long_zhumys',
        office: 'stud_stipendiya spec_priem_grazhdan spec_tson easy_uaqyt', campus: 'prof_konflikt_stud shk_peremena easy_salem'
    };
    // Что видно над головами: середина кадра у парня, у девушки (доля ширины) и сдвиг вверх (доля высоты)
    const VIEWS = {
        canteen: [.45, .67, .2], station: [.75, .22, .1], library: [.7, .17, .16], dorm: [.22, .8, .3], gym: [.72, .12, .15], clinic: [.755, .345, .3],
        street: [.84, .12, .1], yard: [.2, .78, .1], police: [.35, .74, .24], classroom: [.555, .78, .3], meeting: [.37, .78, .3], cabinet: [.3, .75, .28],
        office: [.25, .78, .2], campus: [.9, .2, .25]
    };
    // У наборов пользователей место угадываем по названию
    const WORDS = [
        ['canteen', /столов|кафе|ресторан|магазин|рын(ок|к)|базар|еда|обед|покупк/], ['station', /аэропорт|вокзал|поезд|самол/],
        ['street', /автобус|такси|дорог|улиц|транспорт|останов/], ['clinic', /аптек|больниц|врач|здоров|поликлиник|лекарств/], ['library', /библиот|книг/],
        ['gym', /спорт|трениров|фитнес/], ['dorm', /общежит|сосед|дом|квартир|семь/], ['police', /полиц|штраф/], ['yard', /выходн|парк|прогул|погод|знаком|природ/],
        ['meeting', /совещ|собран|конференц|встреч/], ['classroom', /урок|школ|универ|колледж|заняти|лекци|экзамен/], ['cabinet', /работ|офис|документ|собесед|начальн|телефон|звон/],
        ['office', /банк|цон|почт|приём|прием/]
    ];
    function of(theme, name) {
        const ready = Object.keys(PLACES).find(p => PLACES[p].split(' ').includes(theme));
        if (ready) return ready;
        const title = String(name || window.WHEELS_LIBRARY?.[theme]?.titleRu || theme).toLowerCase();
        return WORDS.find(([, w]) => w.test(title))?.[0] || 'campus';
    }
    return { VIEWS, of };
})();
