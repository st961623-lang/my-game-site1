import {
    collection,
    getDocs,
    doc,
    deleteDoc,
    updateDoc,
    addDoc
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const ADMIN_EMAIL = "st961618@ruc.su";

let db;
let auth;
let games = [];

function waitForFirebase() {
    if (window.firebaseReady && window.db && window.auth) {
        db = window.db;
        auth = window.auth;

        onAuthStateChanged(auth, checkAdminAccess);
        return;
    }

    setTimeout(waitForFirebase, 100);
}

function checkAdminAccess(user) {
    const accessDenied = document.getElementById("access-denied");
    const adminContent = document.getElementById("admin-content");

    if (!user || user.email !== ADMIN_EMAIL) {
        accessDenied.style.display = "block";
        adminContent.style.display = "none";
        return;
    }

    accessDenied.style.display = "none";
    adminContent.style.display = "block";

    document.getElementById("admin-email").textContent = user.email;

    loadGames();
}

async function loadGames() {
    try {
        const snapshot = await getDocs(collection(db, "Games"));

        games = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        renderGames();
        updateStatistics();
    } catch (error) {
        console.error("Ошибка загрузки игр:", error);
    }
}

function renderGames() {
    const tbody = document.getElementById("admin-games-body");
    tbody.innerHTML = "";

    if (games.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 5;
        cell.style.textAlign = "center";
        cell.textContent = "Игр пока нет";

        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    games.forEach(game => {
        const row = document.createElement("tr");

        const idCell = document.createElement("td");
        idCell.textContent = game.id.slice(0, 6) + "...";

        const titleCell = document.createElement("td");
        titleCell.textContent = game.title || "";

        const genreCell = document.createElement("td");
        genreCell.textContent = game.genre || "";

        const ratingCell = document.createElement("td");
        ratingCell.textContent = `⭐ ${game.rating ?? ""}`;

        const actionsCell = document.createElement("td");
        actionsCell.className = "admin-actions";

        const editButton = document.createElement("button");
        editButton.className = "admin-icon-btn edit";
        editButton.title = "Изменить";
        editButton.textContent = "✏️";
        editButton.addEventListener("click", () => editGame(game.id));

        const deleteButton = document.createElement("button");
        deleteButton.className = "admin-icon-btn delete-btn";
        deleteButton.title = "Удалить";
        deleteButton.textContent = "❌";
        deleteButton.addEventListener("click", () => deleteGame(game.id));

        actionsCell.append(editButton, deleteButton);
        row.append(idCell, titleCell, genreCell, ratingCell, actionsCell);

        tbody.appendChild(row);
    });
}

async function addGame(event) {
    event.preventDefault();

    const title = document.getElementById("admin-title").value.trim();
    const genre = document.getElementById("admin-genre").value.trim();
    const rating = Number(document.getElementById("admin-rating").value);
    const imageUrl = document.getElementById("admin-imageUrl").value.trim();
    const releaseDate = document.getElementById("admin-releaseDate").value;

    if (!title || !genre || !Number.isFinite(rating) || rating < 0 || rating > 10) {
        alert("Проверьте поля. Рейтинг должен быть от 0 до 10.");
        return;
    }

    try {
        await addDoc(collection(db, "Games"), {
            title,
            genre,
            rating,
            imageUrl,
            releaseDate
        });

        event.target.reset();
        await loadGames();
        alert("Игра добавлена!");
    } catch (error) {
        console.error("Ошибка добавления:", error);
        alert("Не удалось добавить игру.");
    }
}

async function deleteGame(id) {
    if (!confirm("Удалить эту игру?")) return;

    try {
        await deleteDoc(doc(db, "Games", id));
        await loadGames();
        alert("Игра удалена!");
    } catch (error) {
        console.error("Ошибка удаления:", error);
        alert("Не удалось удалить игру.");
    }
}

async function editGame(id) {
    const game = games.find(item => item.id === id);
    if (!game) return;

    const title = prompt("Название игры:", game.title);
    if (title === null) return;

    const genre = prompt("Жанр игры:", game.genre);
    if (genre === null) return;

    const rating = prompt("Рейтинг игры:", game.rating);
    if (rating === null) return;

    const parsedRating = Number(rating);

    if (!title.trim() || !genre.trim() ||
        !Number.isFinite(parsedRating) ||
        parsedRating < 0 || parsedRating > 10) {
        alert("Проверь введённые данные. Рейтинг должен быть от 0 до 10.");
        return;
    }

    try {
        await updateDoc(doc(db, "Games", id), {
            title: title.trim(),
            genre: genre.trim(),
            rating: parsedRating
        });

        await loadGames();
        alert("Данные игры обновлены!");
    } catch (error) {
        console.error("Ошибка редактирования:", error);
        alert("Не удалось изменить игру.");
    }
}

async function updateStatistics() {
    document.getElementById("stat-games").textContent = games.length;

    const scoresSnapshot = await getDocs(collection(db, "scores"));
    document.getElementById("stat-scores").textContent = scoresSnapshot.size;

    const average = games.length
        ? games.reduce((sum, game) => sum + Number(game.rating || 0), 0) / games.length
        : 0;

    document.getElementById("stat-avg").textContent = average.toFixed(1);
}

function exportGamesToCSV() {
    if (games.length === 0) {
        alert("Нет игр для экспорта.");
        return;
    }

    const headers = ["ID", "Название", "Жанр", "Рейтинг"];

    const escapeCSV = value => {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    };

    const rows = games.map(game => [
        game.id,
        game.title,
        game.genre,
        game.rating
    ]);

    const csvContent = [
        headers.map(escapeCSV).join(","),
        ...rows.map(row => row.map(escapeCSV).join(","))
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "games.csv";
    link.click();

    URL.revokeObjectURL(url);
}

document.getElementById("admin-add-form").addEventListener("submit", addGame);

document.getElementById("admin-logout").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "index.html";
});

document.getElementById("refresh-btn").addEventListener("click", loadGames);
document.getElementById("export-csv").addEventListener("click", exportGamesToCSV);

waitForFirebase();