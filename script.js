
const API = "/api";

let telegramInitData = "";
let dashboardData = null;
let isLoading = false;

const tg = window.Telegram?.WebApp;

// ==========================================
// 1. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ==========================================

const $ = id => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function setText(id, value) {
    const element = $(id);
    if (element) element.textContent = value ?? "";
}

function toast(message, type = "info") {
    const container = $("toastContainer");

    if (!container) {
        console.log(message);
        return;
    }

    const item = document.createElement("div");
    item.className = `toast ${type}`;
    item.textContent = message;

    container.appendChild(item);

    setTimeout(() => item.remove(), 3500);
}

function vibrate(type = "light") {
    try {
        tg?.HapticFeedback?.impactOccurred(type);
    } catch (error) {
        console.log(error);
    }
}

function formatDay(dateString) {
    const date = new Date(dateString + "T12:00:00");

    return date.toLocaleDateString("ru-RU", {
        weekday: "short"
    });
}

// ==========================================
// 2. API
// ==========================================

async function apiRequest(endpoint, options = {}) {
    if (!telegramInitData) {
        throw new Error("Открой приложение через Telegram.");
    }

    const headers = {
        "X-Telegram-Init-Data": telegramInitData,
        ...options.headers
    };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

    const response = await fetch(API + endpoint, {
        ...options,
        headers
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Сервер вернул некорректный ответ.");
    }

    if (!response.ok) {
        throw new Error(data.error || `Ошибка ${response.status}`);
    }

    return data;
}

// ==========================================
// 3. НАВИГАЦИЯ
// ==========================================

function showPage(pageName) {
    const pages = document.querySelectorAll(".page");

    pages.forEach(page => {
        page.classList.toggle("active", page.id === pageName);
    });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageName
        );
    });

    document.querySelectorAll("[data-page-link]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.pageLink === pageName
        );
    });

    if (dashboardData) {
        renderPage(pageName, dashboardData);
    }

    vibrate();

    if (tg?.BackButton) {
        if (pageName === "dashboard") {
            tg.BackButton.hide();
        } else {
            tg.BackButton.show();
        }
    }
}

document.addEventListener("click", event => {
    const button = event.target.closest("[data-page], [data-page-link]");

    if (!button) return;

    const pageName = button.dataset.page || button.dataset.pageLink;

    if (pageName) {
        showPage(pageName);
    }
});

// ==========================================
// 4. ЗАГРУЗКА ДАННЫХ
// ==========================================

async function loadDashboard(showError = true) {
    if (isLoading) return;

    isLoading = true;

    try {
        const data = await apiRequest("/dashboard");

        dashboardData = data;

        renderDashboard(data);
        renderHabits(data.habits || []);
        renderGoals(data.goals || []);
        renderWeek(data.week || []);
        renderCalendar(data.week || []);
        renderStats(data.stats || {});
        renderAchievements(data.achievements || []);

        return data;

    } catch (error) {
        console.error("Ошибка загрузки:", error);

        if (showError) {
            toast(error.message, "error");
        }

        throw error;

    } finally {
        isLoading = false;
    }
}

// ==========================================
// 5. ГЛАВНАЯ СТРАНИЦА
// ==========================================

function renderDashboard(data) {
    const habits = data.habits || [];
    const goals = data.goals || [];
    const stats = data.stats || {};

    setText("habitCount", habits.length);
    setText("goalCount", goals.length);
    setText("totalXP", stats.xp || 0);
    setText("efficiency", `${stats.percentage || 0}%`);

    setText("weeklyCompleted", stats.completed_week || 0);
    setText("weeklyEfficiency", `${stats.percentage || 0}%`);

    setText("analyticsLevel", stats.level || 1);

    renderDashboardHabits(habits);
    renderDashboardGoals(goals);

    const userName = data.user?.first_name || data.user?.name;

    if (userName) {
        setText("profileName", userName);
        setText("welcomeName", userName);
        setText("profileAvatar", userName[0].toUpperCase());
    }

    const today = new Date();

    setText(
        "currentDate",
        today.toLocaleDateString("ru-RU", {
            weekday: "long",
            day: "numeric",
            month: "long"
        })
    );

    const xp = Number(stats.xp || 0);
    const level = Number(stats.level || 1);
    const nextLevel = Number(stats.next_level || 100);

    setText("profileLevel", `Уровень ${level}`);
    setText("sidebarXP", `${xp} XP`);

    const progress = nextLevel > 0
        ? Math.min(100, ((xp % 100) / 100) * 100)
        : 0;

    const sidebarProgress = $("sidebarProgress");

    if (sidebarProgress) {
        sidebarProgress.style.width = `${progress}%`;
    }
}

