'use strict';


let allGames = [];
let gamesLoadedOnce = false;

const firestoreModule = import(
    'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'
);

const authModule = import(
    'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js'
);


document.addEventListener('DOMContentLoaded', function () {
    console.log('Страница GGRatings загружена.');

    setupBurgerMenu();
    setupGlobalHandlers();
    setupAuth();

    if (document.getElementById('games-container')) {
        setupAddGameForm();
        setupCardHandlers();
        setupEditForm();
        setupFilters();

        waitForFirebase()
            .then(function () {
                console.log('Firebase готов к работе (каталог).');
                loadGames();
            })
            .catch(function (error) {
                console.error('Ошибка инициализации Firebase:', error);
                showError('Не удалось подключиться к Firebase.');
            });
    }

    if (document.getElementById('leaderboard-body')) {
        setupLeaderboard();
    }
});


async function waitForFirebase() {
    const maxAttempts = 100;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (window.firebaseReady && window.db && window.auth) {
            return;
        }

        await new Promise(resolve => setTimeout(resolve, 100));
    }

    throw new Error('Время ожидания Firebase истекло.');
}


function setupBurgerMenu() {
    const burgerToggle = document.getElementById('burger-toggle');

    if (!burgerToggle) return;

    const navItems = document.querySelectorAll(
        '.main-nav a, .main-nav button'
    );

    navItems.forEach(function (item) {
        item.addEventListener('click', function () {
            burgerToggle.checked = false;
        });
    });
}

function setupGlobalHandlers() {
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeModal('edit-modal');
            closeModal('auth-modal');
        }
    });
}

function closeModal(id) {
    const modal = document.getElementById(id);

    if (modal) {
        modal.style.display = 'none';
    }
}


function showSkeletons(count = 3) {
    const container = document.getElementById('games-container');

    if (!container) return;

    container.innerHTML = '';

    for (let i = 0; i < count; i++) {
        const skeleton = document.createElement('div');

        skeleton.className = 'skeleton-card';

        skeleton.innerHTML = `
            <div class="skeleton-image skeleton-shimmer"></div>
            <div class="skeleton-line medium skeleton-shimmer"></div>
            <div class="skeleton-line short skeleton-shimmer"></div>
            <div class="skeleton-line skeleton-shimmer"></div>
        `;

        container.appendChild(skeleton);
    }
}


async function loadGames() {
    const container = document.getElementById('games-container');

    if (!container || !window.db) return;

    try {
        if (!gamesLoadedOnce) {
            showSkeletons();
        }

        const { collection, getDocs } = await firestoreModule;

        const gamesCollection = collection(window.db, 'Games');
        const querySnapshot = await getDocs(gamesCollection);

        allGames = querySnapshot.docs.map(function (document) {
            return {
                id: document.id,
                ...document.data()
            };
        });

        console.log('Загружено игр:', allGames.length);

        applyFilters();

        gamesLoadedOnce = true;

    } catch (error) {
        console.error('Ошибка загрузки игр:', error);
        showError();
    }
}


function applyFilters() {
    const searchInput = document.getElementById('search-input');
    const genreFilter = document.getElementById('genre-filter');
    const ratingFilter = document.getElementById('rating-filter');
    const sortFilter = document.getElementById('sort-filter');

    if (!searchInput || !genreFilter || !ratingFilter || !sortFilter) {
        renderGames(allGames);
        return;
    }

    const searchText = searchInput.value.trim().toLowerCase();
    const genre = genreFilter.value;
    const ratingValue = ratingFilter.value;
    const minRating = ratingValue === '' ? null : Number(ratingValue);
    const sortType = sortFilter.value;

    let filteredGames = allGames.filter(function (game) {
        const title = (game.title || '').toLowerCase();
        const gameGenre = (game.genre || '').toLowerCase();

        const matchesSearch =
            title.includes(searchText) ||
            gameGenre.includes(searchText);

        const matchesGenre =
            !genre || game.genre === genre;

        const matchesRating =
            minRating === null || Number(game.rating) >= minRating;

        return matchesSearch && matchesGenre && matchesRating;
    });

    switch (sortType) {
        case 'rating-desc':
            filteredGames.sort((a, b) =>
                Number(b.rating) - Number(a.rating)
            );
            break;

        case 'rating-asc':
            filteredGames.sort((a, b) =>
                Number(a.rating) - Number(b.rating)
            );
            break;

        case 'title-asc':
            filteredGames.sort((a, b) =>
                (a.title || '').localeCompare(b.title || '', 'ru')
            );
            break;

        case 'title-desc':
            filteredGames.sort((a, b) =>
                (b.title || '').localeCompare(a.title || '', 'ru')
            );
            break;
    }

    renderGames(filteredGames);

    const resultsCount = document.getElementById('results-count');

    if (resultsCount) {
        resultsCount.textContent = `Найдено: ${filteredGames.length}`;
    }
}

