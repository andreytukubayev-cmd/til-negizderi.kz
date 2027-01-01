// Правая панель с колёсами Луллия

if (typeof currentTheme === 'undefined') {
    var currentTheme = ''; // Инициализируем пустой строкой, выставим динамически
}
// Темы создают пользователи, поэтому их текст нельзя вставлять в разметку как есть
const escapeMarkup = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let rotations = { inner: 0, middle: 0, outer: 0 };
let originalEngineInitialized = false;

// Контроллер для автоматического удаления старых обработчиков window при регенерации колес
let wheelsAbortController = null;

function loadTheme(themeName) {
    const themeData = getThemeData(themeName);
    if (!themeData) return false;
    
    currentTheme = themeName;
    
    const themeTitleEl = document.getElementById('currentTheme');
    if (themeTitleEl) {
        // ИЗМЕНЕНИЕ: Если тема вариативная, выводим её со звёздочкой на табло
        if (themeData.isVariative) {
            themeTitleEl.innerHTML = `⭐ <span style="color: #ffd60a;">${escapeMarkup(themeData.titleRu || themeName)}</span>`;
        } else {
            themeTitleEl.innerText = themeData.titleRu || themeName;
        }
    }
    
    window.dataset = {
        outer: themeData.outer || [],
        middle: themeData.middle || [],
        inner: themeData.inner || []
    };
    
    regenerateWheels();
    
    // === ПРОСТОЕ ПЕРЕКЛЮЧЕНИЕ ВИДИМОСТИ ===
    const editBtn = document.getElementById('editConstructorBtn');
    if (editBtn) {
        if (themeName && themeName.startsWith('custom_')) {
            editBtn.style.display = 'flex'; // Просто показываем её, позиция возьмется из HTML
        } else {
            editBtn.style.display = 'none'; // Скрываем
        }
    }
    // ======================================
    
    return true;
}

