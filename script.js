
const API = "/api";

let telegramInitData = "";
let dashboardData = null;
let refreshTimer = null;
let isInitialized = false;
let isLoading = false;

const tg = window.Telegram?.WebApp;

// ==========================================
// 1. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value ?? "";
}

function formatDate(date) {
    return new Date(date).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long"
    });
}

function toast(message, type = "info") {
    const container = getElement("toastContainer");

    if (!container) {
        console.log(message);
        return;
    }

    const notification = document.createElement("div");
    notification.className = `toast ${type}`;
    notification.textContent = message;

    container.appendChild(notification);

    setTimeout(() => notification.remove(), 3500);
}

function vibrate(type = "light") {
    try {
        tg?.HapticFeedback?.impactOccurred(type);
    } catch (error) {
        console.log("Haptic unavailable");
    }
}

function setButtonLoading(button, loading) {
    if (!button) return;

    button.disabled = loading;
    button.classList.toggle("loading", loading);
}

// ==========================================
// 2. API
// ==========================================

async function apiRequest(endpoint, options = {}) {
    if (!telegramInitData) {
        throw new Error("Открой HabitTracker через Telegram.");
    }

    const headers = {
        "X-Telegram-Init-Data": telegramInitData,
        ...options.headers
    };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${API}${endpoint}`, {
        ...options,
        headers
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Сервер вернул некорректный ответ.");
    }

    if (response.status === 401 || response.status === 403) {
        telegramInitData = "";
        throw new Error("Авторизация истекла. Перезапусти приложение через Telegram.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Ошибка сервера.");
    }

    return data;
}

// ==========================================
// 3. НАВИГАЦИЯ
// ==========================================

function showPage(pageName) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const target = getElement(pageName) ||
        document.querySelector(`[data-page="${pageName}"]`);

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll("[data-page-link]").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.pageLink === pageName
        );
    });

    const titles = {
        dashboard: "Главная",
        habits: "Привычки",
        goals: "Цели",
        calendar: "Календарь",
        statistics: "Статистика",
        achievements: "Достижения"
    };

    setText("pageTitle", titles[pageName] || "HabitTracker");
    setText("pageName", titles[pageName] || "HabitTracker");

    if (dashboardData) {
        renderPage(pageName, dashboardData);
    }

    vibrate();
}

document.addEventListener("click", event => {
    const link = event.target.closest("[data-page-link]");

    if (link) {
        showPage(link.dataset.pageLink);
    }
});

// ==========================================
// 4. ЗАГРУЗКА DASHBOARD
// ==========================================

async function loadDashboard(showErrors = true) {
    if (isLoading) return;

    isLoading = true;

    try {
        const data = await apiRequest("/dashboard");

        dashboardData = data;

        renderDashboard(data);
        renderHabits(data.habits || []);
        renderGoals(data.goals || []);
        renderWeek(data.week || {});
        renderCalendar(data.week || {});
        renderStats(data.stats || {});
        renderAchievements(data.achievements || []);

        return data;

    } catch (error) {
        console.error("Dashboard:", error);

        if (showErrors) {
            toast(error.message, "error");
        }

        throw error;

    } finally {
        isLoading = false;
    }
}

// ==========================================
// 5. DASHBOARD
// ==========================================

function renderDashboard(data) {
    const stats = data.stats || {};
    const habits = data.habits || [];
    const goals = data.goals || [];

    setText("habitCount", habits.length);
    setText("goalCount", goals.length);

    setText("totalXP", stats.xp ?? 0);
    setText("efficiency", `${stats.percentage ?? 0}%`);

    setText("weeklyCompleted", stats.completed_week ?? 0);
    setText("weeklyEfficiency", `${stats.percentage ?? 0}%`);

    renderDashboardHabits(habits);
    renderDashboardGoals(goals);

    const name = data.user?.first_name || data.user?.name;

    if (name) {
        setText("welcomeName", name);
    }
}

function renderDashboardHabits(habits) {
    const container = getElement("dashboardHabits");
    if (!container) return;

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет привычек</p>
                <span>Добавь первую привычку!</span>
            </div>
        `;
        return;
    }

    container.innerHTML = habits.slice(0, 5).map(habit => `
        <div class="habit-item ${habit.done ? "completed" : ""}">
            <div class="habit-info">
                <h3>${escapeHTML(habit.name)}</h3>
                <p>${escapeHTML(habit.description || "")}</p>
            </div>

            <button
                class="habit-check ${habit.done ? "checked" : ""}"
                onclick="toggleHabit(${Number(habit.id)})"
            >
                ${habit.done ? "✓" : "○"}
            </button>
        </div>
    `).join("");
}

