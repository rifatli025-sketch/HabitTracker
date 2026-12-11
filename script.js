const tg = window.Telegram.WebApp;

tg.ready();
tg.expand();

const userId = tg.initDataUnsafe?.user?.id;

function addItem(inputId, containerId, type) {
    const input = document.getElementById(inputId);
    const container = document.getElementById(containerId);

    const name = input.value.trim();

    if (!name) return;

    const item = document.createElement("div");
    item.className = "item";
    item.textContent = "🔹 " + name;

    container.appendChild(item);
    input.value = "";
}

function addHabit() {
    addItem("habitInput", "habits", "habit");
}

function addGoal() {
    addItem("goalInput", "goals", "goal");
}