// ==========================================
// 6. ПРИВЫЧКИ НА ГЛАВНОЙ
// ==========================================

function renderDashboardHabits(habits) {
    const container = $("dashboardHabits");
    if (!container) return;

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет привычек</p>
                <span>Создай свою первую привычку!</span>
            </div>
        `;
        return;
    }

    container.innerHTML = habits.slice(0, 5).map(habit => `
        <div class="habit-row">
            <div>
                <strong>${escapeHTML(habit.name)}</strong>
                <p>${escapeHTML(habit.description || "")}</p>
            </div>

            <button
                class="action-button"
                onclick="toggleHabit(${Number(habit.id)})"
            >
                ${habit.done ? "✓" : "○"}
            </button>
        </div>
    `).join("");
}

// ==========================================
// 7. ПРИВЫЧКИ
// ==========================================

function renderHabits(habits) {
    const container = $("allHabits");
    if (!container) return;

    setText("allHabitCount", habits.length);
    setText(
        "completedHabitCount",
        habits.filter(habit => Boolean(habit.done)).length
    );

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Пока нет привычек</h3>
                <p>Добавь первую привычку и начни свой путь!</p>
            </div>
        `;
        return;
    }

    container.innerHTML = habits.map(habit => `
        <div class="item-card habit-card">
            <div class="item-top">
                <div class="item-icon">✓</div>

                <div>
                    <h3>${escapeHTML(habit.name)}</h3>
                    <p>${escapeHTML(habit.description || "")}</p>
                </div>
            </div>

            <div class="item-actions">
                <button
                    class="action-button"
                    onclick="toggleHabit(${Number(habit.id)})"
                >
                    ${habit.done ? "✓ Выполнено" : "Отметить"}
                </button>

                <button
                    class="delete-button"
                    onclick="deleteHabit(${Number(habit.id)})"
                >
                    Удалить
                </button>
            </div>
        </div>
    `).join("");
}

