(() => {
    "use strict";

    const STORAGE_KEY = "personalHub_complete_v1";
    const $ = id => document.getElementById(id);

    const today = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };

    const createId = () => crypto.randomUUID();

    const emptyData = () => ({
        theme: "pink",
        tasks: [],
        reminders: [],
        customSections: [],
        nutrition: {},
        goals: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
        water: {},
        trainings: [],
        weekdays: [],
        measurements: []
    });

    let data;

    try {
        data = { ...emptyData(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
    } catch {
        data = emptyData();
    }

    let selectedDate = today();
    let calendarDate = new Date();
    let currentCustomId = null;
    let modalAction = null;

    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatDate(date) {
        return new Date(date + "T12:00:00").toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    function showToast(message) {
        const toast = $("toast");
        toast.textContent = message;
        toast.classList.add("show");

        setTimeout(() => {
            toast.classList.remove("show");
        }, 2200);
    }

    function getFoodForDay(date = selectedDate) {
        if (!data.nutrition[date]) {
            data.nutrition[date] = [];
        }

        return data.nutrition[date];
    }

    // НАВИГАЦИЯ

    function showPage(name) {
        document.querySelectorAll(".page").forEach(page => {
            page.classList.remove("active");
        });

        const target = $("page-" + name);

        if (target) {
            target.classList.add("active");
        }

        document.querySelectorAll(".tab").forEach(tab => {
            tab.classList.toggle("active", tab.dataset.page === name);
        });
    }

    function showBodyPanel(name) {
        document.querySelectorAll(".subtab").forEach(tab => {
            tab.classList.toggle("active", tab.dataset.body === name);
        });

        document.querySelectorAll(".body-panel").forEach(panel => {
            panel.classList.toggle("active", panel.id === "body-" + name);
        });
    }

    document.querySelectorAll(".tab").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.page);
        });
    });

    document.querySelectorAll(".subtab").forEach(button => {
        button.addEventListener("click", () => {
            showBodyPanel(button.dataset.body);
        });
    });

    $("todayLabel").textContent = new Date().toLocaleDateString("ru-RU", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    // ТЕМЫ

    document.documentElement.dataset.theme = data.theme;

    document.querySelectorAll(".theme-choice").forEach(button => {
        button.classList.toggle("selected", button.dataset.theme === data.theme);

        button.addEventListener("click", () => {
            data.theme = button.dataset.theme;
            document.documentElement.dataset.theme = data.theme;

            document.querySelectorAll(".theme-choice").forEach(item => {
                item.classList.toggle("selected", item === button);
            });

            save();
            showToast("Тема изменена");
        });
    });

    // КАЛЕНДАРЬ

    function renderCalendar() {
        const year = calendarDate.getFullYear();
        const month = calendarDate.getMonth();

        $("monthTitle").textContent = calendarDate.toLocaleDateString("ru-RU", {
            month: "long",
            year: "numeric"
        });

        const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const taskDays = new Set(data.tasks.map(task => task.date));

        let html = "";

        for (let i = 0; i < firstDay; i++) {
            html += '<span class="calendar-day empty"></span>';
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

            const classes = [
                "calendar-day",
                date === today() ? "today" : "",
                date === selectedDate ? "selected" : "",
                taskDays.has(date) ? "has-task" : ""
            ].filter(Boolean).join(" ");

            html += `<button class="${classes}" data-date="${date}">${day}</button>`;
        }

        $("calendarGrid").innerHTML = html;

        document.querySelectorAll(".calendar-day[data-date]").forEach(button => {
            button.addEventListener("click", () => {
                selectedDate = button.dataset.date;
                renderCalendar();
                renderTasks();
                nutritionRender();
            });
        });

        $("selectedDateTitle").textContent = "Задачи · " + formatDate(selectedDate);
    }

    $("prevMonth").addEventListener("click", () => {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
        renderCalendar();
    });

    $("nextMonth").addEventListener("click", () => {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
        renderCalendar();
    });

    // ЗАДАЧИ

    function renderTasks() {
        const tasks = data.tasks.filter(task => task.date === selectedDate);

        if (!tasks.length) {
            $("taskList").innerHTML = '<div class="empty-state">На этот день пока ничего не запланировано ✨</div>';
            return;
        }

        $("taskList").innerHTML = tasks.map(task => `
            <div class="task-item">
                <input
                    class="task-check"
                    type="checkbox"
                    data-task="${task.id}"
                    ${task.done ? "checked" : ""}
                >

                <div class="task-main">
                    <div class="task-title ${task.done ? "done" : ""}">
                        ${escapeHTML(task.title)}
                    </div>

                    <div class="task-meta">
                        ${escapeHTML(task.time || "Без времени")}
                        ${task.category ? " · " + escapeHTML(task.category) : ""}
                        ${task.description ? " · " + escapeHTML(task.description) : ""}
                    </div>
                </div>

                <button class="delete-btn" data-delete-task="${task.id}">×</button>
            </div>
        `).join("");

        document.querySelectorAll("[data-task]").forEach(checkbox => {
            checkbox.addEventListener("change", () => {
                const task = data.tasks.find(item => item.id === checkbox.dataset.task);

                if (task) {
                    task.done = checkbox.checked;
                }

                save();
                renderTasks();
            });
        });

        document.querySelectorAll("[data-delete-task]").forEach(button => {
            button.addEventListener("click", () => {
                data.tasks = data.tasks.filter(task => task.id !== button.dataset.deleteTask);
                save();
                renderCalendar();
                renderTasks();
            });
        });
    }

    // МОДАЛЬНЫЕ ОКНА

    function openModal(title, fields, onSave, eyebrow = "НОВОЕ") {
        $("modalTitle").textContent = title;
        $("modalEyebrow").textContent = eyebrow;
        $("modalFields").innerHTML = fields;

        modalAction = onSave;
        $("modal").showModal();
    }

    $("modalForm").addEventListener("submit", event => {
        if (event.submitter && event.submitter.value === "cancel") {
            modalAction = null;
            return;
        }

        event.preventDefault();

        if (modalAction) {
            const result = modalAction();

            if (result !== false) {
                $("modal").close();
                modalAction = null;
            }
        }
    });

    // ДОБАВЛЕНИЕ ЗАДАЧИ

    $("addTaskBtn").addEventListener("click", () => {
        openModal(
            "Новое дело",
            `
                <label class="modal-field">
                    Название
                    <input class="modal-input" id="mTaskTitle" required placeholder="Что нужно сделать?">
                </label>

                <label class="modal-field">
                    Время
                    <input class="modal-input" id="mTaskTime" type="time">
                </label>

                <label class="modal-field">
                    Категория
                    <select class="modal-input" id="mTaskCat">
                        <option>Личное</option>
                        <option>Учёба</option>
                        <option>Работа</option>
                        <option>Покупки</option>
                    </select>
                </label>

                <label class="modal-field">
                    Описание
                    <input class="modal-input" id="mTaskDesc" placeholder="Необязательно">
                </label>
            `,
            () => {
                const title = $("mTaskTitle").value.trim();

                if (!title) return false;

                data.tasks.push({
                    id: createId(),
                    title,
                    date: selectedDate,
                    time: $("mTaskTime").value,
                    category: $("mTaskCat").value,
                    description: $("mTaskDesc").value,
                    done: false
                });

                save();
                renderCalendar();
                renderTasks();

                return true;
            }
        );
    });

    // ПИТАНИЕ

    function nutritionRender() {
        const items = getFoodForDay();

        const sum = key => items.reduce((total, item) => {
            return total + (Number(item[key]) || 0);
        }, 0);

        const kcal = sum("kcal");
        const protein = sum("protein");
        const fat = sum("fat");
        const carbs = sum("carbs");

        const goals = data.goals;

        $("kcalTotal").textContent = Math.round(kcal);
        $("proteinTotal").textContent = protein.toFixed(1) + " г";
        $("fatCarbTotal").textContent = fat.toFixed(1) + " / " + carbs.toFixed(1) + " г";

        $("kcalGoalLabel").textContent = goals.kcal
            ? `осталось ${Math.round(goals.kcal - kcal)} из ${goals.kcal}`
            : "цель не задана";

        $("proteinGoalLabel").textContent = goals.protein
            ? `осталось ${(goals.protein - protein).toFixed(1)} из ${goals.protein} г`
            : "цель не задана";

        $("goalKcal").value = goals.kcal || "";
        $("goalProtein").value = goals.protein || "";
        $("goalFat").value = goals.fat || "";
        $("goalCarbs").value = goals.carbs || "";

        $("waterTotal").textContent = (data.water[selectedDate] || 0) + " мл";

        if (!items.length) {
            $("foodLog").innerHTML = '<div class="empty-state">Пока нет записей о питании.</div>';
            return;
        }

        $("foodLog").innerHTML = items.map((item, index) => `
            <div class="log-item">
                <div class="task-main">
                    <div class="task-title">${escapeHTML(item.name)} · ${item.grams} г</div>
                    <div class="task-meta">
                        ${Math.round(item.kcal)} ккал ·
                        Б ${item.protein.toFixed(1)} ·
                        Ж ${item.fat.toFixed(1)} ·
                        У ${item.carbs.toFixed(1)}
                    </div>
                </div>

                <button class="delete-btn" data-food-del="${index}">×</button>
            </div>
        `).join("");

        document.querySelectorAll("[data-food-del]").forEach(button => {
            button.addEventListener("click", () => {
                items.splice(Number(button.dataset.foodDel), 1);
                save();
                nutritionRender();
            });
        });
    }

    $("saveGoals").addEventListener("click", () => {
        data.goals = {
            kcal: Math.max(0, Number($("goalKcal").value) || 0),
            protein: Math.max(0, Number($("goalProtein").value) || 0),
            fat: Math.max(0, Number($("goalFat").value) || 0),
            carbs: Math.max(0, Number($("goalCarbs").value) || 0)
        };

        save();
        nutritionRender();
        showToast("Цели сохранены");
    });

    $("addFoodBtn").addEventListener("click", () => {
        const name = $("foodName").value.trim();
        const grams = Number($("foodGrams").value);
        const kcal = Number($("foodKcal").value);
        const protein = Number($("foodProtein").value) || 0;
        const fat = Number($("foodFat").value) || 0;
        const carbs = Number($("foodCarbs").value) || 0;

        if (!name || grams <= 0 || !Number.isFinite(kcal) || kcal < 0) {
            showToast("Укажи название, граммы и калории");
            return;
        }

        getFoodForDay().push({
            name,
            grams,
            kcal: kcal * grams / 100,
            protein: protein * grams / 100,
            fat: fat * grams / 100,
            carbs: carbs * grams / 100
        });

        save();

        ["foodName", "foodKcal", "foodProtein", "foodFat", "foodCarbs"].forEach(id => {
            $(id).value = "";
        });

        nutritionRender();
        showToast("Добавлено в дневник");
    });

    // ПОИСК ПРОДУКТОВ

    async function searchFood() {
        const query = $("foodSearch").value.trim();

        if (!query) return;

        $("foodResults").innerHTML = '<div class="muted">Ищу продукты…</div>';

        try {
            const url =
                "https://world.openfoodfacts.org/cgi/search.pl?search_terms=" +
                encodeURIComponent(query) +
                "&search_simple=1&action=process&json=1&page_size=8&fields=product_name,brands,nutriments";

            const response = await fetch(url);

            if (!response.ok) throw new Error("Ошибка сети");

            const result = await response.json();

            const products = (result.products || []).filter(product => {
                return product.product_name &&
                    Number.isFinite(Number(product.nutriments?.["energy-kcal_100g"]));
            });

            if (!products.length) {
                $("foodResults").innerHTML =
                    '<div class="empty-state">Не нашла подходящий продукт. Можно внести данные вручную.</div>';
                return;
            }

            $("foodResults").innerHTML = products.map((product, index) => `
                <div class="food-result">
                    <span>
                        ${escapeHTML(product.product_name)}
                        ${product.brands ? " · " + escapeHTML(product.brands) : ""}
                    </span>
                    <button data-food-result="${index}">Выбрать</button>
                </div>
            `).join("");

            document.querySelectorAll("[data-food-result]").forEach(button => {
                button.addEventListener("click", () => {
                    const product = products[Number(button.dataset.foodResult)];
                    const nutrients = product.nutriments || {};

                    $("foodName").value = product.product_name;
                    $("foodGrams").value = 100;
                    $("foodKcal").value = nutrients["energy-kcal_100g"] || 0;
                    $("foodProtein").value = nutrients.proteins_100g || 0;
                    $("foodFat").value = nutrients.fat_100g || 0;
                    $("foodCarbs").value = nutrients.carbohydrates_100g || 0;

                    showToast("Данные подставлены — укажи граммы и добавь");
                });
            });

        } catch {
            $("foodResults").innerHTML =
                '<div class="empty-state">Поиск сейчас недоступен. Проверь интернет или внеси продукт вручную.</div>';
        }
    }

    $("searchFoodBtn").addEventListener("click", searchFood);

    $("foodSearch").addEventListener("keydown", event => {
        if (event.key === "Enter") searchFood();
    });

    // ВОДА

    document.querySelectorAll("[data-water]").forEach(button => {
        button.addEventListener("click", () => {
            data.water[selectedDate] =
                (data.water[selectedDate] || 0) + Number(button.dataset.water);

            save();
            nutritionRender();
        });
    });

    $("addWaterCustom").addEventListener("click", () => {
        const amount = Number($("waterCustom").value);

        if (amount > 0) {
            data.water[selectedDate] =
                (data.water[selectedDate] || 0) + amount;

            $("waterCustom").value = "";

            save();
            nutritionRender();
        }
    });

    // ТРЕНИРОВКИ

    const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

    function trainingRender() {
        $("weekdayPicker").innerHTML = weekdays.map((day, index) => `
            <button class="weekday ${data.weekdays.includes(index) ? "active" : ""}" data-weekday="${index}">
                ${day}
            </button>
        `).join("");

        document.querySelectorAll("[data-weekday]").forEach(button => {
            button.addEventListener("click", () => {
                const index = Number(button.dataset.weekday);

                data.weekdays = data.weekdays.includes(index)
                    ? data.weekdays.filter(day => day !== index)
                    : [...data.weekdays, index];

                save();
                trainingRender();
            });
        });

        const total = data.trainings.length;
        const minutes = data.trainings.reduce((sum, training) => {
            return sum + (Number(training.duration) || 0);
        }, 0);

        const points = total * 10;

        $("trainingCount").textContent = total;
        $("trainingMinutes").textContent = minutes;
        $("trainingLevel").textContent = Math.floor(points / 50) + 1;
        $("trainingPoints").textContent = points + " баллов";

        const awards = [
            ["🌱", "Первый шаг", "Первая тренировка", total >= 1],
            ["🌷", "В ритме", "5 тренировок", total >= 5],
            ["✨", "Постоянство", "10 тренировок", total >= 10],
            ["🏆", "Сила привычки", "20 тренировок", total >= 20],
            ["👑", "Легенда", "50 тренировок", total >= 50]
        ];

        $("achievements").innerHTML = awards.map(award => `
            <div class="achievement" style="opacity:${award[3] ? 1 : .45}">
                <div class="medal">${award[0]}</div>
                <strong>${award[1]}</strong>
                <small>${award[2]} · ${award[3] ? "получено" : "впереди"}</small>
            </div>
        `).join("");

        const sorted = [...data.trainings].sort((a, b) => b.date.localeCompare(a.date));

        $("trainingLog").innerHTML = sorted.length
            ? sorted.map(training => `
                <div class="log-item">
                    <div class="task-main">
                        <div class="task-title">${escapeHTML(training.name || "Тренировка")}</div>
                        <div class="task-meta">
                            ${formatDate(training.date)} ·
                            ${escapeHTML(training.time || "время не указано")} ·
                            ${training.duration} мин
                        </div>
                    </div>
                    <button class="delete-btn" data-training-del="${training.id}">×</button>
                </div>
            `).join("")
            : '<div class="empty-state">Пока нет тренировок. Запиши первую, когда будешь готова 💗</div>';

        document.querySelectorAll("[data-training-del]").forEach(button => {
            button.addEventListener("click", () => {
                data.trainings = data.trainings.filter(training => {
                    return training.id !== button.dataset.trainingDel;
                });

                save();
                trainingRender();
            });
        });
    }

    $("trainingDate").value = today();

    $("addTrainingBtn").addEventListener("click", () => {
        const date = $("trainingDate").value;
        const duration = Number($("trainingDuration").value);

        if (!date || duration <= 0) {
            showToast("Укажи дату и длительность");
            return;
        }

        data.trainings.push({
            id: createId(),
            date,
            time: $("trainingTime").value,
            duration,
            name: $("trainingName").value.trim()
        });

        save();

        $("trainingDuration").value = "";
        $("trainingName").value = "";

        trainingRender();
        showToast("Тренировка записана! +10 баллов");
    });

    // ПОКАЗАТЕЛИ ТЕЛА

    function measurementsRender() {
        const sorted = [...data.measurements].sort((a, b) => {
            return b.date.localeCompare(a.date);
        });

        $("measureLog").innerHTML = sorted.length
            ? sorted.map(measurement => {
                const values = Object.entries(measurement.values)
                    .filter(([, value]) => value !== "" && value != null)
                    .map(([key, value]) => `${key}: ${escapeHTML(value)}`)
                    .join(" · ");

                return `
                    <div class="log-item">
                        <div class="task-main">
                            <div class="task-title">${formatDate(measurement.date)}</div>
                            <div class="task-meta">${values || "Без значений"}</div>
                        </div>
                        <button class="delete-btn" data-measure-del="${measurement.id}">×</button>
                    </div>
                `;
            }).join("")
            : '<div class="empty-state">Здесь появятся твои измерения.</div>';

        document.querySelectorAll("[data-measure-del]").forEach(button => {
            button.addEventListener("click", () => {
                data.measurements = data.measurements.filter(item => {
                    return item.id !== button.dataset.measureDel;
                });

                save();
                measurementsRender();
            });
        });
    }

    $("measureDate").value = today();

    $("saveMeasureBtn").addEventListener("click", () => {
        const values = {
            "Вес": $("measureWeight").value,
            "Талия": $("measureWaist").value,
            "Бёдра": $("measureHips").value,
            "Грудь": $("measureChest").value,
            "Рука": $("measureArm").value,
            "Нога": $("measureLeg").value
        };

        if (Object.values(values).every(value => value === "")) {
            showToast("Добавь хотя бы одно значение");
            return;
        }

        data.measurements.push({
            id: createId(),
            date: $("measureDate").value || today(),
            values
        });

        save();

        [
            "measureWeight",
            "measureWaist",
            "measureHips",
            "measureChest",
            "measureArm",
            "measureLeg"
        ].forEach(id => {
            $(id).value = "";
        });

        measurementsRender();
        showToast("Показатели сохранены");
    });

    // НАПОМИНАНИЯ

    function remindersRender() {
        if (!data.reminders.length) {
            $("reminderList").innerHTML = '<div class="empty-state">Пока нет напоминаний.</div>';
            return;
        }

        $("reminderList").innerHTML = data.reminders.map(reminder => `
            <div class="task-item">
                <input
                    class="task-check"
                    type="checkbox"
                    data-reminder="${reminder.id}"
                    ${reminder.done ? "checked" : ""}
                >

                <div class="task-main">
                    <div class="task-title ${reminder.done ? "done" : ""}">
                        ${escapeHTML(reminder.title)}
                    </div>

                    <div class="task-meta">
                        ${escapeHTML(reminder.date || "Без даты")}
                        ${reminder.time ? " · " + escapeHTML(reminder.time) : ""}
                        ${reminder.repeat ? " · " + escapeHTML(reminder.repeat) : ""}
                    </div>
                </div>

                <button class="delete-btn" data-reminder-del="${reminder.id}">×</button>
            </div>
        `).join("");

        document.querySelectorAll("[data-reminder]").forEach(checkbox => {
            checkbox.addEventListener("change", () => {
                const reminder = data.reminders.find(item => {
                    return item.id === checkbox.dataset.reminder;
                });

                if (reminder) reminder.done = checkbox.checked;

                save();
                remindersRender();
            });
        });

        document.querySelectorAll("[data-reminder-del]").forEach(button => {
            button.addEventListener("click", () => {
                data.reminders = data.reminders.filter(item => {
                    return item.id !== button.dataset.reminderDel;
                });

                save();
                remindersRender();
            });
        });
    }

    $("addReminderBtn").addEventListener("click", () => {
        openModal(
            "Новое напоминание",
            `
                <label class="modal-field">
                    Название
                    <input class="modal-input" id="mReminderTitle" required placeholder="О чём напомнить?">
                </label>

                <label class="modal-field">
                    Дата
                    <input class="modal-input" id="mReminderDate" type="date" value="${today()}">
                </label>

                <label class="modal-field">
                    Время
                    <input class="modal-input" id="mReminderTime" type="time">
                </label>

                <label class="modal-field">
                    Повтор
                    <select class="modal-input" id="mReminderRepeat">
                        <option value="">Без повтора</option>
                        <option>Каждый день</option>
                        <option>Каждую неделю</option>
                        <option>Каждый месяц</option>
                    </select>
                </label>
            `,
            () => {
                const title = $("mReminderTitle").value.trim();

                if (!title) return false;

                data.reminders.push({
                    id: createId(),
                    title,
                    date: $("mReminderDate").value,
                    time: $("mReminderTime").value,
                    repeat: $("mReminderRepeat").value,
                    done: false
                });

                save();
                remindersRender();

                return true;
            }
        );
    });

    // СОБСТВЕННЫЕ РАЗДЕЛЫ

    function customRender() {
        $("customTabButtons").innerHTML = data.customSections.map(section => `
            <button
                class="tab ${currentCustomId === section.id ? "active" : ""}"
                data-custom="${section.id}"
            >
                ${escapeHTML(section.name)}
            </button>
        `).join("");

        document.querySelectorAll("[data-custom]").forEach(button => {
            button.addEventListener("click", () => {
                openCustom(button.dataset.custom);
            });
        });
    }

    function openCustom(id) {
        currentCustomId = id;

        const section = data.customSections.find(item => item.id === id);

        if (!section) return;

        $("customPageTitle").textContent = section.name;
        $("customNotes").value = section.notes || "";

        showPage("custom");
        customRender();
    }

    $("customNotes").addEventListener("input", () => {
        const section = data.customSections.find(item => item.id === currentCustomId);

        if (section) {
            section.notes = $("customNotes").value;
            save();
        }
    });

    $("addSectionBtn").addEventListener("click", () => {
        openModal(
            "Новый раздел",
            `
                <label class="modal-field">
                    Название раздела
                    <input class="modal-input" id="mSectionName" required maxlength="24" placeholder="Например, Идеи">
                </label>
            `,
            () => {
                const name = $("mSectionName").value.trim();

                if (!name) return false;

                const id = createId();

                data.customSections.push({
                    id,
                    name,
                    notes: ""
                });

                save();
                customRender();
                openCustom(id);

                return true;
            },
            "ТВОЁ ПРОСТРАНСТВО"
        );
    });

    $("deleteCustomBtn").addEventListener("click", () => {
        if (!currentCustomId) return;

        const section = data.customSections.find(item => item.id === currentCustomId);

        if (!section) return;

        openModal(
            "Удалить раздел?",
            `<p class="muted">Раздел «${escapeHTML(section.name)}» и его заметки будут удалены.</p>`,
            () => {
                data.customSections = data.customSections.filter(item => {
                    return item.id !== currentCustomId;
                });

                currentCustomId = null;

                save();
                customRender();
                showPage("tasks");

                return true;
            },
            "ПОДТВЕРЖДЕНИЕ"
        );
    });

    // ПЕРВЫЙ ЗАПУСК

    renderCalendar();
    renderTasks();
    nutritionRender();
    trainingRender();
    measurementsRender();
    remindersRender();
    customRender();

})();