function renderDashboardGoals(goals) {
    const container = getElement("dashboardGoals");
    if (!container) return;

    if (!goals.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет целей</p>
                <span>Поставь первую цель!</span>
            </div>
        `;
        return;
    }

    container.innerHTML = goals.slice(0, 3).map(goal => {
        const progress = Math.max(0, Math.min(100, Number(goal.progress || 0)));

        return `
            <div class="goal-item">
                <div class="goal-info">
                    <h3>${escapeHTML(goal.title || goal.name)}</h3>
                    <span>${progress}%</span>
                </div>

                <div class="progress-bar">
                    <div class="progress-fill" style="width:${progress}%"></div>
                </div>
            </div>
        `;
    }).join("");
}

// ==========================================
// 6. ПРИВЫЧКИ
// ==========================================

function renderHabits(habits) {
    const container = getElement("allHabits");
    if (!container) return;

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Нет привычек</h3>
                <p>Создай свою первую привычку.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = habits.map(habit => `
        <div class="habit-item ${habit.done ? "completed" : ""}">
            <div class="habit-info">
                <h3>${escapeHTML(habit.name)}</h3>
                <p>${escapeHTML(habit.description || "")}</p>
                <span>🔥 Серия: ${Number(habit.streak || 0)} дней</span>
            </div>

            <div class="habit-actions">
                <button
                    class="habit-check ${habit.done ? "checked" : ""}"
                    onclick="toggleHabit(${Number(habit.id)})"
                >
                    ${habit.done ? "✓" : "○"}
                </button>

                <button
                    class="delete-button"
                    onclick="deleteHabit(${Number(habit.id)})"
                >
                    ×
                </button>
            </div>
        </div>
    `).join("");
}

async function toggleHabit(habitId) {
    try {
        const result = await apiRequest(
            `/habits/${habitId}/toggle`,
            { method: "POST" }
        );

        vibrate("medium");

        toast(
            result.completed ? "Привычка выполнена! +XP" : "Отметка отменена"
        );

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

async function deleteHabit(habitId) {
    if (!confirm("Удалить эту привычку?")) return;

    try {
        await apiRequest(`/habits/${habitId}`, {
            method: "DELETE"
        });

        toast("Привычка удалена");
        vibrate();

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 7. СОЗДАНИЕ ПРИВЫЧКИ
// ==========================================

async function addHabit(event) {
    event?.preventDefault();

    const form = getElement("habitForm");
    if (!form) return;

    const inputs = form.querySelectorAll("input, textarea");

    const name = inputs[0]?.value.trim();
    const description = inputs[1]?.value.trim() || "";

    if (!name || name.length < 2) {
        toast("Название должно содержать минимум 2 символа", "error");
        return;
    }

    try {
        await apiRequest("/habits", {
            method: "POST",
            body: JSON.stringify({ name, description })
        });

        form.reset();
        closeModal("habitModal");

        toast("Привычка создана!");
        vibrate("medium");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 8. ЦЕЛИ
// ==========================================

function renderGoals(goals) {
    const container = getElement("allGoals");
    if (!container) return;

    if (!goals.length) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Нет целей</h3>
                <p>Добавь цель и начни двигаться к ней!</p>
            </div>
        `;
        return;
    }

    container.innerHTML = goals.map(goal => {
        const progress = Math.max(0, Math.min(100, Number(goal.progress || 0)));

        return `
            <div class="goal-item">
                <div class="goal-info">
                    <h3>${escapeHTML(goal.title || goal.name)}</h3>
                    <p>${escapeHTML(goal.description || "")}</p>

                    ${goal.deadline
                        ? `<span>📅 ${escapeHTML(goal.deadline)}</span>`
                        : ""}
                </div>

                <div class="goal-progress">
                    <div class="goal-progress-header">
                        <span>Прогресс</span>
                        <strong>${progress}%</strong>
                    </div>

                    <div class="progress-bar">
                        <div class="progress-fill" style="width:${progress}%"></div>
                    </div>

                    <input
                        type="range"
                        min="0"
                        max="100"
                        value="${progress}"
                        onchange="updateGoal(${Number(goal.id)}, this.value)"
                    >
                </div>

                <button
                    class="delete-button"
                    onclick="deleteGoal(${Number(goal.id)})"
                >
                    ×
                </button>
            </div>
        `;
    }).join("");
}

// ==========================================
// 9. СОЗДАНИЕ ЦЕЛИ
// ==========================================

