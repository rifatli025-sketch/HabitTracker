
const API = "/api";

let USER_ID = localStorage.getItem("habit_user_id");

if (!USER_ID) {
    USER_ID = prompt("Введи свой Telegram ID:");
    if (USER_ID && /^\d+$/.test(USER_ID)) {
        localStorage.setItem("habit_user_id", USER_ID);
    }
}

let dashboardData = null;

const $ = id => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function apiRequest(endpoint, options = {}) {
    if (!USER_ID || !/^\d+$/.test(USER_ID)) {
        throw new Error("Неверный Telegram ID. Обнови страницу.");
    }

    const separator = endpoint.includes("?") ? "&" : "?";
    const url = `${API}${endpoint}${separator}user_id=${USER_ID}`;

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Ошибка сервера");
    }

    return data;
}

function toast(message) {
    const container = $("toastContainer");
    const item = document.createElement("div");

    item.className = "toast";
    item.textContent = message;

    container.appendChild(item);

    setTimeout(() => item.remove(), 3000);
}

function openModal(id) {
    $(id).classList.add("open");
}

function closeModal(id) {
    $(id).classList.remove("open");
}

document.querySelectorAll(".modal-overlay").forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            modal.classList.remove("open");
        }
    });
});

function showPage(page) {
    document.querySelectorAll(".page").forEach(item => {
        item.classList.remove("active");
    });

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
    });

    const target = $(page);

    if (!target) return;

    target.classList.add("active");

    const nav = document.querySelector(
        `.nav-item[data-page="${page}"]`
    );

    if (nav) nav.classList.add("active");

    const titles = {
        dashboard: ["Добро пожаловать 👋", "OVERVIEW"],
        habits: ["Мои привычки 🔥", "HABITS"],
        goals: ["Мои цели 🎯", "GOALS"],
        calendar: ["Календарь 📅", "CALENDAR"],
        statistics: ["Твоя аналитика 📊", "ANALYTICS"],
        achievements: ["Достижения 🏆", "ACHIEVEMENTS"]
    };

    $("pageTitle").textContent = titles[page][0];
    $("pageName").textContent = titles[page][1];

    window.scrollTo({ top: 0, behavior: "smooth" });

    if (dashboardData) renderPage(page);
}

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

function renderStats(stats) {
    $("habitCount").textContent = stats.habits_count;
    $("goalCount").textContent = stats.goals_count;
    $("totalXP").textContent = stats.xp;
    $("efficiency").textContent = stats.percentage + "%";

    $("weeklyCompleted").textContent = stats.completed_week;
    $("weeklyEfficiency").textContent = stats.percentage + "%";
    $("analyticsLevel").textContent = stats.level;

    $("levelNumber").textContent = stats.level;
    $("profileXP").textContent = "Уровень " + stats.level;

    const progress = stats.xp % 100;

    $("levelProgress").style.width = progress + "%";

    $("xpText").textContent =
        `${progress}/100 XP · До нового уровня ${stats.next_level} XP`;
}

function renderHabits(habits) {
    const container = $("allHabits");
    const preview = $("dashboardHabits");

    if (!habits.length) {
        container.innerHTML =
            '<div class="empty-state">🔥 Пока нет привычек. Создай первую!</div>';

        preview.innerHTML =
            '<div class="empty-state">Добавь свою первую привычку.</div>';

        return;
    }

    container.innerHTML = habits.map(habit => `
        <div class="item-card">
            <div class="item-top">
                <div class="item-icon">🔥</div>
                <span class="progress-info">
                    ${habit.done ? "Выполнено" : "На сегодня"}
                </span>
            </div>

            <h3>${escapeHTML(habit.name)}</h3>
            <p>${escapeHTML(habit.description || "Твоя ежедневная привычка.")}</p>

            <div class="item-actions">
                <button
                    class="action-button ${habit.done ? "done" : ""}"
                    onclick="toggleHabit(${habit.id})">
                    ${habit.done ? "✓ Выполнено" : "Отметить"}
                </button>

                <button class="delete-button"
                    onclick="deleteHabit(${habit.id})">✕</button>
            </div>
        </div>
    `).join("");

    preview.innerHTML = habits.slice(0, 5).map(habit => `
        <div class="habit-row">
            <span>${habit.done ? "✅" : "⬜"} ${escapeHTML(habit.name)}</span>
            <button onclick="toggleHabit(${habit.id})">
                ${habit.done ? "↶" : "+"}
            </button>
        </div>
    `).join("");
}