function setupFilters() {
    const searchInput = document.getElementById('search-input');
    const genreFilter = document.getElementById('genre-filter');
    const ratingFilter = document.getElementById('rating-filter');
    const sortFilter = document.getElementById('sort-filter');
    const resetButton = document.getElementById('reset-filters');

    if (
        !searchInput ||
        !genreFilter ||
        !ratingFilter ||
        !sortFilter ||
        !resetButton
    ) {
        return;
    }

    searchInput.addEventListener('input', applyFilters);
    genreFilter.addEventListener('change', applyFilters);
    ratingFilter.addEventListener('input', applyFilters);
    sortFilter.addEventListener('change', applyFilters);

    resetButton.addEventListener('click', function () {
        searchInput.value = '';
        genreFilter.value = '';
        ratingFilter.value = '';
        sortFilter.value = 'default';

        applyFilters();
    });
}


function renderGames(games) {
    const container = document.getElementById('games-container');

    if (!container) return;

    container.innerHTML = '';

    if (games.length === 0) {
        const message = document.createElement('p');

        message.id = 'loading';
        message.textContent = 'Пока нет игр в базе данных';

        container.appendChild(message);
        return;
    }

    games.forEach(function (game) {
        const card = document.createElement('div');
        card.className = 'game-card';
        card.dataset.id = game.id;

        const image = document.createElement('img');
        image.className = 'game-image';
        image.alt = game.title || 'Изображение игры';

        const imageUrl = game.imageUrl || '';
        const validImageUrl = isValidHttpUrl(imageUrl);

        image.src = validImageUrl
            ? imageUrl
            : 'https://via.placeholder.com/280x150';

        image.onerror = function () {
            image.onerror = null;
            image.src = 'https://via.placeholder.com/280x150';
        };

        const title = document.createElement('h3');
        title.className = 'game-title';
        title.textContent = game.title || 'Без названия';

        const genre = document.createElement('p');
        genre.className = 'game-short';
        genre.textContent = `Жанр: ${game.genre || 'Не указан'}`;

        const rating = document.createElement('p');
        rating.className = 'game-rating';
        rating.textContent =
            ` Рейтинг: ${game.rating ?? 'Нет оценки'}/10`;

        const actions = document.createElement('div');
        actions.className = 'card-actions';

        const editButton = document.createElement('button');
        editButton.className = 'edit-btn';
        editButton.dataset.id = game.id;
        editButton.textContent = ' Редактировать';

        const deleteButton = document.createElement('button');
        deleteButton.className = 'delete-btn';
        deleteButton.dataset.id = game.id;
        deleteButton.textContent = ' Удалить';

        actions.append(editButton, deleteButton);
        card.append(image, title, genre, rating, actions);

        container.appendChild(card);
    });

    console.log('Отрисовано карточек:', games.length);
}

