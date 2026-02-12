/* ================================================
   QUEBRA-PRATOS — APP.JS
   Firebase Firestore + Counter Logic
   ================================================ */

// Firebase Config
const firebaseConfig = {
    apiKey: "AIzaSyBFMZh2m5OdGzcpx2hTz6KdS-Qc1Stz7hM",
    authDomain: "quebra-pratos.firebaseapp.com",
    projectId: "quebra-pratos",
    storageBucket: "quebra-pratos.firebasestorage.app",
    messagingSenderId: "890825349119",
    appId: "1:890825349119:web:5e672d2cbf9a025fcd39ca",
    measurementId: "G-9ZKFXB5JJJ"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// DOM Elements
const daysEl = document.querySelector('#days .counter__number');
const hoursEl = document.querySelector('#hours .counter__number');
const minutesEl = document.querySelector('#minutes .counter__number');
const secondsEl = document.querySelector('#seconds .counter__number');
const messageEl = document.getElementById('motivational-message');
const resetBtn = document.getElementById('reset-btn');
const modalOverlay = document.getElementById('modal-overlay');
const modalCancel = document.getElementById('modal-cancel');
const modalConfirm = document.getElementById('modal-confirm');
const brokenByInput = document.getElementById('broken-by');
const hallList = document.getElementById('hall-list');
const totalBreaksEl = document.getElementById('total-breaks');
const longestStreakEl = document.getElementById('longest-streak');
const avgDaysEl = document.getElementById('avg-days');
const startDateEl = document.getElementById('start-date');
const confettiCanvas = document.getElementById('confetti-canvas');

// State
let lastIncidentDate = null;
let currentLongestStreak = 0;
let counterInterval = null;
let previousValues = { days: -1, hours: -1, minutes: -1, seconds: -1 };

// ================================================
// MOTIVATIONAL MESSAGES
// ================================================
const MESSAGES = [
    { minDays: 0, maxDays: 0, text: "Começamos de novo... Força, galera! 😅" },
    { minDays: 1, maxDays: 1, text: "Um dia inteiro sem quebrar nada! Será que dura? 💪" },
    { minDays: 2, maxDays: 2, text: "Dois dias! Os pratos estão mais seguros! 🙏" },
    { minDays: 3, maxDays: 4, text: "Estamos melhorando! Será que é recorde? 🎯" },
    { minDays: 5, maxDays: 6, text: "Quase uma semana! Os pratos estão confiantes! 🍽️" },
    { minDays: 7, maxDays: 9, text: "UMA SEMANA! Isso é LENDÁRIO! 🏆" },
    { minDays: 10, maxDays: 13, text: "Mais de 10 dias! Os pratos te amam! 💕" },
    { minDays: 14, maxDays: 20, text: "DUAS SEMANAS! Os pratos agradecem de coração! 🍽️✨" },
    { minDays: 21, maxDays: 29, text: "Três semanas! Vocês estão treinando para as Olimpíadas? 🥇" },
    { minDays: 30, maxDays: 44, text: "UM MÊS! Isso nunca aconteceu antes! 🎉🎉🎉" },
    { minDays: 45, maxDays: 59, text: "45 dias! Os pratos estão fazendo festa! 🎊" },
    { minDays: 60, maxDays: 89, text: "DOIS MESES! Vocês são GUERREIROS! ⚔️🛡️" },
    { minDays: 90, maxDays: 99, text: "TRÊS MESES! Vocês merecem um aumento! 💰" },
    { minDays: 100, maxDays: 364, text: "LENDA VIVA! 100+ DIAS SEM QUEBRAR NADA! 🐉🔥" },
    { minDays: 365, maxDays: Infinity, text: "UM ANO?! VOCÊS SÃO IMORTAIS! 👑🍣🏆" }
];

const RESET_MESSAGES = [
    "Mais um prato foi para o céu dos pratos... 🕊️",
    "RIP pratinho. Você foi um bom prato. 🪦",
    "O seguro de vida do prato acaba de ser acionado... 📋",
    "E lá vamos nós de novo... 😅",
    "Os cacos já foram varridos? 🧹",
    "Isso aqui parece demolição, não restaurante! 🏗️"
];

// ================================================
// COUNTER LOGIC
// ================================================
function getTimeDiff(startDate) {
    const now = new Date();
    const start = new Date(startDate);
    let diff = Math.max(0, Math.floor((now - start) / 1000));

    const days = Math.floor(diff / 86400);
    diff -= days * 86400;
    const hours = Math.floor(diff / 3600);
    diff -= hours * 3600;
    const minutes = Math.floor(diff / 60);
    const seconds = diff - minutes * 60;

    return { days, hours, minutes, seconds };
}

function padNumber(n) {
    return String(n).padStart(2, '0');
}

function updateCounter() {
    if (!lastIncidentDate) return;

    const { days, hours, minutes, seconds } = getTimeDiff(lastIncidentDate);

    updateDigit('days', daysEl, days);
    updateDigit('hours', hoursEl, hours);
    updateDigit('minutes', minutesEl, minutes);
    updateDigit('seconds', secondsEl, seconds);

    updateMessage(days);
}

function updateDigit(key, el, value) {
    if (previousValues[key] !== value) {
        el.textContent = padNumber(value);
        el.closest('.counter__flip').classList.add('counter__flip--bump');
        setTimeout(() => {
            el.closest('.counter__flip').classList.remove('counter__flip--bump');
        }, 300);
        previousValues[key] = value;
    }
}

function updateMessage(days) {
    const msg = MESSAGES.find(m => days >= m.minDays && days <= m.maxDays);
    if (msg && messageEl.textContent !== msg.text) {
        messageEl.style.opacity = '0';
        setTimeout(() => {
            messageEl.textContent = msg.text;
            messageEl.style.opacity = '1';
        }, 200);
    }
}

function startCounter() {
    if (counterInterval) clearInterval(counterInterval);
    updateCounter();
    counterInterval = setInterval(updateCounter, 1000);
}

// ================================================
// FIREBASE LISTENERS (FIRESTORE)
// ================================================
const INITIAL_DATE = '2026-02-12T15:49:20-03:00';

async function initializeDatabase() {
    const counterDoc = await db.collection('counter').doc('main').get();
    if (!counterDoc.exists) {
        await db.collection('counter').doc('main').set({
            lastIncidentDate: INITIAL_DATE,
            lastBrokenBy: 'Início do contador'
        });
        await db.collection('stats').doc('main').set({ totalBreaks: 0, longestStreak: 0 });
    }
}

function initFirebaseListeners() {
    // Listen to counter changes
    db.collection('counter').doc('main').onSnapshot((doc) => {
        const data = doc.data();
        if (data && data.lastIncidentDate) {
            lastIncidentDate = data.lastIncidentDate;
            startCounter();

            const d = new Date(lastIncidentDate);
            startDateEl.textContent = d.toLocaleDateString('pt-BR');
        } else {
            // No data yet — use initial date locally until DB is ready
            lastIncidentDate = INITIAL_DATE;
            startCounter();
            startDateEl.textContent = new Date(INITIAL_DATE).toLocaleDateString('pt-BR');
        }
    });

    // Listen to stats
    db.collection('stats').doc('main').onSnapshot((doc) => {
        const data = doc.data();
        if (data) {
            totalBreaksEl.textContent = data.totalBreaks || 0;
            currentLongestStreak = data.longestStreak || 0;
            longestStreakEl.textContent = currentLongestStreak;

            const total = data.totalBreaks || 0;
            if (total > 0 && data.longestStreak) {
                avgDaysEl.textContent = Math.round(currentLongestStreak / Math.max(1, total));
            }
        }
    });

    // Listen to hall of fame (ordered by days decending)
    db.collection('hallOfFame').orderBy('days', 'desc').limit(5).onSnapshot((snapshot) => {
        const entries = [];
        snapshot.forEach(doc => {
            entries.push(doc.data());
        });
        renderHallOfFame(entries);
    });
}

// ================================================
// HALL OF FAME
// ================================================
function renderHallOfFame(entries) {
    hallList.innerHTML = '';

    if (!entries || entries.length === 0) {
        hallList.innerHTML = '<p class="hall-list__empty">Nenhum recorde ainda... Quando quebrarem o primeiro, aparece aqui! 🏅</p>';
        return;
    }

    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

    entries.forEach((entry, i) => {
        const div = document.createElement('div');
        div.className = `hall-entry${i === 0 ? ' hall-entry--gold' : ''}`;

        const startDate = new Date(entry.startDate).toLocaleDateString('pt-BR');
        const endDate = new Date(entry.endDate).toLocaleDateString('pt-BR');

        div.innerHTML = `
      <span class="hall-entry__position">${medals[i]}</span>
      <div class="hall-entry__info">
        <div class="hall-entry__days">${entry.days} <span>dia${entry.days !== 1 ? 's' : ''} sem quebrar</span></div>
        <div class="hall-entry__meta">${startDate} — ${endDate}</div>
      </div>
      <span class="hall-entry__broken-by">Quebrou: ${entry.brokenBy || 'Anônimo'}</span>
    `;

        hallList.appendChild(div);
    });
}

// ================================================
// RESET LOGIC
// ================================================
function openModal() {
    modalOverlay.classList.add('modal-overlay--active');
    brokenByInput.value = '';
    brokenByInput.focus();
}

function closeModal() {
    modalOverlay.classList.remove('modal-overlay--active');
}

async function confirmReset() {
    const brokenBy = brokenByInput.value.trim() || 'Anônimo';

    // Disable button to prevent double-clicks
    modalConfirm.disabled = true;
    modalConfirm.textContent = 'Processando...';

    try {
        closeModal();

        // Show reset animation
        resetBtn.classList.add('reset-explode');
        setTimeout(() => resetBtn.classList.remove('reset-explode'), 600);

        // Calculate current streak
        const now = new Date();
        const start = new Date(lastIncidentDate);
        const streakDays = Math.floor((now - start) / 86400000);

        // Get current stats
        const statsDoc = await db.collection('stats').doc('main').get();
        const stats = statsDoc.exists ? statsDoc.data() : { totalBreaks: 0, longestStreak: 0 };

        const newTotalBreaks = (stats.totalBreaks || 0) + 1;
        const newLongestStreak = Math.max(stats.longestStreak || 0, streakDays);

        // Save to hall of fame (only if > 0 days)
        if (streakDays > 0) {
            const hallEntry = {
                days: streakDays,
                startDate: lastIncidentDate,
                endDate: now.toISOString(),
                brokenBy: brokenBy,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };
            await db.collection('hallOfFame').add(hallEntry);

            // Check if new record
            if (streakDays > (stats.longestStreak || 0)) {
                showConfetti();
                setTimeout(() => {
                    alert(`🎉 NOVO RECORDE! ${streakDays} dias! Os pratos estão em festa!`);
                }, 500);
            }
        }

        // Show random reset message
        const msg = RESET_MESSAGES[Math.floor(Math.random() * RESET_MESSAGES.length)];
        messageEl.textContent = msg;

        // Update counter to now
        const newDate = now.toISOString();

        const batch = db.batch();
        const counterRef = db.collection('counter').doc('main');
        const statsRef = db.collection('stats').doc('main');

        batch.set(counterRef, {
            lastIncidentDate: newDate,
            lastBrokenBy: brokenBy
        });

        batch.set(statsRef, {
            totalBreaks: newTotalBreaks,
            longestStreak: newLongestStreak
        });

        await batch.commit();

        // Reset previous values to force update
        previousValues = { days: -1, hours: -1, minutes: -1, seconds: -1 };

    } catch (error) {
        console.error("Erro ao resetar contador:", error);
        alert("Erro ao salvar! Verifique a conexão ou se o banco foi criado corretamente no Firebase Console.");
    } finally {
        modalConfirm.disabled = false;
        modalConfirm.textContent = 'Sim, quebramos... 💔';
    }
}

// ================================================
// CONFETTI
// ================================================
function showConfetti() {
    const ctx = confettiCanvas.getContext('2d');
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;

    const particles = [];
    const colors = ['#e63946', '#f4a261', '#ffd166', '#f1faee', '#2ec4b6'];

    for (let i = 0; i < 120; i++) {
        particles.push({
            x: Math.random() * confettiCanvas.width,
            y: Math.random() * confettiCanvas.height - confettiCanvas.height,
            w: Math.random() * 10 + 5,
            h: Math.random() * 6 + 3,
            color: colors[Math.floor(Math.random() * colors.length)],
            vx: (Math.random() - 0.5) * 4,
            vy: Math.random() * 3 + 2,
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 8,
            opacity: 1
        });
    }

    let frame = 0;
    const maxFrames = 180;

    function animate() {
        ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

        particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.05;
            p.rotation += p.rotationSpeed;

            if (frame > maxFrames - 40) {
                p.opacity -= 0.025;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        });

        frame++;
        if (frame < maxFrames) {
            requestAnimationFrame(animate);
        } else {
            ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        }
    }

    animate();
}

// ================================================
// EVENT LISTENERS
// ================================================
resetBtn.addEventListener('click', openModal);
modalCancel.addEventListener('click', closeModal);
modalConfirm.addEventListener('click', confirmReset);

// Close modal on overlay click
modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
});

// Close modal on Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
});

// Enter in input confirms
brokenByInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmReset();
});

// ================================================
// INITIALIZE
// ================================================
initializeDatabase().then(() => {
    initFirebaseListeners();
}).catch((error) => {
    console.error("Firebase initialization failed:", error);
    // Firebase might not be available, still start with local counter
    lastIncidentDate = INITIAL_DATE;
    startCounter();
    startDateEl.textContent = new Date(INITIAL_DATE).toLocaleDateString('pt-BR');
    messageEl.textContent = 'Modo offline — Firebase indisponível (Firestore) 📡';
});
