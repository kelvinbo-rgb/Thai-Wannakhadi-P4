// Thai-Wannakhadi-P4 — Interactive Thai & Chinese Lead-Reading Helper
// Modeled after ReadIt200-Book1 & Year2.2-Chinese

const lessonData = window.lessonData || [];
const mainContent = document.getElementById('main-content');

const navLearn = document.getElementById('nav-learn');
const navCustom = document.getElementById('nav-custom');
const navQuiz = document.getElementById('nav-quiz');
const navFullscreen = document.getElementById('nav-fullscreen');

// Modals
const wordModal = document.getElementById('word-modal');
const closeWordModalBtn = document.getElementById('close-word-modal');
const editTextModal = document.getElementById('edit-text-modal');
const closeEditModalBtn = document.getElementById('close-edit-modal');
const btnCancelEdit = document.getElementById('btn-cancel-edit');
const btnSaveText = document.getElementById('btn-save-text');
const btnResetText = document.getElementById('btn-reset-text');
const editTextInput = document.getElementById('edit-text-input');

const syncModal = document.getElementById('sync-modal');
const closeSyncModalBtn = document.getElementById('close-sync-modal');
const btnCloseSync = document.getElementById('btn-close-sync');
const btnCopySyncLink = document.getElementById('btn-copy-sync-link');
const syncQrcodeContainer = document.getElementById('sync-qrcode-container');
const syncSummaryBadge = document.getElementById('sync-summary-badge');

const clozeQuizModal = document.getElementById('cloze-quiz-modal');
const closeClozeQuizBtn = document.getElementById('close-cloze-quiz');
const clozeQuizHint = document.getElementById('cloze-quiz-hint');
const clozeQuizOptions = document.getElementById('cloze-quiz-options');
const btnClozeListen = document.getElementById('btn-cloze-listen');
const btnClozeReveal = document.getElementById('btn-cloze-reveal');

// State
let currentLessonIndex = 0;
let currentEditingLessonIndex = -1;
let currentClozeMode = 'normal'; // 'normal' | 'hide-focus'
let showAllChinese = true; // Default show Chinese with read-aloud for Thai learners!
let voicesList = [];
let playToken = 0;
let quizStreak = 0;
let quizMode = 'listen'; // 'listen' | 'meaning'

const playbackState = {
    sentences: [], // [{ th, zh }]
    sentenceIndex: 0,
    isPlaying: false,
    mode: 'echo', // 'echo' | 'continuous'
    pauseMode: 'manual',
    speed: 0.8,
    isEchoWaiting: false,
    timerId: null
};

// ================= Voices Setup (Thai + Chinese) =================
function updateVoices() {
    if ('speechSynthesis' in window) {
        voicesList = window.speechSynthesis.getVoices();
    }
}
updateVoices();
if ('speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = updateVoices;
}

function getBestThaiVoice() {
    if (voicesList.length === 0) updateVoices();
    const priorities = [
        v => /th[-_]TH/i.test(v.lang) && /Natural|Online|Premwadee|Niwat|Kanya|Google/i.test(v.name),
        v => /th[-_]TH/i.test(v.lang),
        v => /^th/i.test(v.lang)
    ];
    for (const p of priorities) {
        const f = voicesList.find(p);
        if (f) return f;
    }
    return null;
}

function getBestChineseVoice() {
    if (voicesList.length === 0) updateVoices();
    const priorities = [
        v => /zh[-_]CN/i.test(v.lang) && /Natural|Online|Xiaoxiao|Yunxi|Xiaoyi|Tingting|Google 普通话/i.test(v.name),
        v => /zh[-_]CN/i.test(v.lang) && /Microsoft|Google|Apple|Huihui|Yaoyao/i.test(v.name),
        v => /^zh[-_]CN$/i.test(v.lang),
        v => /^zh|cmn/i.test(v.lang)
    ];
    for (const p of priorities) {
        const f = voicesList.find(p);
        if (f) return f;
    }
    return null;
}

function speakThai(text, rate = 0.8, onEnd = null, tokenOverride = null) {
    if (!('speechSynthesis' in window)) {
        if (onEnd) onEnd();
        return;
    }
    const myToken = tokenOverride !== null ? tokenOverride : ++playToken;
    window.speechSynthesis.cancel();
    if (!text || !text.trim()) {
        if (onEnd) onEnd();
        return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'th-TH';
    utter.rate = rate;
    const v = getBestThaiVoice();
    if (v) utter.voice = v;

    let done = false;
    const finish = () => {
        if (done) return;
        done = true;
        if (myToken !== playToken) return;
        if (onEnd) onEnd();
    };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
}

function speakChinese(text, rate = 0.88, onEnd = null, tokenOverride = null) {
    if (!('speechSynthesis' in window)) {
        if (onEnd) onEnd();
        return;
    }
    const myToken = tokenOverride !== null ? tokenOverride : ++playToken;
    window.speechSynthesis.cancel();
    if (!text || !text.trim()) {
        if (onEnd) onEnd();
        return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = rate;
    const v = getBestChineseVoice();
    if (v) utter.voice = v;

    let done = false;
    const finish = () => {
        if (done) return;
        done = true;
        if (myToken !== playToken) return;
        if (onEnd) onEnd();
    };
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
}

// ================= Navigation & Fullscreen =================
navLearn.onclick = () => { stopPlayback(); setActiveNav('learn'); renderLessonList(); };
navCustom.onclick = () => { stopPlayback(); setActiveNav('custom'); renderCustomPracticeView(); };
navQuiz.onclick = () => { stopPlayback(); setActiveNav('quiz'); startQuiz(null, null); };

function setActiveNav(tab) {
    [navLearn, navCustom, navQuiz].forEach(b => b.classList.remove('active'));
    if (tab === 'learn') navLearn.classList.add('active');
    else if (tab === 'custom') navCustom.classList.add('active');
    else if (tab === 'quiz') navQuiz.classList.add('active');
}

if (navFullscreen) {
    navFullscreen.onclick = () => {
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
            const el = document.documentElement;
            if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        } else {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        }
    };
    const updateFs = () => {
        const isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
        navFullscreen.innerHTML = isFull ? '🗗 退出全屏' : '⛶ 全屏';
        navFullscreen.classList.toggle('in-fullscreen', isFull);
    };
    document.addEventListener('fullscreenchange', updateFs);
    document.addEventListener('webkitfullscreenchange', updateFs);
}

window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.code === 'Space' && playbackState.isEchoWaiting) {
        e.preventDefault();
        onEchoNextSentence();
    } else if (e.code === 'KeyR' && playbackState.isPlaying) {
        e.preventDefault();
        replayCurrentSentence();
    }
});

// ================= Storage Helpers =================
const STORAGE_PREFIX = 'thai_wkd_p4_';

function getCustomLessonText(idx) { return localStorage.getItem(STORAGE_PREFIX + 'custom_' + idx) || ''; }
function saveCustomLessonText(idx, txt) { localStorage.setItem(STORAGE_PREFIX + 'custom_' + idx, txt.trim()); }
function resetCustomLessonText(idx) { localStorage.removeItem(STORAGE_PREFIX + 'custom_' + idx); }