function isValidHttpUrl(value) {
    try {
        const url = new URL(value);

        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}


function setupCardHandlers() {
    const container = document.getElementById('games-container');

    if (!container) return;

    container.addEventListener('click', function (event) {
        const deleteButton = event.target.closest('.delete-btn');
        const editButton = event.target.closest('.edit-btn');

        if (deleteButton) {
            deleteGame(deleteButton.dataset.id);
        }

        if (editButton) {
            openEditModal(editButton.dataset.id);
        }
    });
}


async function deleteGame(id) {
    if (!window.db) {
        alert('Firebase ещё не готов.');
        return;
    }

    if (!confirm('Вы действительно хотите удалить эту игру?')) {
        return;
    }

    const card = document.querySelector(
        `.game-card[data-id="${CSS.escape(id)}"]`
    );

    const button = card?.querySelector('.delete-btn');

    try {
        if (button) {
            button.disabled = true;
            button.textContent = 'Удаление...';
        }

        const { doc, deleteDoc } = await firestoreModule;

        await deleteDoc(doc(window.db, 'Games', id));

        allGames = allGames.filter(game => game.id !== id);

        console.log('Игра удалена:', id);

        if (card) {
            card.style.transition = 'opacity 0.3s, transform 0.3s';
            card.style.opacity = '0';
            card.style.transform = 'scale(0.9)';

            await new Promise(resolve => setTimeout(resolve, 300));
        }

        applyFilters();

    } catch (error) {
        console.error('Ошибка удаления игры:', error);

        alert('Не удалось удалить игру. Проверьте консоль.');

        if (button) {
            button.disabled = false;
            button.textContent = ' Удалить';
        }
    }
}


async function openEditModal(id) {
    try {
        if (!window.db) {
            throw new Error('Firebase ещё не готов.');
        }

        const { doc, getDoc } = await firestoreModule;

        const gameRef = doc(window.db, 'Games', id);
        const gameSnap = await getDoc(gameRef);

        if (!gameSnap.exists()) {
            alert('Игра не найдена в базе данных.');
            return;
        }

        const game = gameSnap.data();

        document.getElementById('edit-id').value = id;
        document.getElementById('edit-title').value = game.title || '';
        document.getElementById('edit-genre').value = game.genre || '';
        document.getElementById('edit-rating').value = game.rating ?? '';
        document.getElementById('edit-imageUrl').value =
            game.imageUrl || '';

        document.getElementById('edit-modal').style.display = 'flex';

    } catch (error) {
        console.error('Ошибка открытия редактора:', error);
        alert('Не удалось загрузить данные игры.');
    }
}

function setupEditForm() {
    const form = document.getElementById('edit-form');
    const modal = document.getElementById('edit-modal');
    const cancelButton = document.getElementById('cancel-edit');

    if (!form || !modal || !cancelButton) return;

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        const button = form.querySelector('.save-btn');

        const id = document.getElementById('edit-id').value;
        const title = document.getElementById('edit-title').value.trim();
        const genre = document.getElementById('edit-genre').value.trim();
        const rating = Number(document.getElementById('edit-rating').value);
        const imageUrl = document.getElementById('edit-imageUrl').value.trim();

        try {
            if (!window.db) {
                throw new Error('Firebase ещё не готов.');
            }

            if (
                !title ||
                !genre ||
                !Number.isFinite(rating) ||
                rating < 0 ||
                rating > 10
            ) {
                throw new Error('Проверьте правильность заполнения полей.');
            }

            if (imageUrl && !isValidHttpUrl(imageUrl)) {
                throw new Error('Укажите корректную ссылку на изображение.');
            }

            button.disabled = true;
            button.textContent = 'Сохранение...';

            const { doc, updateDoc } = await firestoreModule;

            await updateDoc(doc(window.db, 'Games', id), {
                title: title,
                genre: genre,
                rating: rating,
                imageUrl: imageUrl
            });

            closeModal('edit-modal');

            await loadGames();

            alert('Игра успешно обновлена!');

        } catch (error) {
            console.error('Ошибка обновления игры:', error);
            alert(error.message || 'Не удалось сохранить изменения.');

        } finally {
            button.disabled = false;
            button.textContent = 'Сохранить';
        }
    });

    cancelButton.addEventListener('click', function () {
        closeModal('edit-modal');
    });

    modal.addEventListener('click', function (event) {
        if (event.target === modal) {
            closeModal('edit-modal');
        }
    });
}

