// My locations
const locations = [
    {
      id: "bookstore",
      name: "Bookstore",
      prompt: "Double-click on the CSUN Bookstore.",
      bounds: {
        north: 34.23779748549892,
        south: 34.23700808457719,
        west: -118.52869615211485,
        east: -118.52765545501707
      }
    },
    {
      id: "bayramian",
      name: "Bayramian Hall",
      prompt: "Double-click on Bayramian Hall.",
      bounds: {
        north: 34.24070667442797,
        south: 34.23998825602217,
        west: -118.53143200531004,
        east: -118.53023037567137
      }
    },
    {
      id: "jacaranda",
      name: "Jacaranda Hall",
      prompt: "Double-click on Jacaranda Hall.",
      bounds: {
        north: 34.24203706269305,
        south: 34.24107031597522,
        west: -118.52945789947508,
        east: -118.5278593029022
      }
    },
    {
      id: "manzanita",
      name: "Manzanita Hall",
      prompt: "Double-click on Manzanita Hall.",
      bounds: {
        north: 34.23783296401822,
        south: 34.23689277820505,
        west: -118.53065952911375,
        east: -118.5295330013275
      }
    },
    {
      id: "sustainability-center",
      name: "Sustainability Center — F4",
      prompt: "Double-click on the Sustainability Center (F4) on the CSUN campus map.",
      bounds: {
        north: 34.240892930050855,
        south: 34.24038737811565,
        west: -118.52725848808286,
        east: -118.52675423278806
      }
    }
  ];
  
  //initialize the quiz
  const quizState = {
    order: [],
    currentIndex: 0,
    score: 0,
    started: false,
    startTime: 0,
    timerId: null,
    bestMs: null,
    rectangles: [],
    clickMarkers: []
  };
  
  //used later
  let map;
  
  //shuffling the order of places
  function shuffle(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }
  
  //determines if the click is inside the location square
  function insideBounds(latLng, bounds) {
    const lat = latLng.lat();
    const lng = latLng.lng();
    return (
      lat <= bounds.north &&
      lat >= bounds.south &&
      lng >= bounds.west &&
      lng <= bounds.east
    );
  }
  
  //Best time functionality
  function loadBest() {
    const stored = localStorage.getItem("csunQuizBestMs");
    if (!stored) return;
    const ms = parseInt(stored, 10);
    if (Number.isFinite(ms)) {
      quizState.bestMs = ms;
      const s = (ms / 1000).toFixed(1);
      document.getElementById("record-time").textContent =
        "Best (perfect): " + s + " s";
    }
  }
  
  //overrides the other time if this is better
  function saveBestIfNeeded(elapsedMs) {
    if (quizState.score !== quizState.order.length) return;
    if (quizState.bestMs == null || elapsedMs < quizState.bestMs) {
      quizState.bestMs = elapsedMs;
      localStorage.setItem("csunQuizBestMs", String(elapsedMs));
      const s = (elapsedMs / 1000).toFixed(1);
      document.getElementById("record-time").textContent =
        "Best (perfect): " + s + " s";
    }
  }
  
  //Quiz timer
  function startTimer() {
    quizState.startTime = performance.now();
    quizState.timerId = setInterval(function () {
      const elapsed = performance.now() - quizState.startTime;
      const s = (elapsed / 1000).toFixed(1);
      document.getElementById("elapsed-time").textContent = "Time: " + s + " s";
    }, 100);
  }
  
  //stops the timer when done
  function stopTimer() {
    if (quizState.timerId != null) {
      clearInterval(quizState.timerId);
      quizState.timerId = null;
    }
  }
  
  //animation for extra credit
  function flashMap(correct) {
    const el = document.getElementById("campus-map");
    el.classList.remove("flash-correct");
    el.classList.remove("flash-wrong");
    void el.offsetWidth;
    el.classList.add(correct ? "flash-correct" : "flash-wrong");
  }
  
  //clears all the rectangles and dots drawn on during playtime
  function clearOverlays() {
    quizState.rectangles.forEach(function (r) {
      r.setMap(null);
    });
    quizState.rectangles = [];
    quizState.clickMarkers.forEach(function (m) {
      m.setMap(null);
    });
    quizState.clickMarkers = [];
  }
  
  //shows the rectangle on the map
  function drawRectangle(bounds, color) {
    const rect = new google.maps.Rectangle({
      map: map,
      bounds: bounds,
      strokeColor: color,
      strokeOpacity: 0.9,
      strokeWeight: 2,
      fillColor: color,
      fillOpacity: 0.25
    });
    quizState.rectangles.push(rect);
  }
  
  //the little circle marker shown for where you clicked, this made it easier to hardcode coordinates
  function addClickMarker(latLng) {
    const marker = new google.maps.Marker({
      position: latLng,
      map: map,
      icon: {
        path: google.maps.SymbolPath.CIRCLE,
        scale: 4,
        fillColor: "#111",
        fillOpacity: 0.9,
        strokeColor: "#fff",
        strokeWeight: 1
      }
    });
    quizState.clickMarkers.push(marker);
  }
  
  //updating various quiz information
  function updateScoreLine() {
    const total = quizState.order.length;
    const s = "Score: " + quizState.score + " / " + total;
    document.getElementById("quiz-score").textContent = s;
  }
  
  function updateStatusText(text) {
    document.getElementById("game-status").textContent = text;
  }
  
  function setCurrentQuestionUI() {
    const current = quizState.order[quizState.currentIndex];
    const qText = current.prompt;
    document.getElementById("active-question").textContent = qText;
    const listItems = document.querySelectorAll("#location-list li");
    listItems.forEach(function (li, idx) {
      li.classList.remove("current");
      if (idx === quizState.currentIndex) {
        li.classList.add("current");
      }
    });
  }
  
  //renders each of the attributes on quizstate
  function renderQuestionList() {
    const list = document.getElementById("location-list");
    list.innerHTML = "";
    quizState.order.forEach(function (loc) {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.className = "label";
      label.textContent = loc.name;
      li.appendChild(label);
      const flag = document.createElement("span");
      flag.className = "flag";
      flag.textContent = "";
      li.appendChild(flag);
      list.appendChild(li);
    });
  }
  
  function markQuestionResult(correct) {
    const listItems = document.querySelectorAll("#location-list li");
    const li = listItems[quizState.currentIndex];
    if (!li) return;
    const flag = li.querySelector(".flag");
    li.classList.remove("current");
    if (correct) {
      li.classList.add("correct");
      flag.textContent = "Correct";
    } else {
      li.classList.add("incorrect");
      flag.textContent = "Wrong";
    }
  }
  
  function showFinal(elapsedMs) {
    const total = quizState.order.length;
    const wrong = total - quizState.score;
    const summary = quizState.score + " Correct, " + wrong + " Incorrect";
    const seconds = (elapsedMs / 1000).toFixed(1);
    document.getElementById("quiz-summary").textContent = summary;
    document.getElementById("quiz-duration").textContent =
      "Total time: " + seconds + " s";
    updateStatusText("Quiz finished. Click Play Again to retry.");
    saveBestIfNeeded(elapsedMs);
  }
  
  function handleMapDoubleClick(event) {
    if (!quizState.started) {
      quizState.started = true;
      startTimer();
    }
    const loc = quizState.order[quizState.currentIndex];
    const inBounds = insideBounds(event.latLng, loc.bounds);
    addClickMarker(event.latLng);
    drawRectangle(loc.bounds, inBounds ? "#2b8a3e" : "#b02a37");
    markQuestionResult(inBounds);
    if (inBounds) {
      quizState.score += 1;
      updateStatusText("Your answer is correct.");
    } else {
      updateStatusText("Sorry, wrong location.");
    }
    updateScoreLine();
    flashMap(inBounds);
    if (quizState.currentIndex < quizState.order.length - 1) {
      quizState.currentIndex += 1;
      setCurrentQuestionUI();
    } else {
      stopTimer();
      const elapsed = performance.now() - quizState.startTime;
      showFinal(elapsed);
    }
  }
  
  function showHint() {
    if (quizState.currentIndex >= quizState.order.length) return;
    const loc = quizState.order[quizState.currentIndex];
    const hintRect = new google.maps.Rectangle({
      map: map,
      bounds: loc.bounds,
      strokeColor: "#2f4f60",
      strokeOpacity: 0.9,
      strokeWeight: 2,
      fillColor: "#2f4f60",
      fillOpacity: 0.18
    });
    setTimeout(function () {
      hintRect.setMap(null);
    }, 900);
  }
  
  function resetQuiz() {
    clearOverlays();
    stopTimer();
    quizState.order = shuffle(locations);
    quizState.currentIndex = 0;
    quizState.score = 0;
    quizState.started = false;
    quizState.startTime = 0;
    document.getElementById("elapsed-time").textContent = "Time: 0.0 s";
    document.getElementById("quiz-summary").textContent = "";
    document.getElementById("quiz-duration").textContent = "";
    updateScoreLine();
    renderQuestionList();
    setCurrentQuestionUI();
    updateStatusText("Double-click the map to start.");
  }
  
  //Gets the google map from the API
  function initMap() {
    map = new google.maps.Map(document.getElementById("campus-map"), {
      center: { lat: 34.2397, lng: -118.5289 },
      zoom: 17,
      disableDefaultUI: true,
      draggable: false,
      scrollwheel: false,
      disableDoubleClickZoom: true,
      gestureHandling: "none",
      keyboardShortcuts: false,
      styles: [
        {
          featureType: "poi",
          elementType: "labels",
          stylers: [{ visibility: "off" }]
        }
      ]
    });
  
    /*
    I had to use this to get the hard-coded coordinates
    map.addListener("click", e => {
      console.log("click at:", e.latLng.lat(), e.latLng.lng());
    }); 
    */
  
    quizState.order = shuffle(locations);
    renderQuestionList();
    setCurrentQuestionUI();
    updateScoreLine();
    loadBest();
    map.addListener("dblclick", handleMapDoubleClick);
    document.getElementById("help-btn").addEventListener("click", showHint);
    document.getElementById("replay-btn").addEventListener("click", resetQuiz);
    updateStatusText("Double-click the map to start.");
  }
  
  window.initMap = initMap;
  