function getLessonParagraphs(idx) {
    const custom = getCustomLessonText(idx);
    if (custom) {
        const lines = custom.split(/\n+/).map(l => l.trim()).filter(Boolean);
        return {
            isCustom: true,
            paragraphs: [{ type: 'prose', sentences: lines.map(th => ({ th, zh: '' })) }]
        };
    }
    return { isCustom: false, paragraphs: lessonData[idx].paragraphs };
}

function getFocusWords(idx) {
    try {
        const arr = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'focus_' + idx) || '[]');
        return Array.isArray(arr) ? arr.filter(Boolean) : [];
    } catch (e) { return []; }
}
function saveFocusWords(idx, arr) {
    localStorage.setItem(STORAGE_PREFIX + 'focus_' + idx, JSON.stringify(Array.from(new Set(arr.filter(Boolean)))));
}
function getTodayFocusWords(idx) {
    try {
        const all = getFocusWords(idx);
        const arr = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'today_' + idx) || '[]');
        return Array.isArray(arr) ? arr.filter(w => w && all.includes(w)) : [];
    } catch (e) { return []; }
}
function saveTodayFocusWords(idx, arr) {
    localStorage.setItem(STORAGE_PREFIX + 'today_' + idx, JSON.stringify(Array.from(new Set(arr.filter(Boolean)))));
}
function addFocusWord(idx, word, isToday = true) {
    const clean = (word || '').trim();
    if (!clean) return;
    const all = getFocusWords(idx);
    if (!all.includes(clean)) { all.push(clean); saveFocusWords(idx, all); }
    if (isToday) {
        const today = getTodayFocusWords(idx);
        if (!today.includes(clean)) { today.push(clean); saveTodayFocusWords(idx, today); }
    }
}
function removeFocusWord(idx, word) {
    saveFocusWords(idx, getFocusWords(idx).filter(w => w !== word));
    saveTodayFocusWords(idx, getTodayFocusWords(idx).filter(w => w !== word));
}
function toggleFocusWord(idx, word) {
    const all = getFocusWords(idx);
    const today = getTodayFocusWords(idx);
    if (!all.includes(word)) addFocusWord(idx, word, true);
    else if (!today.includes(word)) { today.push(word); saveTodayFocusWords(idx, today); }
    else removeFocusWord(idx, word);
}
function toggleTodayFocusWord(idx, word) {
    const today = getTodayFocusWords(idx);
    if (today.includes(word)) saveTodayFocusWords(idx, today.filter(w => w !== word));
    else { today.push(word); saveTodayFocusWords(idx, today); }
}

function getHighlightColor() { return localStorage.getItem(STORAGE_PREFIX + 'hl') || 'yellow'; }
function setHighlightColor(c) { localStorage.setItem(STORAGE_PREFIX + 'hl', c); applyHighlightColorTheme(); }
function applyHighlightColorTheme() {
    const appEl = document.getElementById('app') || document.body;
    appEl.classList.remove('theme-yellow', 'theme-pink', 'theme-green', 'theme-blue');
    appEl.classList.add('theme-' + getHighlightColor());
}