function setupAddGameForm() {
    const form = document.getElementById('add-game-form');

    if (!form) return;

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        const message = getFormMessage();
        const button = form.querySelector('button[type="submit"]');

        try {
            if (!window.db) {
                throw new Error('Firebase ещё не готов.');
            }

            const title = document.getElementById('title').value.trim();
            const genre = document.getElementById('genre').value.trim();
            const rating = Number(document.getElementById('rating').value);
            const imageUrl = document.getElementById('imageUrl').value.trim();
            const releaseDate =
                document.getElementById('releaseDate').value;

            if (
                !title ||
                !genre ||
                !Number.isFinite(rating) ||
                rating < 0 ||
                rating > 10
            ) {
                throw new Error('Проверьте правильность заполнения полей.');
            }

            if (imageUrl && !isValidHttpUrl(imageUrl)) {
                throw new Error('Укажите корректную ссылку на изображение.');
            }

            const gameData = {
                title: title,
                genre: genre,
                rating: rating,
                imageUrl: imageUrl,
                releaseDate: releaseDate
            };

            button.disabled = true;
            button.textContent = 'Сохранение...';

            const { collection, addDoc } = await firestoreModule;

            const docRef = await addDoc(
                collection(window.db, 'Games'),
                gameData
            );

            console.log('Игра добавлена:', docRef.id);

            form.reset();

            message.textContent = ' Игра успешно добавлена!';
            message.style.color = 'var(--dark-gray)';

            await loadGames();

        } catch (error) {
            console.error('Ошибка добавления игры:', error);

            message.textContent =
                error.message || 'Не удалось добавить игру.';

            message.style.color = 'red';

        } finally {
            button.disabled = false;
            button.textContent = 'Сохранить игру';
        }
    });
}

function getFormMessage() {
    let message = document.getElementById('form-message');

    if (!message) {
        message = document.createElement('p');
        message.id = 'form-message';
        message.style.textAlign = 'center';
        message.style.fontWeight = '600';

        document.getElementById('add-game-form').appendChild(message);
    }

    return message;
}


function showError(message = 'Ошибка загрузки игр. Проверьте консоль (F12).') {
    const container = document.getElementById('games-container');

    if (!container) return;

    const errorMessage = document.createElement('p');

    errorMessage.style.color = 'red';
    errorMessage.textContent = ` ${message}`;

    container.replaceChildren(errorMessage);
}


async function setupAuth() {
    try {
        await waitForFirebase();

        const { onAuthStateChanged, signOut } = await authModule;
        const auth = window.auth;

        const modal = document.getElementById('auth-modal');
        const loginButton = document.getElementById('login-btn');
        const closeButton = document.getElementById('close-auth-modal');
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const logoutButton = document.getElementById('logout-btn');

        if (
            !modal ||
            !loginButton ||
            !closeButton ||
            !loginForm ||
            !registerForm ||
            !logoutButton
        ) {
            return;
        }

        loginButton.addEventListener('click', function () {
            modal.style.display = 'flex';
        });

        closeButton.addEventListener('click', function () {
            closeModal('auth-modal');
        });

        modal.addEventListener('click', function (event) {
            if (event.target === modal) {
                closeModal('auth-modal');
            }
        });

        setupAuthTabs();

        loginForm.addEventListener('submit', signIn);
        registerForm.addEventListener('submit', signUp);

        logoutButton.addEventListener('click', async function () {
            try {
                await signOut(auth);
                console.log('Пользователь вышел из аккаунта.');
            } catch (error) {
                console.error('Ошибка выхода:', error);
                alert('Не удалось выйти из аккаунта.');
            }
        });

        onAuthStateChanged(auth, function (user) {
            updateAuthUI(user);

            const adminNavItem =
                document.getElementById('admin-nav-item');

            if (adminNavItem) {
                adminNavItem.style.display =
                    user && user.email === 'admin@gmail.com'
                        ? 'list-item'
                        : 'none';
            }
        });

        console.log('Авторизация настроена.');

    } catch (error) {
        console.error('Ошибка настройки авторизации:', error);
    }
}