function renderGoals(goals) {
    const container = $("allGoals");
    const preview = $("dashboardGoals");

    if (!goals.length) {
        container.innerHTML =
            '<div class="empty-state">🎯 Создай свою первую цель!</div>';

        preview.innerHTML =
            '<div class="empty-state">Пока нет активных целей.</div>';

        return;
    }

    container.innerHTML = goals.map(goal => `
        <div class="item-card">
            <div class="item-top">
                <div class="item-icon">🎯</div>
                <span class="progress-info">${goal.progress}%</span>
            </div>

            <h3>${escapeHTML(goal.title)}</h3>
            <p>${escapeHTML(goal.description || "Твоя личная цель.")}</p>

            <div class="progress-track">
                <div class="progress-fill"
                    style="width:${goal.progress}%"></div>
            </div>

            <div class="progress-info">
                <span>Прогресс</span>
                <span>${goal.progress}/100%</span>
            </div>

            <div class="progress-info" style="margin-top:12px">
                <span>Дедлайн</span>
                <span>${escapeHTML(goal.deadline || "Не указан")}</span>
            </div>

            <div class="progress-controls">
                ${[0,25,50,75,100].map(value => `
                    <button onclick="updateGoal(${goal.id},${value})">
                        ${value}%
                    </button>
                `).join("")}
            </div>

            <div class="item-actions">
                <button class="delete-button"
                    onclick="deleteGoal(${goal.id})">Удалить цель</button>
            </div>
        </div>
    `).join("");

    preview.innerHTML = goals.slice(0, 4).map(goal => `
        <div class="goal-row">
            <span>🎯 ${escapeHTML(goal.title)}</span>
            <strong>${goal.progress}%</strong>
        </div>
    `).join("");
}

function renderWeek(week) {
    const table = $("weekTable");

    const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

    const header = `
        <thead>
            <tr>
                <th>Привычка</th>
                ${days.map(day => `<th>${day}</th>`).join("")}
            </tr>
        </thead>
    `;

    const body = week.length ? week.map(habit => `
        <tr>
            <td>${escapeHTML(habit.name)}</td>
            ${habit.days.map(day => `
                <td>
                    <span class="day-check ${day.done ? "done" : ""}">
                        ${day.done ? "✓" : "·"}
                    </span>
                </td>
            `).join("")}
        </tr>
    `).join("") : `
        <tr><td colspan="8">Добавь привычки, чтобы увидеть неделю.</td></tr>
    `;

    table.innerHTML = header + `<tbody>${body}</tbody>`;
}

function renderCalendar(week) {
    const container = $("calendarContent");

    const dates = week.length
        ? week[0].days
        : getCurrentWeek();

    const days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

    const dateStart = dates[0].date;
    const dateEnd = dates[6].date;

    $("calendarRange").textContent =
        `${dateStart} — ${dateEnd}`;

    const counts = dates.map(day => ({
        date: day.date,
        count: week.reduce((sum, habit) => {
            const item = habit.days.find(d => d.date === day.date);
            return sum + (item && item.done ? 1 : 0);
        }, 0)
    }));

    container.innerHTML = `
        <div class="calendar-grid">
            ${counts.map((day, index) => {
                const completed = day.count > 0;

                return `
                    <div class="calendar-day ${completed ? "active" : ""}">
                        <small>${days[index]}</small>
                        <strong>${day.date.slice(-2)}</strong>
                        <em>${day.count} выполнено</em>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

function getCurrentWeek() {
    const now = new Date();
    const monday = new Date(now);

    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));

    return Array.from({ length: 7 }, (_, i) => {
        const current = new Date(monday);
        current.setDate(monday.getDate() + i);

        return {
            date: [
                current.getFullYear(),
                String(current.getMonth() + 1).padStart(2, "0"),
                String(current.getDate()).padStart(2, "0")
            ].join("-"),
            done: false
        };
    });
}

