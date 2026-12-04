// STUDY PET (proof of concept) by Brooke Ross
// AI attribution: written with help from Claude (Anthropic's AI)
// APIs: Open Trivia DB (https://opentdb.com) and Sunrise-Sunset (https://sunrise-sunset.org/api)

/* PSEUDOCODE
when the page loads: check if it's night (Sunrise-Sunset API), if so the pet is sleepy
when the hamburger is clicked: open the main menu
when Start is clicked: start the timer
every second: if the user is on the site, count down
every 15 seconds on the site: +1 point (a new level every 60 points)
every 30 minutes: a trivia break with 3 questions (Open Trivia DB), each right answer = +5 points
after each answer: show the right answer in green and a wrong pick in red
if the user leaves the site: the pet is sad and the timer pauses
when the user comes back: the pet is sad for a few seconds, then happy again
when the timer ends (or End is clicked): save the session, the pet is happy
*/

// add ?demo to the link to test fast (1 minute = 1 second)
const MINUTE = location.search.includes("demo") ? 1000 : 60000;
const POINTS_PER_LEVEL = 60; // 4 points a minute, so a new level about every 15 minutes
const SECONDS_PER_POINT = 15;

let points = Number(localStorage.getItem("points")) || 0;
let sessions = JSON.parse(localStorage.getItem("sessions") || "[]");
let chosenMinutes = 45;
let totalSeconds = 0;
let secondsLeft = 0;
let minutesStudied = 0;
let secondsStudied = 0;
let leaves = 0;
let timer = null;
let onQuiz = false;
let currentScreen = "start-screen";

// ---------- HELPERS ----------

// changes the pet's mood (this also switches its animation in style.css)
function setPet(mood, message) {
    document.querySelector(".app").className = "app mood-" + mood;
    document.getElementById("mood").textContent = mood;
    document.getElementById("pet-message").textContent = message;
    document.getElementById("study-message").textContent = message;
}

// fills in every spot on the page that shows points or level
function showPoints() {
    localStorage.setItem("points", points);
    const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
    document.querySelectorAll(".points").forEach(el => el.textContent = points);
    document.querySelectorAll(".level").forEach(el => el.textContent = level);
    document.getElementById("level-bar").style.width = (points % POINTS_PER_LEVEL) / POINTS_PER_LEVEL * 100 + "%";
}

// shows one screen and hides the others
function showScreen(id) {
    document.querySelectorAll(".screen").forEach(function (screen) {
        screen.hidden = screen.id !== id;
    });
    if (id !== "quiz-screen") {
        currentScreen = id;
    }
    if (id === "stats-screen") {
        showStats();
    }
}

// fills the purple ring around the pet (0 = empty, 1 = full)
function setRing(progress) {
    document.getElementById("ring-progress").style.strokeDashoffset = 100 - progress * 100;
}

function today() {
    return new Date().toISOString().slice(0, 10); // like "2026-12-02"
}

// ---------- HAMBURGER MENU ----------

const menuBtn = document.getElementById("menu-btn");
const menu = document.getElementById("main-menu");

function setMenu(open) {
    menu.hidden = !open;
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menuBtn.addEventListener("click", function () {
    setMenu(menu.hidden);
});

// close it with the Escape key
document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
        setMenu(false);
    }
});

// every button with data-go (menu tiles, Back button) goes somewhere
document.querySelectorAll("[data-go]").forEach(function (button) {
    button.addEventListener("click", function () {
        const go = button.dataset.go;

        // night mode just switches the colors and keeps the menu open
        if (go === "night") {
            setNight(!document.body.classList.contains("night"));
            return;
        }

        setMenu(false);

        if (go === "quiz") {
            startQuiz();
        } else if (timer && go === "start-screen") {
            showScreen("study-screen"); // a session is running, so go back to it
        } else {
            showScreen(go);
        }
    });
});

// ---------- PICK A TIME ----------

document.querySelectorAll(".time-btn").forEach(function (button) {
    button.addEventListener("click", function () {
        document.querySelectorAll(".time-btn").forEach(function (other) {
            other.classList.remove("selected");
            other.setAttribute("aria-checked", "false");
        });
        button.classList.add("selected");
        button.setAttribute("aria-checked", "true");
        chosenMinutes = Number(button.dataset.minutes);
    });
});

// ---------- START ----------

