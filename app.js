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

const STORAGE_PREFIX = 'thai_wkd_p4_';

// State
let currentLessonIndex = 0;
let currentEditingLessonIndex = -1;
let currentClozeMode = 'normal'; // 'normal' | 'hide-focus'
let currentTapMode = 'sentence'; // 'sentence' | 'word'
let showAllChinese = true; // Default show Chinese with read-aloud for Thai learners!
let voicesList = [];
let playToken = 0;
let activeAudio = null;
let ttsEngine = localStorage.getItem(STORAGE_PREFIX + 'tts_engine') || 'auto'; // 'auto' | 'cloud' | 'local'
const liveZhCache = {};
const COMMON_THAI_GLOSSARY = {
    'สุดสาคร': '素萨空',
    'พระอภัยมณี': '帕阿派玛尼',
    'นางเงือก': '美人鱼',
    'พระฤๅษี': '隐士',
    'เกาะแก้วพิสดาร': '奇异水晶岛',
    'ม้านิลมังกร': '黑龙马',
    'ไม้เท้า': '魔杖',
    'ชีเปลือย': '裸体苦行僧',
    'น้ำผึ้ง': '蜂蜜',
    'สุโขทัย': '素可泰',
    'พระร่วง': '帕銮王',
    'ลำเจียก': '兰嘉',
    'ดวงจันทร์': '月亮',
    'พัทลุง': '博他仑',
    'ห้องสมุด': '图书馆',
    'เป็น': '是',
    'ของ': '的',
    'กับ': '和；与',
    'เกิด': '出生',
    'และ': '和；以及',
    'เติบโต': '成长',
    'บน': '在……上',
    'ผู้': '人；者',
    'เลี้ยงดู': '抚养',
    'สั่งสอน': '教导',
    'วิชา': '知识；法术',
    'ความรู้': '知识',
    'ให้': '给；让',
    'ตั้งแต่': '自从',
    'ยัง': '还；仍然',
    'เล็ก': '小',
    'เมื่อ': '当……时候',
    'อายุ': '年龄',
    'ได้': '得到；能够',
    'สาม': '三',
    'ขวบ': '岁',
    'ก็': '就',
    'มี': '有',
    'กำลัง': '力量',
    'แข็งแรง': '强壮',
    'สามารถ': '能够',
    'จับ': '抓住',
    'มา': '来',
    'พาหนะ': '坐骑；交通工具',
    'คู่ใจ': '贴心的；心爱的'
};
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

function stopActiveAudio() {
    if (activeAudio) {
        try {
            activeAudio.onended = null;
            activeAudio.onerror = null;
            activeAudio.pause();
            activeAudio.src = '';
        } catch (e) {}
        activeAudio = null;
    }
}