async function addGoal(event) {
    event?.preventDefault();

    const form = getElement("goalForm");
    if (!form) return;

    const inputs = form.querySelectorAll("input, textarea");

    const title = inputs[0]?.value.trim();
    const description = inputs[1]?.value.trim() || "";
    const deadline = form.querySelector('input[type="date"]')?.value || null;

    if (!title || title.length < 2) {
        toast("Название цели должно содержать минимум 2 символа", "error");
        return;
    }

    try {
        await apiRequest("/goals", {
            method: "POST",
            body: JSON.stringify({ title, description, deadline })
        });

        form.reset();
        closeModal("goalModal");

        toast("Цель создана!");
        vibrate("medium");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 10. ПРОГРЕСС ЦЕЛЕЙ
// ==========================================

async function updateGoal(goalId, progress) {
    try {
        await apiRequest(`/goals/${goalId}`, {
            method: "PATCH",
            body: JSON.stringify({
                progress: Number(progress)
            })
        });

        toast("Прогресс обновлён");
        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

async function deleteGoal(goalId) {
    if (!confirm("Удалить эту цель?")) return;

    try {
        await apiRequest(`/goals/${goalId}`, {
            method: "DELETE"
        });

        toast("Цель удалена");
        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 11. НЕДЕЛЬНЫЙ ТРЕКЕР
// ==========================================

function renderWeek(week) {
    const container = getElement("weekTable");
    if (!container) return;

    const habits = Array.isArray(week) ? week : (week.habits || []);
    const days = week.days || [];

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет данных за неделю</p>
            </div>
        `;
        return;
    }

    if (days.length) {
        container.innerHTML = `
            <div class="week-table">
                <div class="week-row week-header">
                    <div>Привычка</div>
                    ${days.map(day => `
                        <div>${escapeHTML(day.label || day.name || day.date || "")}</div>
                    `).join("")}
                </div>

                ${habits.map(habit => `
                    <div class="week-row">
                        <div>${escapeHTML(habit.name)}</div>

                        ${(habit.days || []).map(done => `
                            <div class="week-cell ${done ? "completed" : ""}">
                                ${done ? "✓" : "·"}
                            </div>
                        `).join("")}
                    </div>
                `).join("")}
            </div>
        `;
    } else {
        container.innerHTML = habits.map(habit => `
            <div class="week-row">
                <strong>${escapeHTML(habit.name)}</strong>
                <span>${Number(habit.completed || 0)} выполнено</span>
            </div>
        `).join("");
    }
}

// ==========================================
// 12. КАЛЕНДАРЬ
// ==========================================

function renderCalendar(week) {
    const container = getElement("calendarContent");
    if (!container) return;

    const habits = Array.isArray(week) ? week : (week.habits || []);
    const days = week.days || [];

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Добавь привычки, чтобы увидеть календарь.</p>
            </div>
        `;
        return;
    }

    if (days.length) {
        setText("calendarRange", "Текущая неделя");

        container.innerHTML = `
            <div class="calendar-grid">
                <div class="calendar-row calendar-heading">
                    <div>Привычка</div>

                    ${days.map(day => `
                        <div>${escapeHTML(day.label || day.name || day.date || "")}</div>
                    `).join("")}
                </div>

                ${habits.map(habit => `
                    <div class="calendar-row">
                        <div>${escapeHTML(habit.name)}</div>

                        ${(habit.days || []).map(done => `
                            <div class="calendar-day ${done ? "completed" : ""}">
                                ${done ? "✓" : ""}
                            </div>
                        `).join("")}
                    </div>
                `).join("")}
            </div>
        `;

        return;
    }

    container.innerHTML = `
        <div class="empty-state">
            <p>Данные календаря пока недоступны.</p>
        </div>
    `;
}

// ==========================================
// 13. СТАТИСТИКА И УРОВНИ
// ==========================================

function renderStats(stats) {
    setText("analyticsLevel", stats.level ?? 1);
    setText("levelNumber", stats.level ?? 1);

    setText("xpText", `${stats.xp ?? 0} XP`);
    setText("profileXP", stats.xp ?? 0);

    const currentXP = Number(stats.xp || 0);
    const nextLevel = Number(stats.next_level || 100);

    const progress = nextLevel > 0
        ? Math.min(100, (currentXP / nextLevel) * 100)
        : 0;

    const progressElement = getElement("levelProgress");

    if (progressElement) {
        progressElement.style.width = `${progress}%`;
    }

    renderChart(stats.history || []);
}

function renderChart(history) {
    const canvas = getElement("activityChart");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.clientWidth || 600;
    const height = 220;
    const pixelRatio = window.devicePixelRatio || 1;

    canvas.width = width * pixelRatio;
    canvas.height = height * pixelRatio;

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const values = history.map(item =>
        typeof item === "number"
            ? item
            : Number(item.completed || item.count || item.value || 0)
    );

    ctx.clearRect(0, 0, width, height);

    if (!values.length) {
        ctx.fillStyle = "#999";
        ctx.font = "14px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Пока нет статистики", width / 2, height / 2);
        return;
    }

    const max = Math.max(...values, 1);
    const padding = 25;
    const chartHeight = height - padding * 2;
    const chartWidth = width - padding * 2;
    const step = chartWidth / Math.max(values.length - 1, 1);

    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;

    for (let i = 0; i < 4; i++) {
        const y = padding + (chartHeight / 3) * i;

        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
    }

    ctx.beginPath();

    values.forEach((value, index) => {
        const x = padding + index * step;
        const y = height - padding - (value / max) * chartHeight;

        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });

    ctx.strokeStyle = "#9b7cff";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();

    values.forEach((value, index) => {
        const x = padding + index * step;
        const y = height - padding - (value / max) * chartHeight;

        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#b9a2ff";
        ctx.fill();
    });
}

// ==========================================
// 14. ДОСТИЖЕНИЯ
// ==========================================

function renderAchievements(achievements) {
    const container = getElement("achievementList");
    if (!container) return;

    if (!achievements.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Достижений пока нет.</p>
                <span>Продолжай выполнять привычки!</span>
            </div>
        `;
        return;
    }

    container.innerHTML = achievements.map(achievement => `
        <div class="achievement-item">
            <div class="achievement-icon">🏆</div>

            <div class="achievement-info">
                <h3>${escapeHTML(achievement.title)}</h3>
                <p>${escapeHTML(achievement.description || "")}</p>
            </div>
        </div>
    `).join("");
}

// ==========================================
// 15. ОБНОВЛЕНИЕ СТРАНИЦ
// ==========================================

function renderPage(pageName, data) {
    if (!data) return;

    switch (pageName) {
        case "dashboard":
            renderDashboard(data);
            break;

        case "habits":
            renderHabits(data.habits || []);
            break;

        case "goals":
            renderGoals(data.goals || []);
            break;

        case "calendar":
            renderCalendar(data.week || {});
            break;

        case "statistics":
            renderStats(data.stats || {});
            break;

        case "achievements":
            renderAchievements(data.achievements || []);
            break;
    }
}

// ==========================================
// 16. МОДАЛЬНЫЕ ОКНА
// ==========================================

function openModal(modalId) {
    const modal = getElement(modalId);

    if (modal) {
        modal.classList.add("active");
        modal.style.display = "flex";
    }
}

function closeModal(modalId) {
    const modal = getElement(modalId);

    if (modal) {
        modal.classList.remove("active");
        modal.style.display = "none";
    }
}

document.addEventListener("click", event => {
    if (event.target.classList.contains("modal")) {
        event.target.classList.remove("active");
        event.target.style.display = "none";
    }

    const closeButton = event.target.closest("[data-close-modal]");

    if (closeButton) {
        closeModal(closeButton.dataset.closeModal);
    }
});

// ==========================================
// 17. ФОРМЫ
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    const habitForm = getElement("habitForm");
    const goalForm = getElement("goalForm");

    habitForm?.addEventListener("submit", addHabit);
    goalForm?.addEventListener("submit", addGoal);
});

// ==========================================
// 18. TELEGRAM MINI APP
// ==========================================

async function initializeApp() {
    if (isInitialized) return;

    try {
        if (!window.Telegram?.WebApp) {
            await new Promise((resolve, reject) => {
                const script = document.createElement("script");

                script.src = "https://telegram.org/js/telegram-web-app.js";
                script.onload = resolve;
                script.onerror = reject;

                document.head.appendChild(script);
            });
        }

        const telegram = window.Telegram?.WebApp;

        if (!telegram || !telegram.initData) {
            toast("Открой HabitTracker через Telegram.", "error");
            return;
        }

        telegram.ready();
        telegram.expand();

        telegramInitData = telegram.initData;

        if (telegram.themeParams) {
            document.documentElement.style.setProperty(
                "--tg-bg-color",
                telegram.themeParams.bg_color || "#111111"
            );

            document.documentElement.style.setProperty(
                "--tg-text-color",
                telegram.themeParams.text_color || "#ffffff"
            );
        }

        await loadDashboard();

        isInitialized = true;

        if (refreshTimer) {
            clearInterval(refreshTimer);
        }

        refreshTimer = setInterval(() => {
            if (!document.hidden && telegramInitData) {
                loadDashboard(false).catch(console.error);
            }
        }, 30000);

        console.log("HabitTracker запущен!");

    } catch (error) {
        console.error("Initialization error:", error);
        toast(error.message || "Не удалось подключить HabitTracker.", "error");
    }
}

// ==========================================
// 19. СОБЫТИЯ TELEGRAM
// ==========================================

document.addEventListener("visibilitychange", () => {
    if (!document.hidden && isInitialized) {
        loadDashboard(false).catch(console.error);
    }
});

if (tg) {
    tg.BackButton?.onClick(() => {
        showPage("dashboard");
        tg.BackButton.hide();
    });
}

// ==========================================
// 20. ЗАПУСК
// ==========================================

initializeApp();