document.getElementById("start-btn").addEventListener("click", function () {
    totalSeconds = chosenMinutes * 60;
    secondsLeft = totalSeconds;
    minutesStudied = 0;
    secondsStudied = 0;
    leaves = 0;
    document.getElementById("leaves").textContent = leaves;
    document.getElementById("timer").textContent = chosenMinutes + ":00";
    setRing(0);
    showScreen("study-screen");
    setPet("happy", "Let's do this! I'll be right here.");
    timer = setInterval(tick, MINUTE / 60);
});

// ---------- EVERY SECOND ----------

function tick() {
    if (document.hidden || onQuiz) {
        return; // timer pauses
    }

    secondsLeft = secondsLeft - 1;
    const m = Math.floor(secondsLeft / 60);
    const s = secondsLeft % 60;
    document.getElementById("timer").textContent = m + ":" + String(s).padStart(2, "0");
    setRing(1 - secondsLeft / totalSeconds);
    secondsStudied = secondsStudied + 1;

    // every 15 seconds: +1 point
    if (secondsStudied % SECONDS_PER_POINT === 0) {
        points = points + 1;
        showPoints();
    }

    // every full minute
    if (secondsStudied % 60 === 0) {
        minutesStudied = minutesStudied + 1;
        if (minutesStudied % 30 === 0 && secondsLeft > 0) {
            startQuiz();
        }
    }

    // done
    if (secondsLeft <= 0) {
        endSession("We did it! Take a break, you earned it.");
    }
}

document.getElementById("end-btn").addEventListener("click", function () {
    endSession("Good work. Every minute counts!");
});

function endSession(message) {
    clearInterval(timer);
    timer = null;
    onQuiz = false;

    // save every session, even short ones (minutes rounded to one decimal, like 0.5)
    if (secondsStudied > 0) {
        const minutes = Math.round(secondsStudied / 6) / 10;
        sessions.unshift({ date: today(), minutes: minutes, leaves: leaves });
        localStorage.setItem("sessions", JSON.stringify(sessions));
    }

    setPet("happy", message);
    showScreen("start-screen");
    showStats(); // updates the streak pill right away
}

// ---------- LEAVING THE SITE ----------

document.addEventListener("visibilitychange", function () {
    if (!timer) {
        return;
    }
    if (document.hidden) {
        leaves = leaves + 1;
        document.getElementById("leaves").textContent = leaves;
        setPet("sad", "Hey... where did you go?");
    } else {
        setPet("sad", "You left me! The timer paused while you were gone.");
        // after a few seconds the pet cheers up again
        setTimeout(function () {
            if (timer && !document.hidden) {
                setPet("happy", "Yay, you're back! Let's keep going.");
            }
        }, 4000);
    }
});

// ---------- TRIVIA BREAK (Open Trivia DB) ----------

const QUESTIONS_PER_BREAK = 3; // change this number to ask more or fewer questions
let quizQuestions = [];
let quizIndex = 0;
let quizRight = 0;

// the API sends text like "&quot;" so this turns it into normal characters
function decode(text) {
    const box = document.createElement("textarea");
    box.innerHTML = text;
    return box.value;
}

async function startQuiz() {
    onQuiz = true;
    try {
        const response = await fetch("https://opentdb.com/api.php?amount=" + QUESTIONS_PER_BREAK + "&type=multiple");
        const data = await response.json();
        quizQuestions = data.results;
        if (quizQuestions.length === 0) {
            throw new Error("no questions");
        }
        quizIndex = 0;
        quizRight = 0;
        setPet("neutral", "Study break! Let's see what you know.");
        showQuestion();
        showScreen("quiz-screen");
    } catch (error) {
        onQuiz = false; // if the API doesn't load, just keep studying
    }
}

// shows one question and its answer buttons
function showQuestion() {
    const q = quizQuestions[quizIndex];
    const correct = decode(q.correct_answer);
    const answers = q.incorrect_answers.map(decode).concat(correct).sort(() => Math.random() - 0.5);

    document.getElementById("quiz-count").textContent = "Question " + (quizIndex + 1) + " of " + quizQuestions.length;
    document.getElementById("question").textContent = decode(q.question);
    document.getElementById("quiz-feedback").textContent = "";
    document.getElementById("quiz-next").hidden = true;

    const box = document.getElementById("answers");
    box.innerHTML = "";
    answers.forEach(function (answer) {
        const button = document.createElement("button");
        button.textContent = answer;
        button.addEventListener("click", function () {
            checkAnswer(button, answer === correct);
        });
        box.appendChild(button);
    });
}