function setupAuthTabs() {
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (!loginTab || !registerTab || !loginForm || !registerForm) {
        return;
    }

    loginTab.addEventListener('click', function () {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');

        loginForm.style.display = 'block';
        registerForm.style.display = 'none';

        clearAuthMessage();
    });

    registerTab.addEventListener('click', function () {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');

        registerForm.style.display = 'block';
        loginForm.style.display = 'none';

        clearAuthMessage();
    });
}


async function signUp(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');

    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;

    try {
        await waitForFirebase();

        if (!name) {
            throw new Error('Введите имя пользователя.');
        }

        button.disabled = true;
        button.textContent = 'Регистрация...';

        const { createUserWithEmailAndPassword, updateProfile } =
            await authModule;

        const result = await createUserWithEmailAndPassword(
            window.auth,
            email,
            password
        );

        await updateProfile(result.user, {
            displayName: name
        });

        updateAuthUI(result.user);

        closeModal('auth-modal');

        form.reset();
        clearAuthMessage();

        console.log('Пользователь зарегистрирован:', email);

    } catch (error) {
        console.error('Ошибка регистрации:', error);
        showAuthMessage(getAuthErrorMessage(error), true);

    } finally {
        button.disabled = false;
        button.textContent = 'Зарегистрироваться';
    }
}



async function signIn(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        await waitForFirebase();

        button.disabled = true;
        button.textContent = 'Вход...';

        const { signInWithEmailAndPassword } = await authModule;

        const result = await signInWithEmailAndPassword(
            window.auth,
            email,
            password
        );

        updateAuthUI(result.user);

        closeModal('auth-modal');

        form.reset();
        clearAuthMessage();

        console.log('Пользователь вошёл:', email);

    } catch (error) {
        console.error('Ошибка входа:', error);
        showAuthMessage(getAuthErrorMessage(error), true);

    } finally {
        button.disabled = false;
        button.textContent = 'Войти';
    }
}


function updateAuthUI(user) {
    const loginButton = document.getElementById('login-btn');
    const userMenu = document.getElementById('user-menu');
    const userName = document.getElementById('user-name');
    const addGameWrapper = document.getElementById('add-game-wrapper');

    if (!loginButton || !userMenu || !userName) {
        return;
    }

    if (user) {
        loginButton.style.display = 'none';
        userMenu.style.display = 'flex';

        userName.textContent = user.displayName || user.email;

        if (addGameWrapper) {
            addGameWrapper.style.display = 'block';
        }

        console.log('Авторизован:', user.displayName || user.email);

    } else {
        loginButton.style.display = 'block';
        userMenu.style.display = 'none';

        userName.textContent = '';

        if (addGameWrapper) {
            addGameWrapper.style.display = 'none';
        }

        console.log('Пользователь не авторизован.');
    }
}


function getAuthErrorMessage(error) {
    switch (error.code) {
        case 'auth/email-already-in-use':
            return 'Этот адрес электронной почты уже зарегистрирован.';

        case 'auth/invalid-email':
            return 'Введите корректный адрес электронной почты.';

        case 'auth/weak-password':
            return 'Пароль слишком слабый. Используйте минимум 6 символов.';

        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
            return 'Неверная электронная почта или пароль.';

        case 'auth/too-many-requests':
            return 'Слишком много попыток. Попробуйте позже.';

        case 'auth/network-request-failed':
            return 'Ошибка сети. Проверьте подключение к интернету.';

        default:
            return error.message || 'Произошла неизвестная ошибка.';
    }
}

function showAuthMessage(message, isError = false) {
    const element = document.getElementById('auth-message');

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? '#b52b2b' : 'var(--dark-gray)';
}

function clearAuthMessage() {
    const element = document.getElementById('auth-message');

    if (element) {
        element.textContent = '';
    }
}