// ================= QR Sync =================
function encodeSyncData(data) {
    const utf8 = new TextEncoder().encode(JSON.stringify(data));
    let bin = '';
    for (let i = 0; i < utf8.length; i++) bin += String.fromCharCode(utf8[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decodeSyncData(b64) {
    let base64 = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
}
function checkUrlSync() {
    try {
        const syncParam = new URLSearchParams(window.location.search).get('sync');
        if (!syncParam) return false;
        const data = decodeSyncData(syncParam);
        if (data && data.t === 'th4' && typeof data.l === 'number' && lessonData[data.l]) {
            if (Array.isArray(data.w)) saveFocusWords(data.l, data.w);
            if (Array.isArray(data.tw)) saveTodayFocusWords(data.l, data.tw);
            window.history.replaceState({}, document.title, window.location.origin + window.location.pathname);
            alert(`🎉 同步成功！已导入 ${lessonData[data.l].title} 的重点泰语词。`);
            renderLessonView(data.l);
            return true;
        }
    } catch (e) {}
    return false;
}

// ================= Playback Control =================
function stopPlayback() {
    playToken++;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    playbackState.isPlaying = false;
    playbackState.isEchoWaiting = false;
    if (playbackState.timerId) { clearTimeout(playbackState.timerId); playbackState.timerId = null; }
    clearHighlight();
    clearZhHighlight();
    updateEchoBannerUI();
    const zhBtn = document.getElementById('btn-read-all-zh');
    if (zhBtn) zhBtn.classList.remove('active');
    const note = document.getElementById('audio-status-note');
    if (note) note.textContent = '🇹🇭 泰语语音就绪 · 点击任意句子立即领读';
}

function clearHighlight() {
    document.querySelectorAll('.article-sentence.active-sentence').forEach(el => el.classList.remove('active-sentence'));
}
function clearZhHighlight() {
    document.querySelectorAll('.sentence-zh-inline.speaking-zh').forEach(el => el.classList.remove('speaking-zh'));
}
function highlightSentence(idx) {
    clearHighlight();
    const target = document.querySelector(`.article-sentence[data-sentence-index="${idx}"]`);
    if (target) {
        target.classList.add('active-sentence');
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}
function updateEchoBannerUI() {
    const banner = document.getElementById('echo-banner');
    if (banner) banner.style.display = (playbackState.isPlaying && playbackState.isEchoWaiting) ? 'flex' : 'none';
}

function playFromSentence(idx) {
    if (playbackState.timerId) { clearTimeout(playbackState.timerId); playbackState.timerId = null; }
    playbackState.isPlaying = true;
    playbackState.sentenceIndex = idx;
    playCurrentSentence();
}

function startLeadReading(mode = 'echo') {
    stopPlayback();
    playbackState.isPlaying = true;
    playbackState.mode = mode;
    playbackState.sentenceIndex = 0;
    playCurrentSentence();
}

function playCurrentSentence() {
    if (!playbackState.isPlaying) return;
    if (playbackState.sentenceIndex >= playbackState.sentences.length) {
        stopPlayback();
        speakChinese('太棒啦！整篇泰语课文跟读完成！', 0.92);
        alert('🎉 太棒啦！本课泰语课文领读跟读完成！');
        return;
    }

    const idx = playbackState.sentenceIndex;
    const sent = playbackState.sentences[idx];
    highlightSentence(idx);
    playbackState.isEchoWaiting = false;
    updateEchoBannerUI();

    const note = document.getElementById('audio-status-note');
    if (note) note.textContent = `🇹🇭 正在领读第 ${idx + 1} / ${playbackState.sentences.length} 句`;

    speakThai(sent.th, playbackState.speed, () => {
        if (!playbackState.isPlaying) return;
        if (playbackState.mode === 'echo') {
            playbackState.isEchoWaiting = true;
            updateEchoBannerUI();
            if (playbackState.pauseMode.startsWith('auto-')) {
                const secs = parseInt(playbackState.pauseMode.replace('auto-', ''), 10) || 5;
                playbackState.timerId = setTimeout(onEchoNextSentence, secs * 1000);
            }
        } else {
            playbackState.timerId = setTimeout(() => {
                playbackState.sentenceIndex++;
                playCurrentSentence();
            }, 600);
        }
    });
}

function onEchoNextSentence() {
    if (playbackState.timerId) { clearTimeout(playbackState.timerId); playbackState.timerId = null; }
    playbackState.isEchoWaiting = false;
    updateEchoBannerUI();
    playbackState.sentenceIndex++;
    playCurrentSentence();
}

function replayCurrentSentence() {
    if (playbackState.timerId) { clearTimeout(playbackState.timerId); playbackState.timerId = null; }
    playbackState.isPlaying = true;
    playbackState.isEchoWaiting = false;
    updateEchoBannerUI();
    playCurrentSentence();
}

function speakSentenceChinese(idx) {
    const sent = playbackState.sentences[idx];
    if (!sent || !sent.zh) return;
    const zhBlock = document.querySelector(`.sentence-zh-inline[data-zh-index="${idx}"]`);
    const transBtn = document.querySelector(`.sent-trans-toggle[data-idx="${idx}"]`);
    if (zhBlock) zhBlock.classList.remove('hidden');
    if (transBtn) transBtn.classList.add('open');

    clearZhHighlight();
    if (zhBlock) {
        zhBlock.classList.add('speaking-zh');
        zhBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    speakChinese(sent.zh, 0.88, () => {
        if (zhBlock) zhBlock.classList.remove('speaking-zh');
    });
}

function startChineseStoryReading() {
    stopPlayback();
    showAllChinese = true;
    const toggleBtn = document.getElementById('btn-toggle-zh');
    if (toggleBtn) {
        toggleBtn.classList.add('active');
        toggleBtn.innerHTML = '<span>🇨🇳 隐藏整篇译文</span>';
    }
    document.querySelectorAll('.sentence-zh-inline').forEach(el => el.classList.remove('hidden'));
    document.querySelectorAll('.sent-trans-toggle').forEach(el => el.classList.add('open'));

    const zhBtn = document.getElementById('btn-read-all-zh');
    if (zhBtn) zhBtn.classList.add('active');

    const myToken = ++playToken;
    const sentences = playbackState.sentences;
    let idx = 0;

    const note = document.getElementById('audio-status-note');
    if (note) note.textContent = '🎧 正在朗读整篇中文意思';

    const nextZh = () => {
        if (myToken !== playToken) return;
        while (idx < sentences.length && !sentences[idx].zh) idx++;
        if (idx >= sentences.length) {
            clearHighlight();
            clearZhHighlight();
            if (zhBtn) zhBtn.classList.remove('active');
            if (note) note.textContent = '🇹🇭 泰语语音就绪 · 点击任意句子立即领读';
            return;
        }
        const curIdx = idx++;
        highlightSentence(curIdx);
        clearZhHighlight();
        const zhBlock = document.querySelector(`.sentence-zh-inline[data-zh-index="${curIdx}"]`);
        if (zhBlock) {
            zhBlock.classList.add('speaking-zh');
            zhBlock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        speakChinese(sentences[curIdx].zh, 0.9, () => {
            if (myToken !== playToken) return;
            playbackState.timerId = setTimeout(nextZh, 400);
        }, myToken);
    };
    nextZh();
}

// ================= Home View: All 7 Chapters =================
function renderLessonList() {
    const pillsHtml = lessonData.map((l, i) =>
        `<button class="unit-nav-pill" onclick="renderLessonView(${i})">บทที่ ${l.chapter} · ${l.titleZh.split('·')[1]?.trim() || l.titleZh}</button>`
    ).join('');

    mainContent.innerHTML = `
        <div class="catalogue-top">
            <div>
                <h2 class="catalogue-title">📚 วรรณคดีลำนำ ชั้นประถมศึกษาปีที่ ๔ (全册 7 课)</h2>
                <div class="catalogue-sub">✨ 泰国教育部小学四年级文学课本 · 泰语逐句领读 + 中文母语伴听</div>
            </div>
            <div class="book-meta-badges">
                <span class="meta-pill">ISBN 978-616-461-524-3</span>
                <span class="meta-pill">7 บทเรียน · 56 คำศัพท์</span>
            </div>
        </div>
        <div class="unit-nav-bar">
            <span class="unit-nav-label">📑 课文直达：</span>
            ${pillsHtml}
        </div>
        <div class="lesson-grid" id="lesson-grid"></div>
    `;

    const grid = document.getElementById('lesson-grid');
    lessonData.forEach((lesson, idx) => {
        const card = document.createElement('div');
        card.className = 'lesson-card';
        const preview = lesson.paragraphs[0]?.sentences.slice(0, 2).map(s => s.th).join(' ') || '';
        const kwChips = lesson.keywords.map(k => `<span class="word-chip">${k.word}</span>`).join('');
        card.innerHTML = `
            <div>
                <div class="lesson-card-top">
                    <div>
                        <div class="lesson-card-title-row">
                            <div class="lesson-title-th">${lesson.title}</div>
                            <button type="button" class="card-title-speak-btn" title="朗读泰语标题">🔊</button>
                        </div>
                        <div class="lesson-title-zh">${lesson.titleZh}</div>
                    </div>
                    <span class="lesson-enter-tag">点读进入 ➜</span>
                </div>
                <div class="lesson-skill-row" style="margin:0.55rem 0;">
                    <span class="skill-pill">📖 ${lesson.genre}</span>
                    <span class="page-pill">${lesson.genreZh}</span>
                </div>
                <div class="lesson-preview-snippet">${preview}</div>
            </div>
            <div>
                <div style="font-size:0.78rem; color:var(--gray); margin-bottom:0.35rem; font-weight:700;">🔑 คำศัพท์น่ารู้ (${lesson.keywords.length})：</div>
                <div class="preview-words">${kwChips}</div>
            </div>
        `;
        card.querySelector('.card-title-speak-btn').onclick = (e) => {
            e.stopPropagation();
            stopPlayback();
            speakThai(lesson.title, playbackState.speed);
        };
        card.onclick = () => renderLessonView(idx);
        grid.appendChild(card);
    });
}

// ================= Focus Words Bank =================
function renderFocusWordsBank(idx) {
    const container = document.getElementById('focus-words-chips-container');
    const todayEl = document.getElementById('today-words-count');
    const prevEl = document.getElementById('prev-words-count');
    if (!container) return;

    const all = getFocusWords(idx);
    const today = getTodayFocusWords(idx);
    const prev = all.filter(w => !today.includes(w));
    if (todayEl) todayEl.textContent = today.length;
    if (prevEl) prevEl.textContent = prev.length;
    container.innerHTML = '';

    if (all.length === 0) {
        container.innerHTML = `
            <span style="font-size:0.86rem; color:#78909C;">暂无重点词，可手动输入泰语词或</span>
            <button id="btn-quick-import-kw" class="action-btn-small" style="padding:0.25rem 0.7rem; font-size:0.83rem; background:#FFF3E0; color:#C05621; border-color:#FBD38D; font-weight:700;">
                ⚡ 一键导入本课 8 个核心词
            </button>
        `;
        document.getElementById('btn-quick-import-kw').onclick = () => {
            lessonData[idx].keywords.forEach(k => addFocusWord(idx, k.word, true));
            renderLessonView(idx);
        };
        return;
    }

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex; flex-wrap:wrap; gap:0.45rem; width:100%;';
    [...today, ...prev].forEach(word => {
        const isToday = today.includes(word);
        const chip = document.createElement('span');
        chip.className = `focus-word-chip ${isToday ? 'is-today-chip' : 'is-prev-chip'}`;
        chip.innerHTML = `
            <span class="chip-today-toggle-btn">${isToday ? '⭐' : '☆'}</span>
            <span>${escapeHtml(word)}</span>
            <span class="chip-del-btn">&times;</span>
        `;
        chip.onclick = (e) => {
            if (e.target.classList.contains('chip-del-btn')) {
                e.stopPropagation(); removeFocusWord(idx, word); renderLessonView(idx);
            } else if (e.target.classList.contains('chip-today-toggle-btn')) {
                e.stopPropagation(); toggleTodayFocusWord(idx, word); renderLessonView(idx);
            } else {
                openWordModal(word, idx);
            }
        };
        wrap.appendChild(chip);
    });
    container.appendChild(wrap);
}

// ================= Lesson Detail View =================
function renderLessonView(lessonIndex) {
    stopPlayback();
    currentLessonIndex = lessonIndex;
    const lesson = lessonData[lessonIndex];
    const { isCustom, paragraphs } = getLessonParagraphs(lessonIndex);
    const flatSentences = paragraphs.flatMap(p => p.sentences);

    playbackState.sentences = flatSentences;
    playbackState.sentenceIndex = 0;

    const prevBtn = lessonIndex > 0 ? `<button class="action-btn-small" id="btn-prev-unit">◀ 上一课</button>` : '';
    const nextBtn = lessonIndex < lessonData.length - 1 ? `<button class="action-btn-small" id="btn-next-unit">下一课 ▶</button>` : '';

    mainContent.innerHTML = `
        <div class="lesson-detail-header">
            <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
                <button class="back-btn" id="back-list">⬅ 返回目录</button>
                ${prevBtn}
                ${nextBtn}
            </div>
            <div class="header-extra-actions">
                <button class="action-btn-small" id="btn-open-edit-text">✏️ 补充/校对原文</button>
                <button class="action-btn" id="start-lesson-quiz" style="background:var(--secondary); color:#FFF; padding:0.48rem 1.05rem; font-size:0.92rem;">📝 本课测验</button>
            </div>
        </div>

        <!-- Lead-Reading Controls -->
        <div class="player-toolbar">
            <div class="player-controls-row">
                <button class="control-btn control-btn-lead" id="btn-start-lead">🗣️ 开始领读 (跟读模式)</button>
                <button class="control-btn control-btn-play" id="btn-start-continuous">▶️ 连贯朗读整篇</button>
                <button class="control-btn control-btn-stop" id="btn-stop-reading">⏹️ 停止</button>
                <button class="control-btn control-btn-pause" id="btn-replay-sentence">🔁 重读此句</button>
                <button class="control-btn control-btn-zh ${showAllChinese ? 'active' : ''}" id="btn-toggle-zh">
                    <span>🇨🇳 ${showAllChinese ? '隐藏整篇译文' : '显示整篇译文'}</span>
                </button>
                <button class="control-btn control-btn-zh-read" id="btn-read-all-zh" title="用中文把整篇故事读给孩子听">
                    <span>🎧 听整篇中文</span>
                </button>
            </div>

            <div class="player-settings-row">
                <div class="setting-item">
                    <span>跟读停顿：</span>
                    <select class="setting-select" id="select-pause-mode">
                        <option value="manual" ${playbackState.pauseMode === 'manual' ? 'selected' : ''}>🔘 等待孩子点下一句 (推荐)</option>
                        <option value="auto-3" ${playbackState.pauseMode === 'auto-3' ? 'selected' : ''}>⏱️ 自动停顿 3 秒</option>
                        <option value="auto-5" ${playbackState.pauseMode === 'auto-5' ? 'selected' : ''}>⏱️ 自动停顿 5 秒</option>
                        <option value="auto-8" ${playbackState.pauseMode === 'auto-8' ? 'selected' : ''}>⏱️ 自动停顿 8 秒</option>
                    </select>
                </div>
                <div class="setting-item">
                    <span>泰语语速：</span>
                    <select class="setting-select" id="select-speed">
                        <option value="0.7" ${playbackState.speed === 0.7 ? 'selected' : ''}>🐢 慢速 0.7x (跟读推荐)</option>
                        <option value="0.8" ${playbackState.speed === 0.8 ? 'selected' : ''}>标准 0.8x</option>
                        <option value="1.0" ${playbackState.speed === 1.0 ? 'selected' : ''}>原速 1.0x</option>
                    </select>
                </div>
                <span class="audio-status-note" id="audio-status-note">
                    ${isCustom ? '✏️ 当前为自定义泰语文本' : '🇹🇭 泰语语音就绪 · 点击任意句子立即领读'}
                </span>
            </div>
        </div>

        <!-- Echo Prompt Banner -->
        <div class="echo-banner" id="echo-banner" style="display: none;">
            <div class="echo-info">
                <span class="echo-icon">🎙️</span>
                <div>
                    <div class="echo-title">轮到小朋友跟读泰语啦！</div>
                    <div class="echo-subtitle">不懂意思可以点「🔊 听这句中文」，读完点绿色按钮继续（或按空格键）</div>
                </div>
            </div>
            <div class="echo-actions">
                <button class="btn-echo-zh" id="btn-banner-zh">🔊 听这句中文</button>
                <button class="btn-echo-replay" id="btn-banner-replay">🔁 没听清，重听一遍</button>
                <button class="btn-echo-next" id="btn-banner-next">我读完啦，下一句 ➡</button>
            </div>
        </div>

        <!-- Cloze & Sync Bar -->
        <div class="focus-control-bar">
            <div class="focus-control-group">
                <span style="font-size:0.86rem; font-weight:700; color:#37474F;">自测模式：</span>
                <div class="cloze-switcher" id="main-cloze-switcher">
                    <button class="cloze-btn ${currentClozeMode === 'normal' ? 'active' : ''}" data-mode="normal">📖 完整课文</button>
                    <button class="cloze-btn ${currentClozeMode === 'hide-focus' ? 'active' : ''}" data-mode="hide-focus">🙈 隐生词填空</button>
                </div>
            </div>
            <div class="focus-control-group">
                <button class="action-btn-small" id="btn-open-sync" style="background:#FFF3E0; color:#C05621; border-color:#FBD38D; font-weight:700;">
                    📲 同步给孩子
                </button>
            </div>
        </div>

        <!-- Focus Words Bank -->
        <div class="focus-words-bank-card">
            <div class="focus-words-header">
                <div class="focus-words-title">
                    <span>⭐ 本课重点泰语词</span>
                    <span class="focus-words-stats-pill">⭐ 今日 <b id="today-words-count">0</b> | 📜 往日 <b id="prev-words-count">0</b></span>
                </div>
                <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
                    <div class="color-picker-group">
                        <span style="font-size:0.78rem; color:var(--gray); font-weight:700;">荧光色：</span>
                        <button class="color-dot-btn color-dot-yellow ${getHighlightColor() === 'yellow' ? 'active' : ''}" data-color="yellow"></button>
                        <button class="color-dot-btn color-dot-pink ${getHighlightColor() === 'pink' ? 'active' : ''}" data-color="pink"></button>
                        <button class="color-dot-btn color-dot-green ${getHighlightColor() === 'green' ? 'active' : ''}" data-color="green"></button>
                        <button class="color-dot-btn color-dot-blue ${getHighlightColor() === 'blue' ? 'active' : ''}" data-color="blue"></button>
                    </div>
                    <div class="focus-add-inline">
                        <input type="text" id="input-add-focus-word" class="focus-add-input" placeholder="输入泰语词" maxlength="30">
                        <button id="btn-add-focus-input" class="btn-add-focus-word">➕添加</button>
                    </div>
                </div>
            </div>
            <div id="focus-words-chips-container" style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;"></div>
        </div>

        <!-- Reading Passage -->
        <div class="article-container">
            <div class="article-title-block">
                <div class="article-title-row">
                    <h2 id="article-title-th" class="article-title-clickable" title="点击朗读泰语标题">${lesson.title}</h2>
                    <button type="button" class="btn-title-speak-th" id="btn-speak-title-th" title="朗读泰语标题">🔊 读标题</button>
                </div>
                <div class="article-title-zh-row">
                    <span class="article-title-zh">${lesson.titleZh}</span>
                    <button type="button" class="btn-title-speak-zh" id="btn-speak-title-zh" title="朗读中文标题">🔊 听中文</button>
                </div>
                <div class="article-meta-line">
                    <span class="skill-pill">📖 ${lesson.genre}</span>
                    <span class="page-pill">${lesson.genreZh}</span>
                </div>
            </div>
            <div class="article-th-body" id="article-body"></div>
        </div>

        <!-- Official Key Words Cards -->
        <div class="lesson-words-section">
            <div class="section-header-title">
                <span>🔑 คำศัพท์น่ารู้ 本课核心词汇（点击听泰语读音 + 中文意思）</span>
                <span style="font-size:0.9rem; color:var(--gray);">共 ${lesson.keywords.length} 个词</span>
            </div>
            <div class="kw-grid" id="kw-grid"></div>
        </div>
    `;

    applyHighlightColorTheme();
    renderFocusWordsBank(lessonIndex);
    renderArticleBody(document.getElementById('article-body'), paragraphs, {
        lessonIndex,
        clozeMode: currentClozeMode,
        focusWords: getFocusWords(lessonIndex),
        todayWords: getTodayFocusWords(lessonIndex),
        keywords: lesson.keywords.map(k => k.word)
    });

    // Render Key Words Grid
    const kwGrid = document.getElementById('kw-grid');
    const todayFocus = getTodayFocusWords(lessonIndex);
    lesson.keywords.forEach(kw => {
        const card = document.createElement('div');
        card.className = `kw-card ${todayFocus.includes(kw.word) ? 'is-today-focus-card' : ''}`;
        card.innerHTML = `
            <div class="kw-card-top">
                <span class="kw-card-word">${kw.word}</span>
                <span class="kw-card-speaker">🔊</span>
            </div>
            <div class="kw-card-reading">คำอ่าน: ${kw.reading}</div>
            <div class="kw-card-zh">${kw.zh}</div>
        `;
        card.onclick = () => openWordModal(kw.word, lessonIndex);
        kwGrid.appendChild(card);
    });

    // Listeners
    document.getElementById('back-list').onclick = () => { stopPlayback(); renderLessonList(); };
    if (document.getElementById('btn-prev-unit')) document.getElementById('btn-prev-unit').onclick = () => renderLessonView(lessonIndex - 1);
    if (document.getElementById('btn-next-unit')) document.getElementById('btn-next-unit').onclick = () => renderLessonView(lessonIndex + 1);
    document.getElementById('start-lesson-quiz').onclick = () => { stopPlayback(); setActiveNav('quiz'); startQuiz(lesson.keywords, lessonIndex); };
    document.getElementById('btn-open-edit-text').onclick = () => {
        currentEditingLessonIndex = lessonIndex;
        editTextInput.value = getCustomLessonText(lessonIndex) || flatSentences.map(s => s.th).join('\n');
        editTextModal.classList.remove('hidden');
    };

    document.getElementById('btn-start-lead').onclick = () => startLeadReading('echo');
    document.getElementById('btn-start-continuous').onclick = () => startLeadReading('continuous');
    document.getElementById('btn-stop-reading').onclick = stopPlayback;
    document.getElementById('btn-replay-sentence').onclick = replayCurrentSentence;
    document.getElementById('btn-banner-next').onclick = onEchoNextSentence;
    document.getElementById('btn-banner-replay').onclick = replayCurrentSentence;
    document.getElementById('btn-banner-zh').onclick = () => speakSentenceChinese(playbackState.sentenceIndex);
    document.getElementById('btn-read-all-zh').onclick = startChineseStoryReading;

    const speakLessonTitle = (isChinese) => {
        stopPlayback();
        const myToken = playToken;
        const note = document.getElementById('audio-status-note');
        if (note) note.textContent = isChinese ? '🇨🇳 正在朗读中文标题' : '🇹🇭 正在朗读标题';
        const onDone = () => {
            if (myToken !== playToken) return;
            const n = document.getElementById('audio-status-note');
            if (n) n.textContent = isCustom ? '✏️ 当前为自定义泰语文本' : '🇹🇭 泰语语音就绪 · 点击任意句子立即领读';
        };
        if (isChinese) speakChinese(lesson.titleZh, 0.9, onDone, myToken);
        else speakThai(lesson.title, playbackState.speed, onDone, myToken);
    };
    document.getElementById('article-title-th').onclick = () => speakLessonTitle(false);
    document.getElementById('btn-speak-title-th').onclick = () => speakLessonTitle(false);
    document.getElementById('btn-speak-title-zh').onclick = () => speakLessonTitle(true);

    document.getElementById('btn-toggle-zh').onclick = () => {
        showAllChinese = !showAllChinese;
        const btn = document.getElementById('btn-toggle-zh');
        btn.classList.toggle('active', showAllChinese);
        btn.innerHTML = `<span>🇨🇳 ${showAllChinese ? '隐藏整篇译文' : '显示整篇译文'}</span>`;
        document.querySelectorAll('.sentence-zh-inline').forEach(el => el.classList.toggle('hidden', !showAllChinese));
        document.querySelectorAll('.sent-trans-toggle').forEach(el => el.classList.toggle('open', showAllChinese));
    };

    document.getElementById('select-pause-mode').onchange = (e) => { playbackState.pauseMode = e.target.value; };
    document.getElementById('select-speed').onchange = (e) => { playbackState.speed = parseFloat(e.target.value); };

    document.querySelectorAll('#main-cloze-switcher .cloze-btn').forEach(btn => {
        btn.onclick = () => { currentClozeMode = btn.dataset.mode; renderLessonView(lessonIndex); };
    });
    document.querySelectorAll('.color-dot-btn').forEach(btn => {
        btn.onclick = () => { setHighlightColor(btn.dataset.color); renderLessonView(lessonIndex); };
    });

    const addInput = document.getElementById('input-add-focus-word');
    const doAdd = () => {
        const v = addInput.value.trim();
        if (v) { addFocusWord(lessonIndex, v, true); addInput.value = ''; renderLessonView(lessonIndex); }
    };
    document.getElementById('btn-add-focus-input').onclick = doAdd;
    addInput.onkeydown = (e) => { if (e.key === 'Enter') doAdd(); };
    document.getElementById('btn-open-sync').onclick = () => openSyncModal(lessonIndex);
}

// ================= Article Rendering =================
function escapeHtml(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatThaiSentenceHtml(text, opts) {
    const { focusWords = [], todayWords = [], keywords = [], clozeMode = 'normal' } = opts;
    const allTargets = Array.from(new Set([...focusWords, ...keywords])).sort((a, b) => b.length - a.length);
    const clozeTargets = focusWords.length > 0 ? focusWords : keywords;
    if (allTargets.length === 0) return escapeHtml(text);

    // Replace longest matching Thai terms cleanly
    const escapedTargets = allTargets.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escapedTargets.join('|')})`, 'g');
    const parts = text.split(regex);

    return parts.map(part => {
        if (!part) return '';
        if (clozeMode === 'hide-focus' && clozeTargets.includes(part)) {
            return `<span class="masked-word-box" data-word="${escapeHtml(part)}" title="点击选词填空">[ ? ]</span>`;
        }
        if (allTargets.includes(part)) {
            const cls = ['th-kw-span'];
            if (todayWords.includes(part)) cls.push('is-today-focus-word');
            else if (focusWords.includes(part)) cls.push('is-prev-focus-word');
            return `<span class="${cls.join(' ')}" data-word="${escapeHtml(part)}">${escapeHtml(part)}</span>`;
        }
        return escapeHtml(part);
    }).join('');
}

function renderArticleBody(container, paragraphs, opts = {}) {
    if (!container) return;
    container.innerHTML = '';
    const lessonIndex = opts.lessonIndex !== undefined ? opts.lessonIndex : currentLessonIndex;
    let sentGlobalIdx = 0;

    paragraphs.forEach(para => {
        const pElem = document.createElement('div');
        pElem.className = 'article-paragraph' + (para.type === 'poem' ? ' poem-block' : '');
        if (para.label) {
            const lbl = document.createElement('div');
            lbl.className = 'poem-label';
            lbl.textContent = para.label;
            pElem.appendChild(lbl);
        }

        para.sentences.forEach(sentObj => {
            const idx = sentGlobalIdx++;
            const sentDiv = document.createElement('div');
            sentDiv.className = 'article-sentence';
            sentDiv.dataset.sentenceIndex = idx;

            const zhToggleHtml = sentObj.zh
                ? `<span class="sent-trans-toggle ${showAllChinese ? 'open' : ''}" data-idx="${idx}" title="显示/隐藏中文翻译">译</span>`
                : '';

            sentDiv.innerHTML =
                `<span class="sentence-play-tag" title="点击从此句开始领读泰语">▶</span>` +
                formatThaiSentenceHtml(sentObj.th, opts) +
                zhToggleHtml;

            let zhBlock = null;
            if (sentObj.zh) {
                zhBlock = document.createElement('div');
                zhBlock.className = `sentence-zh-inline ${showAllChinese ? '' : 'hidden'}`;
                zhBlock.dataset.zhIndex = idx;
                zhBlock.title = '点击朗读这句中文意思';
                zhBlock.innerHTML = `
                    <button type="button" class="btn-speak-zh-inline" title="听这句中文意思">🔊 听中文</button>
                    <span class="sentence-zh-text">${escapeHtml(sentObj.zh)}</span>
                `;
                zhBlock.onclick = (e) => {
                    e.stopPropagation();
                    speakSentenceChinese(idx);
                };
            }

            sentDiv.querySelector('.sentence-play-tag').onclick = (e) => {
                e.stopPropagation();
                playFromSentence(idx);
            };

            const transBtn = sentDiv.querySelector('.sent-trans-toggle');
            if (transBtn && zhBlock) {
                transBtn.onclick = (e) => {
                    e.stopPropagation();
                    const willShow = zhBlock.classList.contains('hidden');
                    zhBlock.classList.toggle('hidden', !willShow);
                    transBtn.classList.toggle('open', willShow);
                };
            }

            sentDiv.querySelectorAll('.masked-word-box').forEach(box => {
                box.onclick = (e) => {
                    e.stopPropagation();
                    const w = box.dataset.word;
                    openClozeQuizModal(w, lessonIndex, () => {
                        box.textContent = w;
                        box.classList.add('revealed');
                    });
                };
            });

            sentDiv.onclick = () => playFromSentence(idx);

            pElem.appendChild(sentDiv);
            if (zhBlock) pElem.appendChild(zhBlock);
        });

        container.appendChild(pElem);
    });
}

// ================= Word Modal =================
function openWordModal(word, lessonIndex = currentLessonIndex) {
    const lesson = lessonData[lessonIndex];
    const kw = (lesson?.keywords || []).find(k => k.word === word)
        || lessonData.flatMap(u => u.keywords).find(k => k.word === word)
        || { word, reading: word, zh: '泰语词汇', thDef: '', example: '' };

    wordModal.classList.remove('hidden');
    document.getElementById('modal-word-text').textContent = kw.word;
    document.getElementById('modal-word-reading').textContent = kw.reading || kw.word;
    document.getElementById('modal-word-zh').textContent = kw.zh || '';
    document.getElementById('modal-word-th-def').textContent = kw.thDef ? `ความหมาย: ${kw.thDef}` : '';
    document.getElementById('modal-word-kw-badge').classList.toggle('hidden', !kw.thDef);

    const exBox = document.getElementById('modal-word-example-box');
    const exEl = document.getElementById('modal-word-example');
    if (kw.example) {
        exBox.classList.remove('hidden');
        exEl.textContent = kw.example;
        exBox.onclick = () => speakThai(kw.example, 0.8);
    } else {
        exBox.classList.add('hidden');
    }

    document.getElementById('btn-word-audio').onclick = () => speakThai(kw.word, 0.85);
    document.getElementById('btn-word-slow').onclick = () => speakThai(kw.word, 0.65);

    const speakZh = () => { if (kw.zh) speakChinese(kw.zh.replace(/；/g, '，'), 0.88); };
    document.getElementById('btn-word-zh-audio').onclick = (e) => { e.stopPropagation(); speakZh(); };
    document.getElementById('modal-word-meaning-box').onclick = speakZh;

    const btnFocus = document.getElementById('btn-word-focus');
    const refreshBtn = () => {
        btnFocus.textContent = getTodayFocusWords(lessonIndex).includes(kw.word) ? '✅ 已在今日重点' : '⭐ 加入今日重点';
    };
    refreshBtn();
    btnFocus.onclick = () => {
        toggleFocusWord(lessonIndex, kw.word);
        refreshBtn();
        if (document.getElementById('article-body')) renderFocusWordsBank(lessonIndex);
    };

    speakThai(kw.word, 0.85);
}
closeWordModalBtn.onclick = () => wordModal.classList.add('hidden');

// ================= Edit Text Modal =================
closeEditModalBtn.onclick = () => editTextModal.classList.add('hidden');
btnCancelEdit.onclick = () => editTextModal.classList.add('hidden');
btnResetText.onclick = () => {
    if (confirm('确定恢复本课默认泰语课文与中文翻译吗？')) {
        resetCustomLessonText(currentEditingLessonIndex);
        editTextModal.classList.add('hidden');
        renderLessonView(currentEditingLessonIndex);
    }
};
btnSaveText.onclick = () => {
    const val = editTextInput.value.trim();
    if (val) {
        saveCustomLessonText(currentEditingLessonIndex, val);
        editTextModal.classList.add('hidden');
        renderLessonView(currentEditingLessonIndex);
    }
};

// ================= Cloze Quiz Modal =================
function openClozeQuizModal(targetWord, lessonIndex, onRevealed) {
    clozeQuizModal.classList.remove('hidden');
    const allKw = lessonData.flatMap(u => u.keywords);
    const info = allKw.find(k => k.word === targetWord) || { word: targetWord, zh: '请选择正确的泰语词' };
    clozeQuizHint.textContent = info.zh;
    btnClozeListen.onclick = () => speakThai(targetWord, 0.8);
    speakThai(targetWord, 0.8);

    const pool = new Set();
    lessonData[lessonIndex].keywords.forEach(k => { if (k.word !== targetWord) pool.add(k.word); });
    while (pool.size < 6) {
        const rand = allKw[Math.floor(Math.random() * allKw.length)].word;
        if (rand !== targetWord) pool.add(rand);
    }
    const opts = [targetWord, ...Array.from(pool).sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5);

    clozeQuizOptions.innerHTML = opts.map(o => `<button class="cloze-quiz-opt" data-val="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('');
    const btns = clozeQuizOptions.querySelectorAll('.cloze-quiz-opt');
    btns.forEach(btn => {
        btn.onclick = () => {
            btns.forEach(b => b.disabled = true);
            if (btn.dataset.val === targetWord) {
                btn.classList.add('correct');
                speakChinese('答对啦，真棒！', 0.92);
                if (onRevealed) onRevealed();
                setTimeout(() => clozeQuizModal.classList.add('hidden'), 1000);
            } else {
                btn.classList.add('wrong');
                btns.forEach(b => { if (b.dataset.val === targetWord) b.classList.add('correct'); });
                speakThai(targetWord, 0.8);
                if (onRevealed) onRevealed();
                setTimeout(() => clozeQuizModal.classList.add('hidden'), 1400);
            }
        };
    });
    btnClozeReveal.onclick = () => {
        btns.forEach(b => { b.disabled = true; if (b.dataset.val === targetWord) b.classList.add('correct'); });
        speakThai(targetWord, 0.8);
        if (onRevealed) onRevealed();
        setTimeout(() => clozeQuizModal.classList.add('hidden'), 1000);
    };
}
closeClozeQuizBtn.onclick = () => clozeQuizModal.classList.add('hidden');

// ================= QR Sync Modal =================
function openSyncModal(idx) {
    syncModal.classList.remove('hidden');
    const words = getFocusWords(idx);
    const today = getTodayFocusWords(idx);
    syncSummaryBadge.textContent = `${lessonData[idx].title} · ⭐今日 ${today.length} 词`;
    const baseUrl = window.location.origin === 'null' ? window.location.href.split('?')[0] : (window.location.origin + window.location.pathname);
    const syncUrl = `${baseUrl}?sync=${encodeSyncData({ t: 'th4', l: idx, w: words, tw: today })}`;

    syncQrcodeContainer.innerHTML = '';
    if (window.QRCode) {
        try {
            new QRCode(syncQrcodeContainer, { text: syncUrl, width: 196, height: 196, colorDark: '#C05621', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
        } catch (e) {}
    }
    btnCopySyncLink.onclick = () => {
        if (navigator.clipboard) navigator.clipboard.writeText(syncUrl).then(() => { btnCopySyncLink.textContent = '✅ 已复制！'; setTimeout(() => btnCopySyncLink.textContent = '📋 复制同步链接', 1500); });
    };
}
closeSyncModalBtn.onclick = () => syncModal.classList.add('hidden');
btnCloseSync.onclick = () => syncModal.classList.add('hidden');

window.addEventListener('click', (e) => {
    if (e.target === wordModal) wordModal.classList.add('hidden');
    if (e.target === editTextModal) editTextModal.classList.add('hidden');
    if (e.target === syncModal) syncModal.classList.add('hidden');
    if (e.target === clozeQuizModal) clozeQuizModal.classList.add('hidden');
});

// ================= Free Practice Tab =================
function renderCustomPracticeView() {
    mainContent.innerHTML = `
        <div class="custom-practice-container">
            <h2 style="font-family:'ZCOOL KuaiLe', sans-serif; color:var(--primary); font-size:1.55rem; margin-bottom:0.45rem;">✍️ 随练与泰语自由朗读</h2>
            <p style="color:var(--gray); font-size:0.94rem; margin-bottom:1.1rem;">
                粘贴课本或作业里的任意泰语句子（每行一句），即可立刻生成点句领读与跟读停顿模式！
            </p>
            <textarea id="custom-text-input" class="custom-textarea" placeholder="วางข้อความภาษาไทยที่นี่ (บรรทัดละ 1 ประโยค)..."></textarea>
            <div class="custom-actions-row">
                <button class="control-btn control-btn-lead" id="btn-analyze-custom">🚀 生成点读课文</button>
                <button class="action-btn-small" id="btn-clear-custom">🧹 清空</button>
            </div>
            <div class="quick-sample-tags">
                <span>快捷示例：</span>
                <span class="sample-tag" data-val="สุดสาครออกผจญภัยเพื่อตามหาพระบิดา\nม้านิลมังกรเป็นพาหนะคู่ใจของสุดสาคร">สุดสาคร 选句</span>
                <span class="sample-tag" data-val="เมืองสุโขทัยนี้ดี ในน้ำมีปลา ในนามีข้าว\nพ่อขุนรามคำแหงทรงประดิษฐ์อักษรไทย">สุโขทัย 选句</span>
            </div>
            <div id="custom-result-area" style="display:none; margin-top:1.6rem;">
                <div class="player-toolbar">
                    <div class="player-controls-row">
                        <button class="control-btn control-btn-lead" id="custom-btn-lead">🗣️ 开始领读 (跟读模式)</button>
                        <button class="control-btn control-btn-play" id="custom-btn-play">▶️ 连贯朗读</button>
                        <button class="control-btn control-btn-stop" id="custom-btn-stop">⏹️ 停止</button>
                    </div>
                </div>
                <div class="echo-banner" id="echo-banner" style="display:none;">
                    <div class="echo-info"><span class="echo-icon">🎙️</span><div><div class="echo-title">轮到小朋友跟读泰语啦！</div><div class="echo-subtitle">读完点绿色按钮继续</div></div></div>
                    <div class="echo-actions">
                        <button class="btn-echo-replay" id="btn-banner-replay">🔁 重听</button>
                        <button class="btn-echo-next" id="btn-banner-next">我读完啦，下一句 ➡</button>
                    </div>
                </div>
                <div class="article-container"><div class="article-th-body" id="custom-article-body"></div></div>
            </div>
        </div>
    `;
    const inputArea = document.getElementById('custom-text-input');
    document.querySelectorAll('.sample-tag').forEach(tag => {
        tag.onclick = () => { inputArea.value = tag.dataset.val; triggerCustom(); };
    });
    document.getElementById('btn-clear-custom').onclick = () => { inputArea.value = ''; stopPlayback(); document.getElementById('custom-result-area').style.display = 'none'; };
    document.getElementById('btn-analyze-custom').onclick = triggerCustom;

    function triggerCustom() {
        const lines = inputArea.value.split(/\n+/).map(l => l.trim()).filter(Boolean);
        if (!lines.length) return;
        stopPlayback();
        const paragraphs = [{ type: 'prose', sentences: lines.map(th => ({ th, zh: '' })) }];
        playbackState.sentences = paragraphs[0].sentences;
        playbackState.sentenceIndex = 0;
        const area = document.getElementById('custom-result-area');
        area.style.display = 'block';
        renderArticleBody(document.getElementById('custom-article-body'), paragraphs, { lessonIndex: 0, clozeMode: 'normal', focusWords: [], todayWords: [], keywords: [] });
        document.getElementById('custom-btn-lead').onclick = () => startLeadReading('echo');
        document.getElementById('custom-btn-play').onclick = () => startLeadReading('continuous');
        document.getElementById('custom-btn-stop').onclick = stopPlayback;
        document.getElementById('btn-banner-next').onclick = onEchoNextSentence;
        document.getElementById('btn-banner-replay').onclick = replayCurrentSentence;
    }
}

// ================= Quiz Mode =================
function startQuiz(scopeKeywords = null, returnLessonIndex = null) {
    stopPlayback();
    const allKw = lessonData.flatMap(u => u.keywords);
    const pool = (scopeKeywords && scopeKeywords.length >= 4) ? scopeKeywords : allKw;
    const target = pool[Math.floor(Math.random() * pool.length)];

    const distractors = [];
    const seen = new Set([target.word]);
    const source = pool.length >= 8 ? pool : allKw;
    let attempts = 0;
    while (distractors.length < 3 && attempts < 80) {
        const cand = source[Math.floor(Math.random() * source.length)];
        if (!seen.has(cand.word)) { seen.add(cand.word); distractors.push(cand); }
        attempts++;
    }
    const options = [target, ...distractors].sort(() => Math.random() - 0.5);
    const scopeLabel = returnLessonIndex !== null ? lessonData[returnLessonIndex].title : '全册 56 个核心泰语词';

    mainContent.innerHTML = `
        <div class="quiz-container">
            <div class="quiz-top-bar">
                <button class="back-btn" id="exit-quiz">⬅ ${returnLessonIndex !== null ? '返回本课' : '返回目录'}</button>
                <div class="cloze-switcher">
                    <button class="cloze-btn ${quizMode === 'listen' ? 'active' : ''}" id="qmode-listen">🎧 听音选词</button>
                    <button class="cloze-btn ${quizMode === 'meaning' ? 'active' : ''}" id="qmode-meaning">🔤 看词选义</button>
                </div>
                <span class="quiz-streak-pill">🔥 连对 ${quizStreak} 题</span>
            </div>
            <div style="font-size:0.88rem; color:var(--gray); font-weight:600;">测验范围：${scopeLabel}</div>
            <div class="quiz-question-box">
                ${quizMode === 'listen' ? `
                    <button class="quiz-listen-btn" id="btn-quiz-play">🔊 点击听泰语发音</button>
                    <div class="quiz-question-sub">听一听，选出对应的泰语词和中文意思！</div>
                ` : `
                    <div class="quiz-question-word">${target.word}</div>
                    <div class="quiz-question-sub">คำอ่าน: ${target.reading}</div>
                    <button class="action-btn-small" id="btn-quiz-play" style="margin-top:0.6rem;">🔊 听泰语发音</button>
                `}
            </div>
            <div class="quiz-options">
                ${options.map(opt => `
                    <button class="quiz-option" data-word="${escapeHtml(opt.word)}">
                        ${quizMode === 'listen'
                            ? `<div style="font-size:1.3rem; color:var(--primary);">${escapeHtml(opt.word)}</div><div style="font-size:0.88rem; color:var(--gray); margin-top:2px;">${escapeHtml(opt.zh)}</div>`
                            : `${escapeHtml(opt.zh)}`}
                    </button>
                `).join('')}
            </div>
            <div id="quiz-feedback"></div>
            <button class="btn-next" id="btn-next" style="display:none;">下一题 ➡</button>
        </div>
    `;

    speakThai(target.word, 0.8);
    document.getElementById('btn-quiz-play').onclick = () => speakThai(target.word, 0.8);
    document.getElementById('qmode-listen').onclick = () => { quizMode = 'listen'; startQuiz(scopeKeywords, returnLessonIndex); };
    document.getElementById('qmode-meaning').onclick = () => { quizMode = 'meaning'; startQuiz(scopeKeywords, returnLessonIndex); };
    document.getElementById('exit-quiz').onclick = () => {
        setActiveNav('learn');
        if (returnLessonIndex !== null) renderLessonView(returnLessonIndex);
        else renderLessonList();
    };

    const optBtns = document.querySelectorAll('.quiz-option');
    const feedback = document.getElementById('quiz-feedback');
    const nextBtn = document.getElementById('btn-next');
    optBtns.forEach(btn => {
        btn.onclick = () => {
            optBtns.forEach(b => b.disabled = true);
            if (btn.dataset.word === target.word) {
                btn.classList.add('correct');
                quizStreak++;
                feedback.textContent = `🎉 答对啦！${target.word}（${target.zh}）`;
                feedback.style.color = '#38A169';
                speakChinese('答对啦，真棒！', 0.92);
            } else {
                btn.classList.add('wrong');
                quizStreak = 0;
                optBtns.forEach(b => { if (b.dataset.word === target.word) b.classList.add('correct'); });
                feedback.textContent = `💡 正确答案是：${target.word}（${target.zh}）`;
                feedback.style.color = '#E53E3E';
                speakThai(target.word, 0.8);
            }
            nextBtn.style.display = 'inline-block';
        };
    });
    nextBtn.onclick = () => startQuiz(scopeKeywords, returnLessonIndex);
}

// ================= Initialize =================
applyHighlightColorTheme();
if (!checkUrlSync()) {
    renderLessonList();
}
