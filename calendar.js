(() => {
  const year = 2027;
  const months = [
    { name: "January", art: "눈 덮인 자작나무 숲과 작은 오두막", tint: "#dbeaf5" },
    { name: "February", art: "보랏빛 배경에 떠 있는 검은콩", tint: "#ece0e9" },
    { name: "March", art: "연못을 내려다보는 푸른 언덕과 오솔길", tint: "#e4ebd7" },
    { name: "April", art: "가지에 탐스럽게 열린 주황빛 열매", tint: "#f4e6d5" },
    { name: "May", art: "소나무 사이로 보이는 바닷가 정자", tint: "#d8ebf1" },
    { name: "June", art: "소나무 가지에 열린 솔방울", tint: "#e1ebdf" },
    { name: "July", art: "소나무 사이로 보이는 바닷가 정자", tint: "#d8ebf1" },
    { name: "August", art: "하얀 자작나무 줄기가 겹쳐진 숲", tint: "#e9e8ee" },
    { name: "September", art: "독도 바위섬 사이의 바다와 물개", tint: "#e2e7f3" },
    { name: "October", art: "태극 무늬가 뜬 하늘과 푸른 독도 바위섬", tint: "#dcebf3" },
    { name: "November", art: "눈 덮인 돌하르방과 붉은 동백꽃", tint: "#ecdfe3" },
    { name: "December", art: "화면을 가득 채운 붉은 동백꽃", tint: "#f3e1e2" },
  ];
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const highlightedDates = [[1], [6, 8, 9], [1], [], [1, 3, 5, 13], [], [17, 19], [16], [14, 15, 16], [4, 9, 11], [], [25, 27]];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const get = (id) => document.getElementById(id);
  const pad = (number) => String(number).padStart(2, "0");
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
  const ease = (value) => value * value * (3 - 2 * value);
  const lastPage = months.length * 2;
  const monthOf = (page) => Math.max(1, Math.ceil(page / 2));
  const artPage = (month) => month * 2 - 1;
  const isDatePage = (page) => page > 0 && page % 2 === 0;

  const hero = get("hero");
  const calendar = get("calendar-view");
  const backdrop = get("season-backdrop");
  const book = get("book");
  const steps = get("scroll-steps");
  const progress = get("progress");
  const dialog = get("month-index");
  const dateReader = get("date-reader");
  const indexMonths = get("index-months");
  const previous = get("previous");
  const next = get("next");

  function dateTable(month) {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const lastDate = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const weeks = Math.ceil((firstWeekday + lastDate) / 7);
    const header = weekdays.map((day) => `<th scope="col">${day}</th>`).join("");
    const body = Array.from({ length: weeks }, (_, week) => {
      const cells = weekdays.map((_, weekday) => {
        const date = 7 * week + weekday - firstWeekday + 1;
        if (date < 1 || date > lastDate) return "<td></td>";
        const highlight = highlightedDates[month - 1].includes(date) ? ' class="highlighted"' : "";
        return `<td${highlight}><time datetime="${year}-${pad(month)}-${pad(date)}">${date}</time></td>`;
      }).join("");
      return `<tr>${cells}</tr>`;
    }).join("");
    return `<table class="dates" aria-label="${year}년 ${month}월 날짜"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`;
  }

  const cards = [];
  const choices = [];
  const progressMarks = [];

  months.forEach(({ name, art, tint }, index) => {
    const month = index + 1;
    const label = pad(month);
    const asset = `./assets/month-${label}.png`;
    const sourceSize = month === 3 || month === 7 ? [426, 284] : [664, 465];

    const card = document.createElement("article");
    card.className = "month-card";
    card.hidden = true;
    card.setAttribute("aria-hidden", "true");
    card.setAttribute("aria-labelledby", `title-${month}`);
    card.style.setProperty("--art-mat", tint);
    card.innerHTML = `
      <h2 class="visually-hidden" id="title-${month}" lang="en">${name}</h2>
      <img class="month-art" src="${asset}" alt="${art}" width="${sourceSize[0]}" height="${sourceSize[1]}" loading="${month < 3 ? "eager" : "lazy"}" decoding="async">
      <div class="date-panel" inert>
        <button class="date-sheet" type="button" aria-label="${month}월 날짜 확대" aria-haspopup="dialog" title="날짜 확대">
          <img src="./assets/dates-${label}.png" alt="" width="664" height="465" loading="lazy">
          <span class="zoom-icon" aria-hidden="true"></span>
        </button>
      </div>`;
    book.append(card);
    const datePanel = card.querySelector(".date-panel");
    const dateImage = datePanel.querySelector("img");
    datePanel.querySelector("button").addEventListener("click", () => {
      get("date-reader-title").textContent = `${month}월 날짜`;
      get("date-reader-content").innerHTML = dateTable(month);
      dateReader.showModal();
    });
    cards.push({ card, artwork: card.querySelector(".month-art"), datePanel, dateImage });

    for (const suffix of ["", "-dates"]) {
      const step = document.createElement("div");
      step.className = "scroll-step";
      step.id = `month-${label}${suffix}`;
      steps.append(step);
    }

    const mark = document.createElement("span");
    progress.append(mark);
    progressMarks.push(mark);

    const choice = document.createElement("button");
    choice.className = "month-choice";
    choice.type = "button";
    choice.innerHTML = `<img src="${asset}" alt="" width="${sourceSize[0]}" height="${sourceSize[1]}" loading="lazy">${month}월`;
    choice.addEventListener("click", () => {
      dialog.close();
      goTo(artPage(month));
    });
    indexMonths.append(choice);
    choices.push(choice);
  });

  let stepSize = 1;
  let activePage = -1;
  let frame = 0;
  let visibleCards = [];
  let previousRender = -1;
  let wheelDistance = 0;
  let wheelLocked = false;
  let wheelReset = 0;

  function setActive(page) {
    if (page === activePage) return;
    activePage = page;
    hero.inert = page > 0;
    calendar.inert = page === 0;
    const month = monthOf(page);
    const datesOpen = isDatePage(page);

    get("page-number").textContent = pad(month);
    previous.textContent = datesOpen ? "그림 보기" : month === 1 ? "표지" : "이전 달";
    next.textContent = datesOpen ? page === lastPage ? "처음" : "다음 달" : "날짜 보기";
    get("announcement").textContent = page === 0 ? "달력 표지" : `${year}년 ${month}월 ${datesOpen ? "날짜" : "일러스트"}`;
    backdrop.style.backgroundColor = months[month - 1].tint;
    progressMarks.forEach((mark, index) => mark.classList.toggle("current", month === index + 1));
    choices.forEach((choice, index) => {
      if (page > 0 && month === index + 1) choice.setAttribute("aria-current", "true");
      else choice.removeAttribute("aria-current");
    });
    [month - 1, month, month - 2].forEach((index) => {
      if (!cards[index]) return;
      cards[index].artwork.loading = "eager";
      cards[index].dateImage.loading = "eager";
    });
  }

  function paintCard(month, reveal, layer, lift = 0, scale = 1, opacity = 1) {
    const { card, datePanel } = cards[month - 1];
    const active = month === monthOf(activePage);
    const offset = (1 - reveal) * 25 - lift * 58;
    card.hidden = false;
    card.setAttribute("aria-hidden", String(!active));
    datePanel.inert = !active || !isDatePage(activePage);
    card.style.setProperty("--date-reveal", reveal);
    card.style.setProperty("--art-corner", `${5 * (1 - reveal)}px`);
    card.style.transform = `translate3d(0, ${offset}%, 0) rotateX(${-lift * 67}deg) scale(${scale})`;
    card.style.opacity = opacity;
    card.style.zIndex = layer;
    return card;
  }

  function render() {
    frame = 0;
    let position = clamp(window.scrollY / stepSize, 0, lastPage);
    const nearest = Math.round(position);
    if (motion.matches || Math.abs(nearest - position) < .003) position = nearest;
    if (position === previousRender) return;
    previousRender = position;

    setActive(Math.round(position));
    const entrance = ease(Math.min(position, 1));
    hero.style.transform = entrance ? `translateY(${-entrance * 11}%)` : "";
    hero.style.opacity = 1 - entrance;
    hero.style.visibility = entrance < 1 ? "visible" : "hidden";
    backdrop.style.opacity = entrance;
    calendar.style.transform = entrance === 1 ? "none" : `translateY(${(1 - entrance) * 88}%)`;
    calendar.style.opacity = Math.min(1, entrance * 1.85);
    calendar.style.visibility = entrance > 0 ? "visible" : "hidden";

    const showing = [];
    if (position > 0) {
      const page = Math.max(1, Math.floor(position));
      const month = monthOf(page);
      const turn = clamp(position - page, 0, 1);
      const lift = ease(turn);
      const datesOpen = isDatePage(page);
      const reveal = datesOpen ? 1 - lift : lift;
      calendar.style.setProperty("--nav-shift", (reveal - 1) * .5);

      if (datesOpen && turn > 0 && page < lastPage) {
        showing.push(paintCard(month + 1, 0, 2, 0, .965 + .035 * lift));
        showing.push(paintCard(month, 1, 3, lift, 1, 1 - ease(clamp((turn - .21) / .73, 0, 1))));
      } else {
        showing.push(paintCard(month, reveal, 3));
      }
    }

    visibleCards.forEach((card) => {
      if (!showing.includes(card)) {
        card.hidden = true;
        card.setAttribute("aria-hidden", "true");
      }
    });
    visibleCards = showing;
  }

  function requestRender() {
    if (!frame) frame = window.requestAnimationFrame(render);
  }

  function measure() {
    stepSize = Math.max(1, steps.children[1].getBoundingClientRect().top - steps.firstElementChild.getBoundingClientRect().top);
    previousRender = -1;
    requestRender();
  }

  function goTo(page, animate = true) {
    const target = clamp(page, 0, lastPage);
    const step = steps.children[target];
    const top = step.getBoundingClientRect().top + window.scrollY;
    const adjacent = Math.abs(window.scrollY / stepSize - target) <= 1.25;
    window.scrollTo({ top, behavior: animate && adjacent && !motion.matches ? "smooth" : "auto" });
  }

  get("start").addEventListener("click", (event) => {
    event.preventDefault();
    goTo(1);
  });
  get("brand").addEventListener("click", (event) => {
    event.preventDefault();
    goTo(0);
  });
  get("open-index").addEventListener("click", () => dialog.showModal());
  get("back-to-cover").addEventListener("click", () => {
    dialog.close();
    goTo(0);
  });

  previous.addEventListener("click", () => goTo(activePage - 1));
  next.addEventListener("click", () => goTo(activePage === lastPage ? 0 : activePage + 1));

  window.addEventListener("wheel", (event) => {
    if (dialog.open || dateReader.open || event.ctrlKey || !event.cancelable || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    event.preventDefault();

    // Treat the inertial events after a wheel or trackpad gesture as one turn.
    window.clearTimeout(wheelReset);
    wheelReset = window.setTimeout(() => {
      wheelDistance = 0;
      wheelLocked = false;
    }, 165);
    if (wheelLocked) return;

    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stepSize : 1;
    wheelDistance += event.deltaY * unit;
    if (Math.abs(wheelDistance) < 28) return;
    wheelLocked = true;
    goTo(activePage + Math.sign(wheelDistance));
  }, { passive: false });

  window.addEventListener("keydown", (event) => {
    if (dialog.open || dateReader.open || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;

    const keyboardTargets = {
      ArrowDown: activePage + 1,
      PageDown: activePage + 1,
      ArrowUp: activePage - 1,
      PageUp: activePage - 1,
      Home: 0,
      End: lastPage,
    };
    if (!(event.key in keyboardTargets)) return;
    event.preventDefault();
    goTo(keyboardTargets[event.key]);
  });

  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  motion.addEventListener("change", () => {
    previousRender = -1;
    requestRender();
  });
  measure();

  const initialMonth = /^#month-(0[1-9]|1[0-2])(-dates)?$/.exec(window.location.hash);
  if (initialMonth) {
    const page = artPage(Number(initialMonth[1])) + Number(Boolean(initialMonth[2]));
    window.requestAnimationFrame(() => goTo(page, false));
  }
})();