async function loadLeaderboard(gameFilter = '') {
    const tbody = document.getElementById('leaderboard-body');

    if (!tbody || !window.db) return;

    tbody.innerHTML = '';

    const loadingRow = document.createElement('tr');
    const loadingCell = document.createElement('td');

    loadingCell.colSpan = 4;
    loadingCell.style.textAlign = 'center';
    loadingCell.textContent = 'Загрузка...';

    loadingRow.appendChild(loadingCell);
    tbody.appendChild(loadingRow);

    try {
        const { collection, query, orderBy, limit, where, getDocs } =
            await firestoreModule;

        const scoresCollection = collection(window.db, 'scores');

        const leaderboardQuery = gameFilter
            ? query(
                scoresCollection,
                where('gameTitle', '==', gameFilter),
                orderBy('score', 'desc'),
                limit(10)
            )
            : query(
                scoresCollection,
                orderBy('score', 'desc'),
                limit(10)
            );

        const querySnapshot = await getDocs(leaderboardQuery);

        const scores = querySnapshot.docs.map(function (document) {
            return document.data();
        });

        console.log('Загружено рекордов:', scores.length);

        renderLeaderboard(scores);

    } catch (error) {
        console.error('Ошибка загрузки лидерборда:', error);

        tbody.innerHTML = '';

        const row = document.createElement('tr');
        const cell = document.createElement('td');

        cell.colSpan = 4;
        cell.style.textAlign = 'center';
        cell.style.color = '#c0392b';
        cell.textContent = `Ошибка загрузки рекордов: ${error.message}`;

        row.appendChild(cell);
        tbody.appendChild(row);
    }
}


function renderLeaderboard(scores) {
    const tbody = document.getElementById('leaderboard-body');

    if (!tbody) return;

    tbody.innerHTML = '';

    if (scores.length === 0) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');

        cell.colSpan = 4;
        cell.style.textAlign = 'center';
        cell.textContent = 'Пока нет рекордов';

        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    const medals = ['🥇', '🥈', '🥉'];

    scores.forEach(function (score, index) {
        const row = document.createElement('tr');

        const place = index < 3
            ? `${medals[index]} ${index + 1}`
            : String(index + 1);

        const cells = [
            place,
            score.playerName || 'Неизвестный игрок',
            Number(score.score).toLocaleString(),
            score.gameTitle || 'Неизвестная игра'
        ];

        cells.forEach(function (value, cellIndex) {
            const cell = document.createElement('td');

            if (cellIndex === 0 || cellIndex === 2) {
                const strong = document.createElement('strong');

                strong.textContent = value;
                cell.appendChild(strong);
            } else {
                cell.textContent = value;
            }

            row.appendChild(cell);
        });

        tbody.appendChild(row);
    });
}


function setupScoreForm() {
    const scoreForm = document.getElementById('score-form');

    if (!scoreForm) return;

    scoreForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        const playerName =
            document.getElementById('player-name').value.trim();

        const score = Number(
            document.getElementById('player-score').value
        );

        const gameTitle =
            document.getElementById('game-title').value;

        const button = scoreForm.querySelector('button[type="submit"]');

        if (!playerName || !Number.isInteger(score) || score < 0 || !gameTitle) {
            alert('Проверьте правильность заполнения полей!');
            return;
        }

        try {
            await waitForFirebase();

            button.disabled = true;
            button.textContent = 'Добавление...';

            const { collection, addDoc } = await firestoreModule;

            await addDoc(collection(window.db, 'scores'), {
                playerName: playerName,
                score: score,
                gameTitle: gameTitle,
                createdAt: new Date()
            });

            console.log('Рекорд добавлен.');

            alert('Рекорд успешно добавлен!');

            scoreForm.reset();

            const filter = document.getElementById(
                'leaderboard-game-filter'
            );

            await loadLeaderboard(filter?.value || '');

        } catch (error) {
            console.error('Ошибка добавления рекорда:', error);
            alert('Не удалось добавить рекорд: ' + error.message);

        } finally {
            button.disabled = false;
            button.textContent = '➕ Добавить';
        }
    });
}


function setupLeaderboard() {
    const tbody = document.getElementById('leaderboard-body');

    if (!tbody) return;

    setupScoreForm();

    const gameFilter = document.getElementById('leaderboard-game-filter');

    if (gameFilter) {
        gameFilter.addEventListener('change', function () {
            loadLeaderboard(this.value);
        });
    }

    waitForFirebase()
        .then(function () {
            loadLeaderboard();
        })
        .catch(function (error) {
            console.error('Не удалось запустить лидерборд:', error);
        });
}