function renderChart(stats) {
    const container = $("activityChart");
    const history = stats.history || [];

    const max = Math.max(
        1,
        ...history.map(item => item.completed)
    );

    container.innerHTML = history.map(item => {
        const date = new Date(item.date + "T12:00:00");

        const height = item.completed / max * 100;

        return `
            <div class="chart-column">
                <div class="chart-bar-wrap">
                    <div class="chart-bar"
                        title="${item.completed} выполнено"
                        style="height:${Math.max(3,height)}%">
                    </div>
                </div>
                <span>${item.completed}</span>
                <small>${date.toLocaleDateString("ru-RU", {
                    weekday: "short"
                })}</small>
            </div>
        `;
    }).join("");
}

function renderAchievements(items) {
    const container = $("achievementList");

    if (!items.length) {
        container.innerHTML = `
            <div class="empty-state">
                🏆 Здесь появятся твои награды.<br>
                Выполняй привычки и открывай достижения!
            </div>
        `;
        return;
    }

    container.innerHTML = items.map(item => `
        <div class="item-card">
            <div class="item-top">
                <div class="item-icon">🏆</div>
                <span class="progress-info">ОТКРЫТО</span>
            </div>
            <h3>${escapeHTML(item.title)}</h3>
            <p>${escapeHTML(item.description)}</p>
        </div>
    `).join("");
}

function renderPage(page) {
    if (!dashboardData) return;

    if (page === "habits") {
        renderHabits(dashboardData.habits);
    }

    if (page === "goals") {
        renderGoals(dashboardData.goals);
    }

    if (page === "calendar") {
        renderCalendar(dashboardData.week);
    }

    if (page === "statistics") {
        renderChart(dashboardData.stats);
    }

    if (page === "achievements") {
        renderAchievements(dashboardData.achievements);
    }
}

async function loadDashboard() {
    try {
        const data = await apiRequest("/dashboard");

        dashboardData = data;

        renderStats(data.stats);
        renderHabits(data.habits);
        renderGoals(data.goals);
        renderWeek(data.week);
        renderCalendar(data.week);
        renderChart(data.stats);
        renderAchievements(data.achievements);

    } catch (error) {
        toast(error.message);
    }
}

async function toggleHabit(id) {
    try {
        const result = await apiRequest(
            `/habits/${id}/toggle`,
            { method: "POST", body: "{}" }
        );

        toast(result.completed ? "🔥 +10 XP! Отлично!" : "Отметка отменена");

        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
}

async function deleteHabit(id) {
    if (!confirm("Удалить привычку и её историю?")) return;

    try {
        await apiRequest(`/habits/${id}`, {
            method: "DELETE"
        });

        toast("Привычка удалена");
        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
}

async function updateGoal(id, progress) {
    try {
        await apiRequest(`/goals/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ progress })
        });

        toast(progress === 100 ? "🏆 Цель достигнута!" : "Прогресс обновлён");

        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
}

async function deleteGoal(id) {
    if (!confirm("Удалить эту цель?")) return;

    try {
        await apiRequest(`/goals/${id}`, {
            method: "DELETE"
        });

        toast("Цель удалена");
        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
}

$("habitForm").addEventListener("submit", async event => {
    event.preventDefault();

    try {
        await apiRequest("/habits", {
            method: "POST",
            body: JSON.stringify({
                name: $("habitName").value.trim(),
                description: $("habitDescription").value.trim()
            })
        });

        $("habitForm").reset();
        closeModal("habitModal");

        toast("🔥 Новая привычка создана!");

        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
});

$("goalForm").addEventListener("submit", async event => {
    event.preventDefault();

    try {
        await apiRequest("/goals", {
            method: "POST",
            body: JSON.stringify({
                title: $("goalTitle").value.trim(),
                description: $("goalDescription").value.trim(),
                deadline: $("goalDeadline").value || null
            })
        });

        $("goalForm").reset();
        closeModal("goalModal");

        toast("🎯 Новая цель создана!");

        await loadDashboard();

    } catch (error) {
        toast(error.message);
    }
});

$("currentDate").textContent =
    new Date().toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });

loadDashboard();

setInterval(loadDashboard, 30000);