function splitTextForCloudTts(text, maxLen = 160) {
    const clean = (text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const chunks = [];
    let rest = clean;
    while (rest.length > maxLen) {
        let cut = rest.lastIndexOf(' ', maxLen);
        if (cut < Math.floor(maxLen * 0.4)) {
            const punc = Math.max(rest.lastIndexOf('ๆ', maxLen), rest.lastIndexOf('ฯ', maxLen));
            cut = punc > 20 ? punc + 1 : maxLen;
        }
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
    return chunks.filter(Boolean);
}

function speakViaCloudTts(text, langCode, rate, onEnd, myToken) {
    stopActiveAudio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    const chunks = splitTextForCloudTts(text, 160);
    if (chunks.length === 0) {
        if (onEnd && myToken === playToken) onEnd();
        return;
    }
    let idx = 0;
    const playNext = () => {
        if (myToken !== playToken) return;
        if (idx >= chunks.length) {
            activeAudio = null;
            if (onEnd) onEnd();
            return;
        }
        const chunk = chunks[idx++];
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(langCode)}&q=${encodeURIComponent(chunk)}`;
        const audio = new Audio(url);
        audio.playbackRate = Math.max(0.5, Math.min(2.0, rate || 0.8));
        activeAudio = audio;
        let finished = false;
        const next = () => {
            if (finished) return;
            finished = true;
            if (myToken !== playToken) return;
            playNext();
        };
        audio.onended = next;
        audio.onerror = next;
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(next);
    };
    playNext();
}

function speakThai(text, rate = 0.8, onEnd = null, tokenOverride = null) {
    const myToken = tokenOverride !== null ? tokenOverride : ++playToken;
    stopActiveAudio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (!text || !text.trim()) {
        if (onEnd) onEnd();
        return;
    }

    const thaiVoice = getBestThaiVoice();
    const shouldUseCloud = (ttsEngine === 'cloud') || (ttsEngine === 'auto' && !thaiVoice) || !('speechSynthesis' in window);
    if (shouldUseCloud) {
        speakViaCloudTts(text, 'th', rate, onEnd, myToken);
        return;
    }

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'th-TH';
    utter.rate = rate;
    if (thaiVoice) utter.voice = thaiVoice;

    let done = false;
    const finish = () => {
        if (done) return;
        done = true;
        if (myToken !== playToken) return;
        if (onEnd) onEnd();
    };
    utter.onend = finish;
    utter.onerror = () => {
        if (done) return;
        done = true;
        if (myToken !== playToken) return;
        if (ttsEngine === 'auto') {
            speakViaCloudTts(text, 'th', rate, onEnd, myToken);
        } else if (onEnd) {
            onEnd();
        }
    };
    window.speechSynthesis.speak(utter);
}

function speakChinese(text, rate = 0.88, onEnd = null, tokenOverride = null) {
    const myToken = tokenOverride !== null ? tokenOverride : ++playToken;
    stopActiveAudio();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (!text || !text.trim()) {
        if (onEnd) onEnd();
        return;
    }
    if (!('speechSynthesis' in window)) {
        speakViaCloudTts(text, 'zh-CN', rate, onEnd, myToken);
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
        navFullscreen.innerHTML = isFull ? '🗗 Exit Fullscreen' : '⛶ Fullscreen';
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
            alert(`🎉 Sync complete! Imported focus Thai words for ${lessonData[data.l].title}.`);
            renderLessonView(data.l);
            return true;
        }
    } catch (e) {}
    return false;
}

// ================= Playback Control =================
function stopPlayback() {
    playToken++;
    stopActiveAudio();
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
    if (note) note.textContent = '🇹🇭 Ready · Tap any sentence to read aloud';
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
        alert('🎉 Great job! Lesson lead-reading finished!');
        return;
    }

    const idx = playbackState.sentenceIndex;
    const sent = playbackState.sentences[idx];
    highlightSentence(idx);
    playbackState.isEchoWaiting = false;
    updateEchoBannerUI();

    const note = document.getElementById('audio-status-note');
    if (note) note.textContent = `🇹🇭 Reading sentence ${idx + 1} / ${playbackState.sentences.length}`;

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
        toggleBtn.innerHTML = '<span>🇨🇳 Hide ZH</span>';
    }
    document.querySelectorAll('.sentence-zh-inline').forEach(el => el.classList.remove('hidden'));
    document.querySelectorAll('.sent-trans-toggle').forEach(el => el.classList.add('open'));

    const zhBtn = document.getElementById('btn-read-all-zh');
    if (zhBtn) zhBtn.classList.add('active');

    const myToken = ++playToken;
    const sentences = playbackState.sentences;
    let idx = 0;

    const note = document.getElementById('audio-status-note');
    if (note) note.textContent = '🎧 Reading Chinese story...';

    const nextZh = () => {
        if (myToken !== playToken) return;
        while (idx < sentences.length && !sentences[idx].zh) idx++;
        if (idx >= sentences.length) {
            clearHighlight();
            clearZhHighlight();
            if (zhBtn) zhBtn.classList.remove('active');
            if (note) note.textContent = '🇹🇭 Ready · Tap any sentence to read aloud';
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
        `<button class="unit-nav-pill" onclick="renderLessonView(${i})">Lesson ${l.chapter}</button>`
    ).join('');

    mainContent.innerHTML = `
        <div class="catalogue-top">
            <div>
                <h2 class="catalogue-title">📚 วรรณคดีลำนำ ป.4 (7 Lessons)</h2>
                <div class="catalogue-sub">✨ Thai Grade 4 Literature · Tap-to-Read Thai + Chinese Audio Companion</div>
            </div>
            <div class="book-meta-badges">
                <span class="meta-pill">ISBN 978-616-461-524-3</span>
                <span class="meta-pill">7 Lessons · 56 Words</span>
            </div>
        </div>
        <div class="unit-nav-bar">
            <span class="unit-nav-label">📑 Quick Jump:</span>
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
                            <button type="button" class="card-title-speak-btn" title="Read Thai title">🔊</button>
                        </div>
                        <div class="lesson-title-zh">${lesson.titleZh}</div>
                    </div>
                    <span class="lesson-enter-tag">Start ➜</span>
                </div>
                <div class="lesson-skill-row" style="margin:0.55rem 0;">
                    <span class="skill-pill">📖 ${lesson.genre}</span>
                    <span class="page-pill">${lesson.genreZh}</span>
                </div>
                <div class="lesson-preview-snippet">${preview}</div>
            </div>
            <div>
                <div style="font-size:0.78rem; color:var(--gray); margin-bottom:0.35rem; font-weight:700;">🔑 คำศัพท์น่ารู้ (${lesson.keywords.length}):</div>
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
            <span style="font-size:0.86rem; color:#78909C;">No focus words yet — type a Thai word or</span>
            <button id="btn-quick-import-kw" class="action-btn-small" style="padding:0.25rem 0.7rem; font-size:0.83rem; background:#FFF3E0; color:#C05621; border-color:#FBD38D; font-weight:700;">
                ⚡ Import 8 Key Words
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

    const prevBtn = lessonIndex > 0 ? `<button class="action-btn-small" id="btn-prev-unit">◀ Prev</button>` : '';
    const nextBtn = lessonIndex < lessonData.length - 1 ? `<button class="action-btn-small" id="btn-next-unit">Next ▶</button>` : '';

    mainContent.innerHTML = `
        <div class="lesson-detail-header">
            <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
                <button class="back-btn" id="back-list">⬅ Back</button>
                ${prevBtn}
                ${nextBtn}
            </div>
            <div class="header-extra-actions">
                <button class="action-btn-small" id="btn-open-edit-text">✏️ Edit Text</button>
                <button class="action-btn" id="start-lesson-quiz" style="background:var(--secondary); color:#FFF; padding:0.48rem 1.05rem; font-size:0.92rem;">📝 Lesson Quiz</button>
            </div>
        </div>

        <!-- Lead-Reading Controls -->
        <div class="player-toolbar">
            <div class="player-controls-row">
                <button class="control-btn control-btn-lead" id="btn-start-lead">🗣️ Lead Read (Echo)</button>
                <button class="control-btn control-btn-play" id="btn-start-continuous">▶️ Read All</button>
                <button class="control-btn control-btn-stop" id="btn-stop-reading">⏹️ Stop</button>
                <button class="control-btn control-btn-pause" id="btn-replay-sentence">🔁 Replay</button>
                <button class="control-btn control-btn-zh ${showAllChinese ? 'active' : ''}" id="btn-toggle-zh">
                    <span>🇨🇳 ${showAllChinese ? 'Hide ZH' : 'Show ZH'}</span>
                </button>
                <button class="control-btn control-btn-zh-read" id="btn-read-all-zh" title="Listen to the full Chinese story">
                    <span>🎧 Listen All ZH</span>
                </button>
            </div>

            <div class="player-settings-row">
                <div class="setting-item">
                    <span>Pause:</span>
                    <select class="setting-select" id="select-pause-mode">
                        <option value="manual" ${playbackState.pauseMode === 'manual' ? 'selected' : ''}>🔘 Wait for Tap (Recommended)</option>
                        <option value="auto-3" ${playbackState.pauseMode === 'auto-3' ? 'selected' : ''}>⏱️ Auto 3s</option>
                        <option value="auto-5" ${playbackState.pauseMode === 'auto-5' ? 'selected' : ''}>⏱️ Auto 5s</option>
                        <option value="auto-8" ${playbackState.pauseMode === 'auto-8' ? 'selected' : ''}>⏱️ Auto 8s</option>
                    </select>
                </div>
                <div class="setting-item">
                    <span>Speed:</span>
                    <select class="setting-select" id="select-speed">
                        <option value="0.7" ${playbackState.speed === 0.7 ? 'selected' : ''}>🐢 Slow 0.7x</option>
                        <option value="0.8" ${playbackState.speed === 0.8 ? 'selected' : ''}>Normal 0.8x</option>
                        <option value="1.0" ${playbackState.speed === 1.0 ? 'selected' : ''}>Fast 1.0x</option>
                    </select>
                </div>
                <div class="setting-item">
                    <span>Voice:</span>
                    <select class="setting-select" id="select-tts-engine">
                        <option value="auto" ${ttsEngine === 'auto' ? 'selected' : ''}>Auto (Device / Cloud)</option>
                        <option value="cloud" ${ttsEngine === 'cloud' ? 'selected' : ''}>🌐 Cloud Thai (Tablet Fix)</option>
                        <option value="local" ${ttsEngine === 'local' ? 'selected' : ''}>📱 Device Voice Only</option>
                    </select>
                </div>
                <span class="audio-status-note" id="audio-status-note">
                    ${isCustom ? '✏️ Custom Thai text active' : '🇹🇭 Ready · Tap any sentence to read aloud'}
                </span>
            </div>
        </div>

        <!-- Echo Prompt Banner -->
        <div class="echo-banner" id="echo-banner" style="display: none;">
            <div class="echo-info">
                <span class="echo-icon">🎙️</span>
                <div>
                    <div class="echo-title">Your turn to repeat in Thai!</div>
                    <div class="echo-subtitle">Tap "🔊 Hear ZH" for meaning, or green button / Space for next</div>
                </div>
            </div>
            <div class="echo-actions">
                <button class="btn-echo-zh" id="btn-banner-zh">🔊 Hear ZH</button>
                <button class="btn-echo-replay" id="btn-banner-replay">🔁 Replay</button>
                <button class="btn-echo-next" id="btn-banner-next">Done, Next ➡</button>
            </div>
        </div>

        <!-- Cloze & Sync Bar -->
        <div class="focus-control-bar">
            <div class="focus-control-group">
                <span style="font-size:0.86rem; font-weight:700; color:#37474F;">When tapping story:</span>
                <div class="cloze-switcher tap-mode-switcher" id="tap-mode-switcher">
                    <button class="cloze-btn ${currentTapMode === 'sentence' ? 'active' : ''}" data-tap="sentence" title="Tap anywhere on a sentence to read the whole sentence">🗣️ Tap Sentence</button>
                    <button class="cloze-btn ${currentTapMode === 'word' ? 'active' : ''}" data-tap="word" title="Tap any word to hear it and view meaning">🔍 Tap Word</button>
                </div>
                <div class="cloze-switcher" id="main-cloze-switcher" style="margin-left:4px;">
                    <button class="cloze-btn ${currentClozeMode === 'normal' ? 'active' : ''}" data-mode="normal">📖 Full Text</button>
                    <button class="cloze-btn ${currentClozeMode === 'hide-focus' ? 'active' : ''}" data-mode="hide-focus">🙈 Fill-in-Blanks</button>
                </div>
            </div>
            <div class="focus-control-group">
                <button class="action-btn-small" id="btn-open-sync" style="background:#FFF3E0; color:#C05621; border-color:#FBD38D; font-weight:700;">
                    📲 Sync to Tablet
                </button>
            </div>
        </div>

        <!-- Focus Words Bank -->
        <div class="focus-words-bank-card">
            <div class="focus-words-header">
                <div class="focus-words-title">
                    <span>⭐ Focus Thai Words</span>
                    <span class="focus-words-stats-pill">⭐ Today <b id="today-words-count">0</b> | 📜 Saved <b id="prev-words-count">0</b></span>
                </div>
                <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
                    <div class="color-picker-group">
                        <span style="font-size:0.78rem; color:var(--gray); font-weight:700;">Color:</span>
                        <button class="color-dot-btn color-dot-yellow ${getHighlightColor() === 'yellow' ? 'active' : ''}" data-color="yellow"></button>
                        <button class="color-dot-btn color-dot-pink ${getHighlightColor() === 'pink' ? 'active' : ''}" data-color="pink"></button>
                        <button class="color-dot-btn color-dot-green ${getHighlightColor() === 'green' ? 'active' : ''}" data-color="green"></button>
                        <button class="color-dot-btn color-dot-blue ${getHighlightColor() === 'blue' ? 'active' : ''}" data-color="blue"></button>
                    </div>
                    <div class="focus-add-inline">
                        <input type="text" id="input-add-focus-word" class="focus-add-input" placeholder="Add Thai word" maxlength="30">
                        <button id="btn-add-focus-input" class="btn-add-focus-word">➕ Add</button>
                    </div>
                </div>
            </div>
            <div id="focus-words-chips-container" style="display:flex; flex-wrap:wrap; align-items:center; gap:0.5rem;"></div>
        </div>

        <!-- Reading Passage -->
        <div class="article-container">
            <div class="article-title-block">
                <div class="article-title-row">
                    <h2 id="article-title-th" class="article-title-clickable" title="Tap to read Thai title">${lesson.title}</h2>
                    <button type="button" class="btn-title-speak-th" id="btn-speak-title-th" title="Read Thai title">🔊 Read Title</button>
                </div>
                <div class="article-title-zh-row">
                    <span class="article-title-zh">${lesson.titleZh}</span>
                    <button type="button" class="btn-title-speak-zh" id="btn-speak-title-zh" title="Listen to Chinese title">🔊 Hear ZH</button>
                </div>
                <div class="article-meta-line">
                    <span class="skill-pill">📖 ${lesson.genre}</span>
                    <span class="page-pill">${lesson.genreZh}</span>
                </div>
            </div>
            <div class="article-th-body ${currentTapMode === 'word' ? 'word-lookup-active' : ''}" id="article-body"></div>
        </div>

        <!-- Official Key Words Cards -->
        <div class="lesson-words-section">
            <div class="section-header-title">
                <span>🔑 คำศัพท์น่ารู้ Key Words (tap for Thai &amp; Chinese audio)</span>
                <span style="font-size:0.9rem; color:var(--gray);">${lesson.keywords.length} words</span>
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
        if (note) note.textContent = isChinese ? '🇨🇳 Reading Chinese title' : '🇹🇭 Reading title';
        const onDone = () => {
            if (myToken !== playToken) return;
            const n = document.getElementById('audio-status-note');
            if (n) n.textContent = isCustom ? '✏️ Custom Thai text active' : '🇹🇭 Ready · Tap any sentence to read aloud';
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
        btn.innerHTML = `<span>🇨🇳 ${showAllChinese ? 'Hide ZH' : 'Show ZH'}</span>`;
        document.querySelectorAll('.sentence-zh-inline').forEach(el => el.classList.toggle('hidden', !showAllChinese));
        document.querySelectorAll('.sent-trans-toggle').forEach(el => el.classList.toggle('open', showAllChinese));
    };

    document.getElementById('select-pause-mode').onchange = (e) => { playbackState.pauseMode = e.target.value; };
    document.getElementById('select-speed').onchange = (e) => { playbackState.speed = parseFloat(e.target.value); };
    document.getElementById('select-tts-engine').onchange = (e) => {
        ttsEngine = e.target.value;
        localStorage.setItem(STORAGE_PREFIX + 'tts_engine', ttsEngine);
    };

    document.querySelectorAll('#tap-mode-switcher .cloze-btn').forEach(btn => {
        btn.onclick = () => { currentTapMode = btn.dataset.tap; renderLessonView(lessonIndex); };
    });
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

const thaiWordSegmenter = (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? new Intl.Segmenter('th', { granularity: 'word' })
    : null;

function segmentThaiSlice(slice) {
    if (!slice) return '';
    const tip = currentTapMode === 'word' ? 'Tap to hear word & view meaning' : 'Tap to read from this sentence';
    if (thaiWordSegmenter) {
        let out = '';
        for (const seg of thaiWordSegmenter.segment(slice)) {
            if (seg.isWordLike && /[\u0E00-\u0E7F]/.test(seg.segment)) {
                out += `<span class="th-word-token" data-word="${escapeHtml(seg.segment)}" title="${tip}">${escapeHtml(seg.segment)}</span>`;
            } else {
                out += escapeHtml(seg.segment);
            }
        }
        return out;
    }
    return slice.split(/([\u0E00-\u0E7F]+)/g).map(part => {
        if (!part) return '';
        if (/^[\u0E00-\u0E7F]+$/.test(part)) {
            return `<span class="th-word-token" data-word="${escapeHtml(part)}" title="${tip}">${escapeHtml(part)}</span>`;
        }
        return escapeHtml(part);
    }).join('');
}

function formatThaiSentenceHtml(text, opts) {
    const { focusWords = [], todayWords = [], keywords = [], clozeMode = 'normal' } = opts;
    const allTargets = Array.from(new Set([...focusWords, ...keywords])).sort((a, b) => b.length - a.length);
    const clozeTargets = focusWords.length > 0 ? focusWords : keywords;
    if (allTargets.length === 0) return segmentThaiSlice(text);

    // Replace longest matching Thai terms cleanly, then segment remaining text
    const escapedTargets = allTargets.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escapedTargets.join('|')})`, 'g');
    const parts = text.split(regex);
    const tip = currentTapMode === 'word' ? 'Tap to hear word & view meaning' : 'Tap to read from this sentence';

    return parts.map(part => {
        if (!part) return '';
        if (clozeMode === 'hide-focus' && clozeTargets.includes(part)) {
            return `<span class="masked-word-box" data-word="${escapeHtml(part)}" title="Tap to fill blank">[ ? ]</span>`;
        }
        if (allTargets.includes(part)) {
            const cls = ['th-kw-span', 'th-word-token'];
            if (todayWords.includes(part)) cls.push('is-today-focus-word');
            else if (focusWords.includes(part)) cls.push('is-prev-focus-word');
            return `<span class="${cls.join(' ')}" data-word="${escapeHtml(part)}" title="${tip}">${escapeHtml(part)}</span>`;
        }
        return segmentThaiSlice(part);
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
                ? `<span class="sent-trans-toggle ${showAllChinese ? 'open' : ''}" data-idx="${idx}" title="Show/hide Chinese translation">ZH</span>`
                : '';

            sentDiv.innerHTML =
                `<span class="sentence-play-tag" title="Tap to start reading Thai from here">▶</span>` +
                formatThaiSentenceHtml(sentObj.th, opts) +
                zhToggleHtml;

            let zhBlock = null;
            if (sentObj.zh) {
                zhBlock = document.createElement('div');
                zhBlock.className = `sentence-zh-inline ${showAllChinese ? '' : 'hidden'}`;
                zhBlock.dataset.zhIndex = idx;
                zhBlock.title = 'Tap to listen to Chinese meaning';
                zhBlock.innerHTML = `
                    <button type="button" class="btn-speak-zh-inline" title="Listen to Chinese meaning">🔊 Hear ZH</button>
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

            sentDiv.querySelectorAll('.th-word-token').forEach(wSpan => {
                wSpan.onclick = (e) => {
                    if (currentTapMode === 'word') {
                        e.stopPropagation();
                        openWordModal(wSpan.dataset.word, lessonIndex);
                    }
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
async function lookupThaiToChinese(word) {
    try {
        const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=th&tl=zh-CN&dt=t&dt=bd&q=${encodeURIComponent(word)}`);
        const data = await res.json();
        const tText = Array.isArray(data?.[0]) ? data[0].map(p => p?.[0] || '').join('').trim() : '';
        if (tText && tText !== word) return tText;
        if (Array.isArray(data?.[1])) {
            const dictTerms = data[1].flatMap(grp => Array.isArray(grp?.[1]) ? grp[1] : []).filter(Boolean).slice(0, 3);
            if (dictTerms.length > 0) return dictTerms.join('；');
        }
    } catch (e) {}

    try {
        const mmRes = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=th|zh-CN`);
        const mmData = await mmRes.json();
        const mmText = (mmData?.responseData?.translatedText || '').trim();
        if (mmText && mmText !== word && !/NO QUERY SPECIFIED|INVALID/i.test(mmText)) return mmText;
    } catch (e) {}

    return '';
}

function openWordModal(word, lessonIndex = currentLessonIndex) {
    const lesson = lessonData[lessonIndex];
    const foundKw = (lesson?.keywords || []).find(k => k.word === word)
        || lessonData.flatMap(u => u.keywords).find(k => k.word === word);
    const glossaryZh = COMMON_THAI_GLOSSARY[word];
    const kw = foundKw || { word, reading: word, zh: glossaryZh || liveZhCache[word] || 'Loading Chinese meaning...', thDef: '', example: '' };

    wordModal.dataset.word = word;
    wordModal.classList.remove('hidden');
    document.getElementById('modal-word-text').textContent = kw.word;
    document.getElementById('modal-word-reading').textContent = kw.reading || kw.word;
    const modalZhEl = document.getElementById('modal-word-zh');
    modalZhEl.textContent = kw.zh || '';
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

    const speakZh = () => {
        const currentZh = modalZhEl.textContent.trim();
        if (currentZh && currentZh !== 'Loading Chinese meaning...' && currentZh !== 'Thai word (tap 🔊 to hear)') {
            speakChinese(currentZh.replace(/；/g, '，'), 0.88);
        }
    };
    document.getElementById('btn-word-zh-audio').onclick = (e) => { e.stopPropagation(); speakZh(); };
    document.getElementById('modal-word-meaning-box').onclick = speakZh;

    if (!foundKw && !glossaryZh && !liveZhCache[word]) {
        lookupThaiToChinese(word).then(translated => {
            const finalZh = translated || 'Thai word (tap 🔊 to hear)';
            if (translated) liveZhCache[word] = finalZh;
            if (wordModal.dataset.word === word && !wordModal.classList.contains('hidden')) {
                modalZhEl.textContent = finalZh;
            }
        });
    }

    const btnFocus = document.getElementById('btn-word-focus');
    const refreshBtn = () => {
        btnFocus.textContent = getTodayFocusWords(lessonIndex).includes(kw.word) ? '✅ In Today\'s Focus' : '⭐ Add to Today\'s Focus';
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
    if (confirm('Reset this lesson to the default Thai text and Chinese translation?')) {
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
    const info = allKw.find(k => k.word === targetWord) || { word: targetWord, zh: 'Choose the matching Thai word' };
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
    syncSummaryBadge.textContent = `${lessonData[idx].title} · ⭐ Today ${today.length} words`;
    const baseUrl = window.location.origin === 'null' ? window.location.href.split('?')[0] : (window.location.origin + window.location.pathname);
    const syncUrl = `${baseUrl}?sync=${encodeSyncData({ t: 'th4', l: idx, w: words, tw: today })}`;

    syncQrcodeContainer.innerHTML = '';
    if (window.QRCode) {
        try {
            new QRCode(syncQrcodeContainer, { text: syncUrl, width: 196, height: 196, colorDark: '#C05621', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
        } catch (e) {}
    }
    btnCopySyncLink.onclick = () => {
        if (navigator.clipboard) navigator.clipboard.writeText(syncUrl).then(() => { btnCopySyncLink.textContent = '✅ Copied!'; setTimeout(() => btnCopySyncLink.textContent = '📋 Copy Sync Link', 1500); });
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
            <h2 style="font-family:'ZCOOL KuaiLe', sans-serif; color:var(--primary); font-size:1.55rem; margin-bottom:0.45rem;">✍️ Free Practice &amp; Thai Read-Aloud</h2>
            <p style="color:var(--gray); font-size:0.94rem; margin-bottom:1.1rem;">
                Paste any Thai sentences from homework or textbooks (one per line) to enable tap-to-read and echo mode immediately.
            </p>
            <textarea id="custom-text-input" class="custom-textarea" placeholder="Paste Thai text here (one sentence per line)..."></textarea>
            <div class="custom-actions-row">
                <button class="control-btn control-btn-lead" id="btn-analyze-custom">🚀 Generate Tap-to-Read</button>
                <button class="action-btn-small" id="btn-clear-custom">🧹 Clear</button>
            </div>
            <div class="quick-sample-tags">
                <span>Quick Samples:</span>
                <span class="sample-tag" data-val="สุดสาครออกผจญภัยเพื่อตามหาพระบิดา\nม้านิลมังกรเป็นพาหนะคู่ใจของสุดสาคร">สุดสาคร Sample</span>
                <span class="sample-tag" data-val="เมืองสุโขทัยนี้ดี ในน้ำมีปลา ในนามีข้าว\nพ่อขุนรามคำแหงทรงประดิษฐ์อักษรไทย">สุโขทัย Sample</span>
            </div>
            <div id="custom-result-area" style="display:none; margin-top:1.6rem;">
                <div class="player-toolbar">
                    <div class="player-controls-row">
                        <button class="control-btn control-btn-lead" id="custom-btn-lead">🗣️ Lead Read (Echo)</button>
                        <button class="control-btn control-btn-play" id="custom-btn-play">▶️ Read All</button>
                        <button class="control-btn control-btn-stop" id="custom-btn-stop">⏹️ Stop</button>
                    </div>
                </div>
                <div class="echo-banner" id="echo-banner" style="display:none;">
                    <div class="echo-info"><span class="echo-icon">🎙️</span><div><div class="echo-title">Your turn to repeat in Thai!</div><div class="echo-subtitle">Tap the green button when done</div></div></div>
                    <div class="echo-actions">
                        <button class="btn-echo-replay" id="btn-banner-replay">🔁 Replay</button>
                        <button class="btn-echo-next" id="btn-banner-next">Done, Next ➡</button>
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
    const scopeLabel = returnLessonIndex !== null ? lessonData[returnLessonIndex].title : 'All 56 Core Thai Words';

    mainContent.innerHTML = `
        <div class="quiz-container">
            <div class="quiz-top-bar">
                <button class="back-btn" id="exit-quiz">⬅ ${returnLessonIndex !== null ? 'Back to Lesson' : 'Back to List'}</button>
                <div class="cloze-switcher">
                    <button class="cloze-btn ${quizMode === 'listen' ? 'active' : ''}" id="qmode-listen">🎧 Listen &amp; Pick</button>
                    <button class="cloze-btn ${quizMode === 'meaning' ? 'active' : ''}" id="qmode-meaning">🔤 Word Meaning</button>
                </div>
                <span class="quiz-streak-pill">🔥 Streak ${quizStreak}</span>
            </div>
            <div style="font-size:0.88rem; color:var(--gray); font-weight:600;">Scope: ${scopeLabel}</div>
            <div class="quiz-question-box">
                ${quizMode === 'listen' ? `
                    <button class="quiz-listen-btn" id="btn-quiz-play">🔊 Tap to Hear Thai</button>
                    <div class="quiz-question-sub">Listen and choose the matching Thai word &amp; meaning!</div>
                ` : `
                    <div class="quiz-question-word">${target.word}</div>
                    <div class="quiz-question-sub">คำอ่าน: ${target.reading}</div>
                    <button class="action-btn-small" id="btn-quiz-play" style="margin-top:0.6rem;">🔊 Hear Thai</button>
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
            <button class="btn-next" id="btn-next" style="display:none;">Next ➡</button>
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
                feedback.textContent = `🎉 Correct! ${target.word} (${target.zh})`;
                feedback.style.color = '#38A169';
                speakChinese('答对啦，真棒！', 0.92);
            } else {
                btn.classList.add('wrong');
                quizStreak = 0;
                optBtns.forEach(b => { if (b.dataset.word === target.word) b.classList.add('correct'); });
                feedback.textContent = `💡 Correct answer: ${target.word} (${target.zh})`;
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