function regenerateWheels() {
    // 1. Очищаем старые глобальные слушатели событий перед созданием новых колес
    if (wheelsAbortController) {
        wheelsAbortController.abort();
    }
    wheelsAbortController = new AbortController();

    const container = document.getElementById('wheelsContainer');
    if (!container) return;
    
    container.innerHTML = '';
    
    const deviceBody = document.createElement('div');
    deviceBody.className = 'device-body';
    
    const pointer = document.createElement('div');
    pointer.className = 'pointer-needle';
    
    const outerWheel = document.createElement('div');
    outerWheel.className = 'wheel outer-wheel';
    outerWheel.id = 'originalOuterWheel';
    
    const middleWheel = document.createElement('div');
    middleWheel.className = 'wheel middle-wheel';
    middleWheel.id = 'originalMiddleWheel';
    
    const innerWheel = document.createElement('div');
    innerWheel.className = 'wheel inner-wheel';
    innerWheel.id = 'originalInnerWheel';
    
    deviceBody.appendChild(outerWheel);
    deviceBody.appendChild(middleWheel);
    deviceBody.appendChild(innerWheel);
    deviceBody.appendChild(pointer);
    
    container.appendChild(deviceBody);
    
    // ===== КНОПКА СБРОС =====
    const resetBtn = document.createElement('button');
    resetBtn.id = 'resetWheelsBtn';
    resetBtn.className = 'reset-btn-outside';
    resetBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M1 4v6h6" />
            <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
        </svg>
    `;

    const deck = document.querySelector('.calc-wheels-deck');
    if (deck) {
        const oldReset = deck.querySelector('#resetWheelsBtn');
        if (oldReset) oldReset.remove();
        deck.appendChild(resetBtn);
    } else {
        container.appendChild(resetBtn);
    }
    
    resetBtn.addEventListener('click', function() {
        rotations = { inner: 0, middle: 0, outer: 0 };
        innerWheel.style.transform = 'rotate(0deg)';
        middleWheel.style.transform = 'rotate(0deg)';
        outerWheel.style.transform = 'rotate(0deg)';
        
        playClick();
        updateWheelsDisplay(0, 0, 0, true);
    });
    
    if (window.dataset && window.dataset.outer) {
        generateWheelCells(outerWheel, window.dataset.outer, 'outer');
        generateWheelCells(middleWheel, window.dataset.middle, 'middle');
        generateWheelCells(innerWheel, window.dataset.inner, 'inner');
    }
    
    // ИСПРАВЛЕНИЕ: Если мы в режиме конструктора — сохраняем углы, иначе — сбрасываем в 0
    if (!window.isConstructorMode) {
        rotations = { inner: 0, middle: 0, outer: 0 };
    }
    
    setupDragForWheel(innerWheel, 'inner');
    setupDragForWheel(middleWheel, 'middle');
    setupDragForWheel(outerWheel, 'outer');
    
    // Применяем сохраненные или новые углы поворота к элементам DOM после их пересоздания
    innerWheel.style.transform = `rotate(${rotations.inner}deg)`;
    middleWheel.style.transform = `rotate(${rotations.middle}deg)`;
    outerWheel.style.transform = `rotate(${rotations.outer}deg)`;
    
    updateWheelsDisplay(rotations.outer, rotations.middle, rotations.inner, true);
    
    originalEngineInitialized = true;
    
    if (typeof updateCurrentTheme === 'function') {
        updateCurrentTheme(currentTheme);
    }
}

/**
 * Функция принудительного поворота всех колес на выбранный сектор (1-6)
 */
function rotateToSector(sectorIndex) {
    const idx = sectorIndex - 1; // 0-5
    // Вычисляем угол. Так как getIndex считает против часовой стрелки через (-rotation), 
    // то для поворота сектора к маркеру нам нужен отрицательный угол: -idx * 60
    const targetAngle = -idx * 60;

    rotations.outer = targetAngle;
    rotations.middle = targetAngle;
    rotations.inner = targetAngle;

    const outerWheel = document.getElementById('originalOuterWheel');
    const middleWheel = document.getElementById('originalMiddleWheel');
    const innerWheel = document.getElementById('originalInnerWheel');

    if (outerWheel) outerWheel.style.transform = `rotate(${targetAngle}deg)`;
    if (middleWheel) middleWheel.style.transform = `rotate(${targetAngle}deg)`;
    if (innerWheel) innerWheel.style.transform = `rotate(${targetAngle}deg)`;
}
// Экспортируем в глобальную область
window.rotateToSector = rotateToSector;

function generateWheelCells(wheelEl, items, type) {
    if (!items || items.length === 0) return;
    
    const count = items.length;
    const angleStep = 360 / count;
    
    let dMax = 0, rIn = 0, rOut = 0, textRadius = 0;
    
    if (type === 'outer') {
        dMax = 640; rIn = 265; rOut = 320; textRadius = 295;
    } else if (type === 'middle') {
        dMax = 530; rIn = 195; rOut = 265; textRadius = 232;
    } else if (type === 'inner') {
        dMax = 390; rIn = 0; rOut = 195; textRadius = 160;
    }
    
    const cx = dMax / 2;
    const cy = dMax / 2;
    
    const colors = {
        outer: ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff'],
        middle: ['#f4f5f7', '#eaecf0', '#e1e4ea', '#d8dce4', '#cfd4dc', '#c6cbd6'],
        inner: ['#ffffff', '#f8f9fa', '#f1f3f5', '#e9ecef', '#dee2e6', '#ced4da']
    };
    
    wheelEl.innerHTML = '';
    
    for (let i = 0; i < count; i++) {
        const obj = items[i];
        const currentAngle = i * angleStep;
        
        const cell = document.createElement('div');
        cell.className = 'segment-cell';
        cell.style.position = 'absolute';
        cell.style.width = '100%';
        cell.style.height = '100%';
        cell.style.top = '0';
        cell.style.left = '0';
        cell.style.transform = `rotate(${currentAngle}deg)`;
        cell.style.transformOrigin = `${cx}px ${cy}px`;
        cell.style.overflow = 'visible';
        
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "wheel-svg");
        svg.setAttribute("viewBox", `0 0 ${dMax} ${dMax}`);
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.position = 'absolute';
        svg.style.top = '0';
        svg.style.left = '0';
        
        const startAngle = -120;
        const endAngle = -60;
        const sectorPathData = svgSectorPath(cx, cy, rIn, rOut, startAngle, endAngle);
        const sectorColor = colors[type][i % 6];
        
        const getArcPath = (radius) => {
            const startRad = (-116 * Math.PI) / 180;
            const endRad = (-64 * Math.PI) / 180;
            const x1 = cx + radius * Math.cos(startRad);
            const y1 = cy + radius * Math.sin(startRad);
            const x2 = cx + radius * Math.cos(endRad);
            const y2 = cy + radius * Math.sin(endRad);
            return `M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`;
        };
        
        const splitText = (text, limit) => {
            if (!text) return ['', ''];
            if (text.length <= limit || !text.includes(' ')) return [text, ''];
            const words = text.split(' ');
            let line1 = '', line2 = '';
            for (let w = 0; w < words.length; w++) {
                if ((line1 + words[w]).length <= limit) {
                    line1 += (line1 === '' ? '' : ' ') + words[w];
                } else {
                    line2 = words.slice(w).join(' ');
                    break;
                }
            }
            return line1 === '' ? [text.slice(0, limit), text.slice(limit)] : [line1, line2];
        };
        
        const limit = type === 'inner' ? 12 : 50;
        const [kkLine1, kkLine2] = splitText(obj.kk, limit);
        const [ruLine1, ruLine2] = splitText(obj.ru, limit);
        
        const step = 14;
        let svgContent = `<path d="${sectorPathData}" fill="${sectorColor}" stroke="white" stroke-width="2"/>`;
        let currentR = textRadius;
        
        if (kkLine2) {
            const pId = `p_kk_${type}_${i}`;
            svgContent += `<defs><path id="${pId}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-kk" font-size="14px" font-weight="800" fill="#1a1d24"><textPath href="#${pId}" startOffset="50%" text-anchor="middle">${escapeMarkup(kkLine1)}</textPath></text>`;
            currentR -= step;
            const pId2 = `p_kk2_${type}_${i}`;
            svgContent += `<defs><path id="${pId2}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-kk" font-size="14px" font-weight="800" fill="#1a1d24"><textPath href="#${pId2}" startOffset="50%" text-anchor="middle">${escapeMarkup(kkLine2)}</textPath></text>`;
            currentR -= step + 4;
        } else {
            const pId = `p_kk_${type}_${i}`;
            svgContent += `<defs><path id="${pId}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-kk" font-size="14px" font-weight="800" fill="#1a1d24"><textPath href="#${pId}" startOffset="50%" text-anchor="middle">${escapeMarkup(kkLine1)}</textPath></text>`;
            currentR -= step + 4;
        }
        
        if (ruLine2) {
            const pId = `p_ru_${type}_${i}`;
            svgContent += `<defs><path id="${pId}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-ru" font-size="11px" font-weight="600" fill="#4a5568"><textPath href="#${pId}" startOffset="50%" text-anchor="middle">${escapeMarkup(ruLine1)}</textPath></text>`;
            currentR -= step;
            const pId2 = `p_ru2_${type}_${i}`;
            svgContent += `<defs><path id="${pId2}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-ru" font-size="11px" font-weight="600" fill="#4a5568"><textPath href="#${pId2}" startOffset="50%" text-anchor="middle">${escapeMarkup(ruLine2)}</textPath></text>`;
        } else {
            const pId = `p_ru_${type}_${i}`;
            svgContent += `<defs><path id="${pId}" d="${getArcPath(currentR)}" fill="none"/></defs>`;
            svgContent += `<text class="svg-text-ru" font-size="11px" font-weight="600" fill="#4a5568"><textPath href="#${pId}" startOffset="50%" text-anchor="middle">${escapeMarkup(ruLine1)}</textPath></text>`;
        }
        
        svg.innerHTML = svgContent;
        cell.appendChild(svg);
        wheelEl.appendChild(cell);
    }
}

function svgSectorPath(cx, cy, rIn, rOut, startAngle, endAngle) {
    const toRad = Math.PI / 180;
    const x1_out = cx + rOut * Math.cos(startAngle * toRad);
    const y1_out = cy + rOut * Math.sin(startAngle * toRad);
    const x2_out = cx + rOut * Math.cos(endAngle * toRad);
    const y2_out = cy + rOut * Math.sin(endAngle * toRad);
    const x1_in = cx + rIn * Math.cos(endAngle * toRad);
    const y1_in = cy + rIn * Math.sin(endAngle * toRad);
    const x2_in = cx + rIn * Math.cos(startAngle * toRad);
    const y2_in = cy + rIn * Math.sin(startAngle * toRad);
    return `M ${x1_out} ${y1_out} A ${rOut} ${rOut} 0 0 1 ${x2_out} ${y2_out} L ${x1_in} ${y1_in} A ${rIn} ${rIn} 0 0 0 ${x2_in} ${y2_in} Z`;
}

let clickAudio = null;
try {
    clickAudio = new Audio('short-click.mp3');
    clickAudio.volume = 0.35;
} catch(e) {}

function playClick() {
    if (clickAudio) {
        clickAudio.currentTime = 0;
        clickAudio.play().catch(() => {});
    }
}

function setupDragForWheel(wheelEl, key) {
    let isDragging = false;
    let startAngle = 0;
    let lastSectorIndex = 0;
    
    const getAngle = (e) => {
        const rect = wheelEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return Math.atan2(clientY - cy, clientX - cx) * (180 / Math.PI);
    };
    
    const getCurrentSector = (rotation) => {
        let norm = (-rotation) % 360;
        if (norm < 0) norm += 360;
        return Math.round(norm / 60) % 6;
    };
    
    const onStart = (e) => {
        isDragging = true;
        startAngle = getAngle(e) - rotations[key];
        wheelEl.style.transition = 'none';
        lastSectorIndex = getCurrentSector(rotations[key]);
        e.preventDefault();
    };
    
    const onMove = (e) => {
        if (!isDragging) return;
        rotations[key] = getAngle(e) - startAngle;
        wheelEl.style.transform = `rotate(${rotations[key]}deg)`;
        
        const currentSector = getCurrentSector(rotations[key]);
        if (currentSector !== lastSectorIndex) {
            playClick();
            lastSectorIndex = currentSector;
            
            // Оптимизация: В режиме конструктора обновляем дисплей ТОЛЬКО при реальной смене сектора
            if (window.isConstructorMode) {
                updateWheelsDisplay(rotations.outer, rotations.middle, rotations.inner);
            }
        }
        
        // В обычном режиме обновляем на каждый сдвиг (для плавности текста калькулятора, если нужно)
        if (!window.isConstructorMode) {
            updateWheelsDisplay(rotations.outer, rotations.middle, rotations.inner);
        }
        e.preventDefault();
    };
    
    const onEnd = () => {
        if (!isDragging) return;
        isDragging = false;
        wheelEl.style.transition = 'transform 0.3s ease';
        rotations[key] = Math.round(rotations[key] / 60) * 60;
        wheelEl.style.transform = `rotate(${rotations[key]}deg)`;
        playClick();
        updateWheelsDisplay(rotations.outer, rotations.middle, rotations.inner, true); // Принудительно
    };
    
    // Передаем сигнал отмены (AbortSignal) во все глобальные слушатели
    const signal = wheelsAbortController.signal;
    
    wheelEl.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove, { signal });
    window.addEventListener('mouseup', onEnd, { signal });
    
    wheelEl.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false, signal });
    window.addEventListener('touchend', onEnd, { signal });
}

// Запоминаем последний обработанный сектор конструктора, чтобы не дергать DOM зря
let lastConstructorSector = -1;

function updateWheelsDisplay(outerRot, middleRot, innerRot, forceUpdate = false) {
    const getIndex = (rotation) => {
        let norm = (-rotation) % 360;
        if (norm < 0) norm += 360;
        return Math.round(norm / 60) % 6;
    };
    
    const outerIdx = getIndex(outerRot);
    const middleIdx = getIndex(middleRot);
    const innerIdx = getIndex(innerRot);

    // === ПЕРЕХВАТ ДЛЯ РЕЖИМА КОНСТРУКТОРА ===
    if (window.isConstructorMode) {
        const activeSector = outerIdx + 1; 
        
        // Защита: Вызываем switchToSector только если сектор реально изменился или это принудительный апдейт
        if (activeSector !== lastConstructorSector || forceUpdate) {
            lastConstructorSector = activeSector;
            if (typeof window.switchToSector === 'function') {
                window.switchToSector(activeSector);
            }
        }
        return; 
    }
    // =======================================

    if (!window.dataset || !window.dataset.outer) return;
    
    const outerData = window.dataset.outer[outerIdx];
    const middleData = window.dataset.middle[middleIdx];
    const innerData = window.dataset.inner[innerIdx];
    
    const qKk = document.getElementById('dash-q-kk');
    const qRu = document.getElementById('dash-q-ru');
    if (qKk) qKk.innerText = outerData?.kk || '-';
    if (qRu) qRu.innerText = outerData?.ru || '-';
    
    const aKk = document.getElementById('dash-a-kk');
    const aRu = document.getElementById('dash-a-ru');
    if (aKk) aKk.innerText = middleData?.kk || '-';
    if (aRu) aRu.innerText = middleData?.ru || '-';
    
    const rKk = document.getElementById('dash-r-kk');
    const rRu = document.getElementById('dash-r-ru');
    if (rKk) rKk.innerText = innerData?.kk || '-';
    if (rRu) rRu.innerText = innerData?.ru || '-';
}

window.findAndRenderTheme = function(aiSuggestedWord) {
    if (typeof searchTheme !== 'function') return;
    const matchedThemeId = searchTheme(aiSuggestedWord);
    if (matchedThemeId) {
        loadTheme(matchedThemeId);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (typeof getAllThemes === 'function') {
        const allThemes = getAllThemes();
        if (allThemes.length > 0) {
            loadTheme(allThemes[0]);
        }
    }
    
    const themeSearch = document.getElementById('themeSearch');
    const suggestionsBox = document.getElementById('searchSuggestions');
    const clearSearchBtn = document.getElementById('clearSearchBtn'); 

    if (themeSearch && suggestionsBox) {
        const toggleClearButton = (text) => {
            if (clearSearchBtn) {
                clearSearchBtn.style.display = text.length > 0 ? 'block' : 'none';
            }
        };

        const showSuggestions = (query) => {
            if (typeof getAllThemes !== 'function' || typeof getThemeData !== 'function') return;
            
            const allThemes = getAllThemes();
            suggestionsBox.innerHTML = ''; 
            
            const matches = allThemes.filter(themeKey => {
                if (!query) return true;
                const data = getThemeData(themeKey);
                const searchStr = `${themeKey} ${data?.titleRu || ''} ${data?.titleKk || ''}`.toLowerCase();
                return searchStr.includes(query.toLowerCase());
            });

            if (matches.length === 0) {
                suggestionsBox.innerHTML = '<div class="suggestion-item" style="color:#94a3b8; cursor:default;">Ничего не найдено</div>';
                suggestionsBox.style.display = 'block';
                return;
            }

            const itemsContainer = document.createElement('div');
            itemsContainer.className = 'suggestions-items-container';
            itemsContainer.style.maxHeight = '320px';
            itemsContainer.style.overflowY = 'auto';
            itemsContainer.style.scrollBehavior = 'smooth'; 

            matches.forEach(themeKey => {
                const data = getThemeData(themeKey);
                const title = data?.titleRu || themeKey;
                
                const div = document.createElement('div');
                const isCurrent = (currentTheme === themeKey);
                
                div.className = `suggestion-item ${isCurrent ? 'active-theme-item' : ''}`;
                
                // ИЗМЕНЕНИЕ: Если тема помечена как вариативная, красим её и добавляем звезду
                if (data && data.isVariative) {
                    div.innerHTML = `⭐ <span style="font-weight: 600; color: #ffd60a;">${escapeMarkup(title)}</span> <small style="color: #64748b; font-size: 10px; margin-left: 4px;">(36+ вар.)</small>`;
                } else {
                    div.innerText = title;
                }
                
                div.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    loadTheme(themeKey);
                    themeSearch.value = title; 
                    themeSearch.dataset.oldValue = title; 
                    toggleClearButton(title); 
                    hideSuggestions();
                    themeSearch.blur();
                    
                    if (window.innerWidth <= 768 && typeof openRightMenu === 'function') {
                        openRightMenu();
                    }
                });
                
                itemsContainer.appendChild(div);
            });

            suggestionsBox.appendChild(itemsContainer);

            if (matches.length > 8) {
                const scrollUpBtn = document.createElement('div');
                scrollUpBtn.className = 'suggestions-scroll-btn scroll-up';
                scrollUpBtn.innerHTML = '▲';
                
                const scrollDownBtn = document.createElement('div');
                scrollDownBtn.className = 'suggestions-scroll-btn scroll-down';
                scrollDownBtn.innerHTML = '▼';

                scrollUpBtn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    itemsContainer.scrollTop -= 110;
                });

                scrollDownBtn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    itemsContainer.scrollTop += 110;
                });

                suggestionsBox.insertBefore(scrollUpBtn, itemsContainer);
                suggestionsBox.appendChild(scrollDownBtn);
            }
            
            suggestionsBox.style.display = 'block';
        };

        const hideSuggestions = () => {
            suggestionsBox.style.display = 'none';
        };

        themeSearch.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            toggleClearButton(query); 
            showSuggestions(query); 
        });

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                themeSearch.value = ''; 
                themeSearch.dataset.oldValue = ''; 
                clearSearchBtn.style.display = 'none'; 
                themeSearch.focus(); 
                showSuggestions(''); 
            });
        }

        themeSearch.addEventListener('blur', () => {
            setTimeout(() => {
                if (themeSearch.value.trim() === '' && themeSearch.dataset.oldValue) {
                    themeSearch.value = themeSearch.dataset.oldValue;
                    toggleClearButton(themeSearch.value);
                }
                hideSuggestions();
            }, 250);
        });

        themeSearch.addEventListener('focus', () => {
            themeSearch.dataset.oldValue = themeSearch.value;
            themeSearch.value = ''; 
            toggleClearButton('');   
            showSuggestions('');    
        });

        themeSearch.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const query = themeSearch.value.trim();
                
                if (typeof searchTheme === 'function' && query.length > 0) {
                    const found = searchTheme(query);
                    if (found) {
                        loadTheme(found);
                        const data = typeof getThemeData === 'function' ? getThemeData(found) : null;
                        const title = data?.titleRu || found;
                        themeSearch.value = title;
                        themeSearch.dataset.oldValue = title;
                        toggleClearButton(themeSearch.value);
                    }
                }
                themeSearch.blur();
                hideSuggestions();
                
                if (window.innerWidth <= 768 && typeof openRightMenu === 'function') {
                    openRightMenu();
                }
            }
        });

        toggleClearButton(themeSearch.value);
    }
});