async function toggleHabit(id) {
    try {
        const result = await apiRequest(`/habits/${id}/toggle`, {
            method: "POST"
        });

        toast(
            result.completed
                ? "Привычка выполнена! +XP"
                : "Отметка отменена"
        );

        vibrate("medium");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

async function deleteHabit(id) {
    if (!confirm("Удалить привычку?")) return;

    try {
        await apiRequest(`/habits/${id}`, {
            method: "DELETE"
        });

        toast("Привычка удалена");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 8. СОЗДАНИЕ ПРИВЫЧКИ
// ==========================================

async function addHabit(event) {
    event.preventDefault();

    const name = $("habitName")?.value.trim();
    const description = $("habitDescription")?.value.trim() || "";

    if (!name || name.length < 2) {
        toast("Введите название привычки", "error");
        return;
    }

    const button = $("habitForm")?.querySelector(
        'button[type="submit"]'
    );

    if (button) button.disabled = true;

    try {
        await apiRequest("/habits", {
            method: "POST",
            body: JSON.stringify({
                name,
                description
            })
        });

        $("habitForm").reset();

        closeModal("habitModal");

        toast("Привычка успешно создана!");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");

    } finally {
        if (button) button.disabled = false;
    }
}

// ==========================================
// 9. ЦЕЛИ
// ==========================================

function renderDashboardGoals(goals) {
    const container = $("dashboardGoals");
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
        const progress = Math.max(
            0,
            Math.min(100, Number(goal.progress || 0))
        );

        return `
            <div class="goal-row">
                <div class="progress-info">
                    <strong>${escapeHTML(goal.title)}</strong>
                    <span>${progress}%</span>
                </div>

                <div class="progress-track">
                    <div
                        class="progress-fill"
                        style="width:${progress}%"
                    ></div>
                </div>
            </div>
        `;
    }).join("");
}

function renderGoals(goals) {
    const container = $("allGoals");
    if (!container) return;

    if (!goals.length) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>Нет целей</h3>
                <p>Добавь цель, которую хочешь достичь.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = goals.map(goal => {
        const progress = Math.max(
            0,
            Math.min(100, Number(goal.progress || 0))
        );

        return `
            <div class="item-card goal-card">
                <div class="item-top">
                    <div class="item-icon">◎</div>

                    <div>
                        <h3>${escapeHTML(goal.title)}</h3>
                        <p>${escapeHTML(goal.description || "")}</p>

                        ${
                            goal.deadline
                                ? `<small>Дедлайн: ${escapeHTML(goal.deadline)}</small>`
                                : ""
                        }
                    </div>
                </div>

                <div class="progress-info">
                    <span>Прогресс</span>
                    <strong>${progress}%</strong>
                </div>

                <div class="progress-track">
                    <div
                        class="progress-fill"
                        style="width:${progress}%"
                    ></div>
                </div>

                <div class="progress-controls">
                    <input
                        type="range"
                        min="0"
                        max="100"
                        value="${progress}"
                        onchange="updateGoal(${Number(goal.id)}, this.value)"
                    >
                </div>

                <div class="item-actions">
                    <button
                        class="delete-button"
                        onclick="deleteGoal(${Number(goal.id)})"
                    >
                        Удалить цель
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

// ==========================================
// 10. СОЗДАНИЕ ЦЕЛИ
// ==========================================

async function addGoal(event) {
    event.preventDefault();

    const title = $("goalTitle")?.value.trim();
    const description = $("goalDescription")?.value.trim() || "";
    const deadline = $("goalDeadline")?.value || null;

    if (!title || title.length < 2) {
        toast("Введите название цели", "error");
        return;
    }

    const button = $("goalForm")?.querySelector(
        'button[type="submit"]'
    );

    if (button) button.disabled = true;

    try {
        await apiRequest("/goals", {
            method: "POST",
            body: JSON.stringify({
                title,
                description,
                deadline
            })
        });

        $("goalForm").reset();

        closeModal("goalModal");

        toast("Цель успешно создана!");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");

    } finally {
        if (button) button.disabled = false;
    }
}

async function updateGoal(id, progress) {
    try {
        await apiRequest(`/goals/${id}`, {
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

async function deleteGoal(id) {
    if (!confirm("Удалить эту цель?")) return;

    try {
        await apiRequest(`/goals/${id}`, {
            method: "DELETE"
        });

        toast("Цель удалена");

        await loadDashboard(false);

    } catch (error) {
        toast(error.message, "error");
    }
}

// ==========================================
// 11. НЕДЕЛЬНАЯ ТАБЛИЦА
// ==========================================

function renderWeek(week) {
    const table = $("weekTable");
    if (!table) return;

    const habits = Array.isArray(week)
        ? week
        : (week.habits || []);

    // Если HTML содержит настоящую таблицу
    if (table.tagName === "TABLE") {
        let thead = table.querySelector("thead");
        let tbody = table.querySelector("tbody");

        if (!thead) {
            thead = document.createElement("thead");
            table.prepend(thead);
        }

        if (!tbody) {
            tbody = document.createElement("tbody");
            table.appendChild(tbody);
        }

        const dates = habits.length
            ? habits[0].days || []
            : [];

        thead.innerHTML = `
            <tr>
                <th>Привычка</th>
                ${dates.map(day => `
                    <th>
                        ${escapeHTML(formatDay(day.date))}
                    </th>
                `).join("")}
            </tr>
        `;

        if (!habits.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8">Добавь привычки, чтобы увидеть неделю.</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = habits.map(habit => `
            <tr>
                <td>${escapeHTML(habit.name)}</td>

                ${(habit.days || []).map(day => `
                    <td class="${day.done ? "completed" : ""}">
                        ${day.done ? "✓" : "·"}
                    </td>
                `).join("")}
            </tr>
        `).join("");

        return;
    }

    // Запасной вариант, если в HTML вместо таблицы div
    table.innerHTML = `
        <div class="week-table">
            ${habits.map(habit => `
                <div class="week-row">
                    <strong>${escapeHTML(habit.name)}</strong>

                    ${(habit.days || []).map(day => `
                        <span class="week-cell ${day.done ? "completed" : ""}">
                            ${day.done ? "✓" : "·"}
                        </span>
                    `).join("")}
                </div>
            `).join("")}
        </div>
    `;
}

// ==========================================
// 12. КАЛЕНДАРЬ
// ==========================================

function renderCalendar(week) {
    const container = $("calendarContent");
    if (!container) return;

    const habits = Array.isArray(week)
        ? week
        : (week.habits || []);

    setText("calendarRange", "Текущая неделя");

    if (!habits.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Добавь привычки, чтобы увидеть календарь.</p>
            </div>
        `;
        return;
    }

    const dates = habits[0].days || [];

    container.innerHTML = `
        <div class="calendar-grid">
            ${dates.map((day, index) => {
                const completed = habits.filter(
                    habit => habit.days?.[index]?.done
                ).length;

                return `
                    <div class="calendar-day">
                        <strong>${escapeHTML(formatDay(day.date))}</strong>
                        <span>${escapeHTML(day.date)}</span>
                        <div>${completed} / ${habits.length}</div>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

// ==========================================
// 13. СТАТИСТИКА И ГРАФИК
// ==========================================

function renderStats(stats) {
    setText("analyticsLevel", stats.level || 1);

    setText("weeklyCompleted", stats.completed_week || 0);
    setText("weeklyEfficiency", `${stats.percentage || 0}%`);

    setText("totalXP", stats.xp || 0);

    const history = stats.history || [];

    renderChart(history);
}

function renderChart(history) {
    const container = $("activityChart");
    if (!container) return;

    if (!history.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет статистики</p>
            </div>
        `;
        return;
    }

    const max = Math.max(
        ...history.map(item => Number(item.completed || 0)),
        1
    );

    container.innerHTML = `
        <div class="chart-columns">
            ${history.map(item => {
                const value = Number(item.completed || 0);
                const height = Math.max(5, value / max * 100);

                return `
                    <div class="chart-column">
                        <span>${value}</span>

                        <div class="chart-bar-wrap">
                            <div
                                class="chart-bar"
                                style="height:${height}%"
                            ></div>
                        </div>

                        <small>
                            ${escapeHTML(
                                new Date(item.date + "T12:00:00")
                                    .toLocaleDateString("ru-RU", {
                                        weekday: "short"
                                    })
                            )}
                        </small>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

// ==========================================
// 14. ДОСТИЖЕНИЯ
// ==========================================

function renderAchievements(achievements) {
    const container = $("achievementList");
    if (!container) return;

    if (!achievements.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>Пока нет достижений.</p>
                <span>Выполняй привычки и получай награды!</span>
            </div>
        `;
        return;
    }

    container.innerHTML = achievements.map(item => `
        <div class="item-card achievement-card">
            <div class="item-icon">🏆</div>

            <div>
                <h3>${escapeHTML(item.title)}</h3>
                <p>${escapeHTML(item.description || "")}</p>
            </div>
        </div>
    `).join("");
}

// ==========================================
// 15. ОБНОВЛЕНИЕ СТРАНИЦ
// ==========================================

function renderPage(pageName, data) {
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
            renderCalendar(data.week || []);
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

function openModal(id) {
    const modal = $(id);

    if (modal) {
        modal.classList.add("open");
    }
}

function closeModal(id) {
    const modal = $(id);

    if (modal) {
        modal.classList.remove("open");
    }
}

document.addEventListener("click", event => {
    const closeButton = event.target.closest("[data-close-modal]");

    if (closeButton) {
        closeModal(closeButton.dataset.closeModal);
    }

    if (
        event.target.classList.contains("modal-overlay")
    ) {
        event.target.classList.remove("open");
    }
});

// ==========================================
// 17. ПОДКЛЮЧЕНИЕ КНОПОК И ФОРМ
// ==========================================

function setupEvents() {
    $("openHabitModal")?.addEventListener("click", () => {
        openModal("habitModal");
    });

    $("openGoalModal")?.addEventListener("click", () => {
        openModal("goalModal");
    });

    $("habitForm")?.addEventListener("submit", addHabit);
    $("goalForm")?.addEventListener("submit", addGoal);
}

// ==========================================
// 18. TELEGRAM
// ==========================================

async function initializeApp() {
    try {
        if (!window.Telegram?.WebApp) {
            toast("Telegram WebApp не загружен.", "error");
            return;
        }

        const telegram = window.Telegram.WebApp;

        telegram.ready();
        telegram.expand();

        telegramInitData = telegram.initData;

        if (!telegramInitData) {
            toast("Открой приложение через Telegram.", "error");
            return;
        }

        setupEvents();

        await loadDashboard();

        showPage("dashboard");

        setInterval(() => {
            if (!document.hidden) {
                loadDashboard(false).catch(console.error);
            }
        }, 30000);

        console.log("HabitTracker PRO успешно запущен!");

    } catch (error) {
        console.error(error);
        toast(error.message || "Ошибка запуска приложения.", "error");
    }
}

// ==========================================
// 19. TELEGRAM BACK BUTTON
// ==========================================

if (tg?.BackButton) {
    tg.BackButton.onClick(() => {
        showPage("dashboard");
    });
}

// ==========================================
// 20. ЗАПУСК
// ==========================================

document.addEventListener("DOMContentLoaded", initializeApp);