// marks the right answer green and a wrong pick red
function checkAnswer(picked, isRight) {
    const correct = decode(quizQuestions[quizIndex].correct_answer);
    document.querySelectorAll("#answers button").forEach(function (button) {
        button.disabled = true;
        if (button.textContent === correct) {
            button.classList.add("correct");
        }
    });

    const feedback = document.getElementById("quiz-feedback");
    if (isRight) {
        quizRight = quizRight + 1;
        points = points + 5;
        showPoints();
        feedback.textContent = "You got it! +5 points";
        setPet("happy", "Yes! +5 bonus points!");
    } else {
        picked.classList.add("wrong");
        feedback.textContent = "Not quite. The answer was " + correct + ".";
        setPet("neutral", "So close! Next one.");
    }

    const next = document.getElementById("quiz-next");
    next.textContent = quizIndex < quizQuestions.length - 1 ? "Next question" : "Back to studying";
    next.hidden = false;
}

document.getElementById("quiz-next").addEventListener("click", function () {
    quizIndex = quizIndex + 1;
    if (quizIndex < quizQuestions.length) {
        showQuestion();
    } else {
        // break is over
        onQuiz = false;
        setPet("happy", "You got " + quizRight + " of " + quizQuestions.length + " right! Back to it.");
        showScreen(currentScreen);
    }
});

// ---------- STATS ----------

function showStats() {
    // streak: how many days in a row (ending today or yesterday) have a session
    const days = new Set(sessions.map(s => s.date));
    let streak = 0;
    const day = new Date();
    if (!days.has(today())) {
        day.setDate(day.getDate() - 1);
    }
    while (days.has(day.toISOString().slice(0, 10))) {
        streak = streak + 1;
        day.setDate(day.getDate() - 1);
    }

    const totalMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);
    document.getElementById("stat-streak").textContent = streak;
    document.getElementById("streak").textContent = streak;
    document.getElementById("stat-minutes").textContent = Math.round(totalMinutes);

    // chart: minutes studied on each of the last 7 days
    const chart = document.getElementById("chart");
    chart.innerHTML = "";
    const week = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const date = d.toISOString().slice(0, 10);
        week.push(sessions.filter(s => s.date === date).reduce((sum, s) => sum + s.minutes, 0));
    }
    const most = Math.max(...week, 1);
    week.forEach(function (minutes, i) {
        const bar = document.createElement("div");
        bar.style.height = (minutes / most) * 100 + "%";
        bar.title = minutes + " min";
        if (i === 6) {
            bar.classList.add("today");
        }
        chart.appendChild(bar);
    });

    // recent sessions: the last 3
    const list = document.getElementById("sessions");
    list.innerHTML = "";
    sessions.slice(0, 3).forEach(function (s) {
        const item = document.createElement("li");
        const date = new Date(s.date + "T12:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const left = s.leaves === 0 ? "never left" : "left " + s.leaves + "x";
        item.textContent = date + " · " + s.minutes + " min · " + left;
        list.appendChild(item);
    });
    if (sessions.length === 0) {
        list.innerHTML = "<li>No sessions yet. Hit Start!</li>";
    }
}

// ---------- NIGHT MODE (Sunrise-Sunset API) ----------

function setNight(on) {
    document.body.classList.toggle("night", on);
    document.getElementById("night").textContent = on ? "on" : "off";
    if (on && !timer) {
        setPet("sleepy", "It's after sunset, I'm sleepy. Don't stay up too late!");
    }
}

navigator.geolocation.getCurrentPosition(async function (position) {
    try {
        const url = "https://api.sunrise-sunset.org/json?lat=" + position.coords.latitude +
            "&lng=" + position.coords.longitude + "&formatted=0";
        const response = await fetch(url);
        const data = await response.json();
        const now = new Date();
        setNight(now < new Date(data.results.sunrise) || now > new Date(data.results.sunset));
    } catch (error) {
        // if the API doesn't load, night mode just stays off (you can still turn it on from the menu)
    }
});

showPoints();
showStats(); // fills in the streak pill at the top