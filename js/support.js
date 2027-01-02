// Поддержать проект: карточки после уроков, в «Итогах» и чате и окно с QR.
// Пока qr и link пустые, посетители ничего не видят. Посмотреть заранее: адрес сайта + ?support=1
window.Support = (() => {
    const PAY = {
        qr: '',    // картинка с QR, например 'support-qr.png'
        link: ''   // ссылка на перевод, если она есть: на телефоне удобнее, чем QR
    };
    const preview = new URLSearchParams(location.search).has('support');
    const on = !!(PAY.qr || PAY.link) || preview;
    const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 3 12 3 8.8A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 9 2.2c0 3.2-2 6.7-9 11.7z"/></svg>';
    const thanked = () => Date.now() - Number(localStorage.getItem('tn_thanks') || 0) < 30 * 86400000;
    const WORDS = {
        stage: ['Урок помог?', 'Поддержите бесплатный сайт.'],
        place: ['Ещё одно место пройдено!', 'Помогите сайту любой суммой.'],
        final: ['Вы прошли весь день!', 'Помогите пройти его и другим: поддержите сайт любой суммой.'],
        route: ['Поддержать проект', 'Сайт бесплатный и без рекламы, он держится на вашей помощи.'],
        ai: ['Нужно больше сообщений?', 'Поддержите сайт любой суммой, и ИИ будет отвечать до 20 раз в день.']
    };
    // После «Поддержка отправлена» месяц не просим
    const card = where => !on || thanked() || window.Sets?.supporter && !window.Sets.admin ? '' : `<button type="button" class="sup-card" data-support>${heart}<span><b>${WORDS[where][0]}</b><small>${WORDS[where][1]}</small></span><em>Поддержать</em></button>`;

    function open() {
        let box = document.getElementById('supportBox');
        if (!box) {
            box = document.createElement('dialog');
            box.id = 'supportBox';
            box.setAttribute('aria-labelledby', 'supportTitle');
            box.innerHTML = `<div class="sup-say">${heart}<h2 id="supportTitle">Поддержать проект</h2>
                <p>Уроки бесплатные и такими останутся. Деньги идут на ИИ и новые темы. Тем, кто поддержал, ИИ отвечает до 20 раз в день вместо 5.</p><p id="supFuel"></p></div>
                ${PAY.link ? `<a class="ln-btn wide" href="${PAY.link}" target="_blank" rel="noopener">Перевести через Kaspi</a>` : ''}
                ${PAY.qr ? `<figure><img src="${PAY.qr}" alt="QR-код для перевода через Kaspi"><figcaption>Отсканируйте код в приложении Kaspi.</figcaption></figure>` : ''}
                ${!PAY.qr && !PAY.link ? '<figure class="sup-empty">Здесь будет QR Kaspi</figure>' : ''}
                <button type="button" class="ln-btn wide" data-author data-close>Я учитель, хочу свои уроки</button><button type="button" class="ln-btn ghost wide" data-done>Поддержка отправлена</button><button type="button" class="ln-btn ghost wide" data-close>Не сейчас</button>`;
            box.addEventListener('click', e => {
                if (e.target.closest('[data-done]')) {
                    if (!preview) localStorage.setItem('tn_thanks', Date.now());
                    document.querySelectorAll('.sup-card').forEach(c => { c.outerHTML = '<p class="sup-thanks">Спасибо за поддержку!</p>'; });
                    box.close();
                    window.Sets.showAuthor(true);   // имя нужно, чтобы сверить перевод и открыть функции
                } else if (e.target === box || e.target.closest('[data-close]')) box.close();
            });
            document.body.append(box);
        }
        window.Scene?.stop();
        document.getElementById('supFuel').innerHTML = window.Sets.fuelBar();
        window.Sets.loadFuel();
        box.showModal();
    }
    document.addEventListener('click', e => { if (e.target.closest('[data-support]')) open(); });
    document.addEventListener('DOMContentLoaded', () => {
        if (on) document.getElementById('headLogin').insertAdjacentHTML('beforebegin', `<button type="button" id="headSupport" data-support aria-label="Поддержать проект">${heart}</button>`);
    });
    // Тот же способ перевода для взноса автора
    const pay = () => `${PAY.link ? `<a class="ln-btn wide" href="${PAY.link}" target="_blank" rel="noopener">Перевести через Kaspi</a>` : ''}${PAY.qr ? `<figure><img src="${PAY.qr}" alt="QR-код для перевода через Kaspi"></figure>` : ''}${!PAY.qr && !PAY.link ? '<figure class="sup-empty">Здесь будет QR Kaspi</figure>' : ''}`;
    return { card, pay, on };   // on: есть куда переводить
})();
