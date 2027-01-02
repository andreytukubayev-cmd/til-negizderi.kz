// Картинка к большому колесу: кто, на чём и куда едет. Собирается из трёх рисунков
window.FunArt = (() => {
    const INK = 'stroke="#14232b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
    // Человек сидит в точке 0,0 (бедро), рост вверх примерно 62
    const body = (c, arm = '#f2c19a') => `<path d="M-13 2q-2-30 11-31t15 31z" fill="${c}" ${INK}/><path d="M4-20q10 8 20 9" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><circle cx="25" cy="-11" r="4" fill="${arm}"/>`;
    const head = `<circle cx="2" cy="-42" r="13" fill="#f2c19a" ${INK}/><circle cx="8" cy="-43" r="1.8" fill="#14232b"/><path d="M5-36q4 3 8 0" fill="none" ${INK}/>`;
    const WHO = {
        cosmo: `${body('#f4f7f8', '#dfe8ec')}<circle cx="2" cy="-43" r="19" fill="#f4f7f8" ${INK}/><circle cx="6" cy="-43" r="13" fill="#f2c19a" ${INK}/><circle cx="11" cy="-44" r="1.8"/><path d="M8-37q4 3 7 0" fill="none" ${INK}/><path d="M-9-20h9v8h-9z" fill="#5b9bff"/><path d="M-4-61l-5-10" ${INK}/><circle cx="-9" cy="-72" r="3.5" fill="#cb3b25"/>`,
        tourist: `${body('#ffb52e')}<path d="M-26-27h14v24h-14z" fill="#2e8b57" ${INK}/>${head}<path d="M-20-48h44q-6-4-10-4 0-13-12-13t-12 13q-6 0-10 4z" fill="#e9d6a8" ${INK}/><path d="M-2-16h13v9H-2z" fill="#14232b"/><circle cx="5" cy="-11.500" r="3" fill="#a9eaf0"/>`,
        blogger: `${body('#c184ff')}${head}<path d="M-11-43q-3-15 13-16 14 0 14 11-10-6-17-2-2 8-4 13z" fill="#cb3b25" ${INK}/><path d="M25-12l14-26" ${INK}/><rect x="33" y="-56" width="13" height="21" rx="2.5" fill="#14232b" transform="rotate(10 39 -45)"/><circle cx="39" cy="-50" r="2" fill="#a9eaf0"/>`,
        boss: `${body('#33454f')}<path d="M0-28l5 8 4-8z" fill="#fff"/><path d="M5-25l3 4-2 12-4-11z" fill="#cb3b25"/>${head}<path d="M-12-45q0-13 14-13 10 0 12 8-14-3-20 3z" fill="#6b7f89" ${INK}/><path d="M4-47h9" ${INK}/><path d="M3-38q5-4 11 0" fill="none" stroke="#6b7f89" stroke-width="3.500"/>`,
        student: `${body('#22c3d1')}<path d="M-25-25h13v20h-13z" fill="#ff7466" ${INK}/>${head}<path d="M-11-43q-1-15 13-15 13 1 13 10-14 0-26 5z" fill="#4a2f1d" ${INK}/><circle cx="8" cy="-43" r="5" fill="none" ${INK}/><path d="M-20-58L3-68l24 9L4-50z" fill="#14232b"/>`,
        robot: `<path d="M-14 2v-29h27V2z" fill="#9fb4be" ${INK}/><path d="M12-20l13 9" stroke="#6b7f89" stroke-width="6" stroke-linecap="round"/><path d="M-8-20h13v9H-8z" fill="#5ccf72"/><rect x="-14" y="-56" width="31" height="26" rx="5" fill="#c9d6dc" ${INK}/><circle cx="1" cy="-45" r="4" fill="#ffcf33" ${INK}/><circle cx="12" cy="-45" r="4" fill="#ffcf33" ${INK}/><path d="M0-36h12" ${INK}/><path d="M1-56v-9" ${INK}/><circle cx="1" cy="-68" r="4" fill="#cb3b25"/>`
    };
    const wheel = (x, r, y = -r) => `<g class="spin" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="#f4f7f8" stroke="#14232b" stroke-width="5"/><path d="M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}" stroke="#6b7f89" stroke-width="2"/></g>`;
    const legs = (x, y, c = '#3c5564') => `<path d="M${x} ${y}q18 4 15 20l-3 14" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;
    const rider = (who, x, y, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})">${WHO[who]}</g>`;
    // Земля это y=0, едет вправо, ширина до 150
    const BY = {
        bike: w => `${wheel(-34, 21)}${wheel(36, 21)}<path d="M-34-21l18-26 32 0 20 26M-16-47L2-21h-36M2-21l14-26-4-12h12" fill="none" stroke="#cb3b25" stroke-width="5" stroke-linejoin="round"/>${legs(-14, -56)}${rider(w, -14, -56)}`,
        scooter: w => `${wheel(-34, 10)}${wheel(36, 10)}<path d="M-36-16h60l12 6M34-14L24-76h-9" fill="none" stroke="#0a7484" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M-14-58l-3 40M-5-58l4 40" stroke="#3c5564" stroke-width="9" stroke-linecap="round"/>${rider(w, -10, -56)}`,
        moto: w => `${wheel(-38, 20)}${wheel(42, 20)}<path d="M-38-20l10-22h32l14-10 24 32M18-52l-4-14h10" fill="none" stroke="#14232b" stroke-width="5"/><path d="M-36-42h40l16-10 8 22H-20z" fill="#ffb52e" ${INK}/><path d="M-22-18h40" stroke="#9fb4be" stroke-width="8"/>${legs(-12, -44)}${rider(w, -12, -44)}`,
        taxi: w => `${rider(w, -6, -32, .82)}<path d="M-66-12v-26q2-6 24-8h84q24 4 26 16v18z" fill="#ffcf33" ${INK}/><path d="M-60-30h${124}" stroke="#14232b" stroke-width="7" stroke-dasharray="7 7"/>${wheel(-38, 14)}${wheel(40, 14)}<circle cx="64" cy="-28" r="4" fill="#fff" ${INK}/>`,
        bus: w => `<path d="M-76-12v-84q0-8 8-8H70q8 0 8 8v84z" fill="#5ccf72" ${INK}/><path d="M-68-94h40v36h-40zM-20-94h46v36h-46zM34-94h38v36H34z" fill="#d9f0f7" ${INK}/><svg x="-20" y="-94" width="46" height="36" viewBox="-20 -94 46 36">${rider(w, 0, -46, .68)}</svg><path d="M-20-94h46v36h-46z" fill="none" ${INK}/><path d="M-76-44H78" stroke="#1c7f45" stroke-width="6"/>${wheel(-44, 14)}${wheel(46, 14)}`,
        tram: w => `<path d="M0-104l-16-14 16-12 16 12z" fill="none" ${INK}/><path d="M-78-10v-86q0-8 8-8H70q8 0 8 8v86z" fill="#ff7466" ${INK}/><path d="M-70-92h38v36h-38zM-22-92h46v36h-46zM34-92h38v36H34z" fill="#d9f0f7" ${INK}/><svg x="-22" y="-92" width="46" height="36" viewBox="-22 -92 46 36">${rider(w, -2, -44, .68)}</svg><path d="M-22-92h46v36h-46z" fill="none" ${INK}/><path d="M-78-40H78" stroke="#fff" stroke-width="7"/>${[-54, -30, 30, 54].map(x => wheel(x, 9)).join('')}`
    };
    const sign = (t, y, w = 60) => `<rect x="${-w / 2}" y="${y}" width="${w}" height="17" rx="3" fill="#14232b"/><text y="${y + 13}" text-anchor="middle" font-size="12.500" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${t}</text>`;
    const door = '<path d="M-10 0v-28h20V0z" fill="#33454f"/>';
    const windows = (rows, y = -60) => rows.map((n, r) => Array.from({ length: n }, (_, i) => `<path d="M${(i - (n - 1) / 2) * 22 - 7} ${y + r * 22}h14v13h-14z" fill="#d9f0f7" ${INK}/>`).join('')).join('');
    const TO = {
        circus: `<path d="M-50 0v-46h100V0z" fill="#fff" ${INK}/><path d="M-50-46h20V0h-20zM-10-46h20V0h-20zM30-46h20V0H30z" fill="#cb3b25"/><path d="M-58-44Q-20-64 0-104 20-64 58-44z" fill="#ffcf33" ${INK}/><path d="M-20-44Q-8-70 0-104 8-70 20-44z" fill="#cb3b25"/><path d="M0-104v-16l16 6-16 5" fill="#5b9bff" ${INK}/><path d="M-12 0q0-30 12-32Q12-30 12 0z" fill="#33454f"/>${sign('ЦИРК', -50, 48)}`,
        cafe: `<path d="M-46 0v-72h92V0z" fill="#ffe2a6" ${INK}/><path d="M-52-46h104l-8-18h-88z" fill="#cb3b25" ${INK}/><path d="M-30-46l2-18h18v18zM12-46v-18h18l2 18z" fill="#fff"/>${door}<path d="M-38-36h20v20h-20zM18-36h20v20H18z" fill="#d9f0f7" ${INK}/><path d="M-12-94h22v8q0 10-11 10t-11-10zM10-92q9 0 7 6-2 5-8 4" fill="#fff" ${INK}/><path class="steam" d="M-5-98q-4-5 0-10M4-98q-4-5 0-10" fill="none" ${INK}/>${sign('КАФЕ', -72, 48)}`,
        office: `<path d="M-38 0v-118h76V0z" fill="#91bcff" ${INK}/>${windows([3, 3, 3], -92)}${door}${sign('ОФИС', -116, 48)}`,
        theatre: `<path d="M-54 0v-60h108V0z" fill="#f4e6d0" ${INK}/><path d="M-60-58L0-98l60 40z" fill="#e9cfa4" ${INK}/>${[-42, -24, 24, 42].map(x => `<path d="M${x - 4} 0v-56h8V0z" fill="#fff" ${INK}/>`).join('')}${door}<path d="M-9-82q9 5 18 0 0 16-9 17t-9-17z" fill="#ffcf33" ${INK}/>${sign('ТЕАТР', -52, 54)}`,
        museum: `<path d="M-52 0v-64h104V0z" fill="#d6adff" ${INK}/><path d="M-30-64q0-32 30-32t30 32z" fill="#b887ee" ${INK}/>${[-36, 36].map(x => `<path d="M${x - 9} 0v-30q0-9 9-9t9 9V0z" fill="#d9f0f7" ${INK}/>`).join('')}${door}${sign('МУЗЕЙ', -60, 56)}`,
        bank: `<path d="M-48 0v-82h96V0z" fill="#8fe09e" ${INK}/>${[-36, 36].map(x => `<path d="M${x - 6} 0v-56h12V0z" fill="#fff" ${INK}/>`).join('')}${door}<circle cy="-98" r="15" fill="#ffcf33" ${INK}/><text y="-92" text-anchor="middle" font-size="17" font-weight="800" font-family="system-ui,sans-serif" fill="#14232b">₸</text>${sign('БАНК', -78, 50)}`
    };
    function ride(who, by, to) {
        return `<svg viewBox="0 0 330 250" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="M-400 205h1200v60H-400z" fill="#6b7f89"/><path d="M-400 205h1200" stroke="#14232b" stroke-width="3"/><path d="M-400 236h1200" stroke="#fff" stroke-width="4" stroke-dasharray="26 20"/>
            <g transform="translate(262 204) scale(1.1)">${TO[to]}</g><g class="go"><g transform="translate(100 222) scale(1.14)">${BY[by](who)}</g></g></svg>`;
    }
    return { ride };
})();
