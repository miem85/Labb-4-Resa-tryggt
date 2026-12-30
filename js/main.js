(() => {
  const destination = document.querySelector("#destination");
  const continueButton = document.querySelector("#continue-booking");
  const hint = document.querySelector("#destination-hint");

  if (!destination || !continueButton || !hint) {
    return;
  }

  // Läs upp en ändrad status utan att flytta besökarens fokus.
  hint.setAttribute("role", "status");

  function updateContinueButton() {
    const hasDestination = destination.validity.valid;

    continueButton.disabled = !hasDestination;

    const message = hasDestination
      ? "Resmål valt. Du kan fortsätta."
      : "Välj ett resmål för att fortsätta.";

    if (hint.textContent !== message) {
      hint.textContent = message;
    }
  }

  destination.addEventListener("change", updateContinueButton);

  // Uppdatera även när webbläsaren återställer sidan via Bakåt.
  window.addEventListener("pageshow", updateContinueButton);
  updateContinueButton();
})();
(() => {
  const destinations = {
    kulturhuset: "Kulturhuset, Munkfors",
    biblioteket: "Biblioteket, Munkfors",
  };

  const companions = {
    none: "Ingen medresenär eller ledsagare",
    passenger: "En medresenär",
    escort: "En ledsagare",
  };

  const draftKey = "resa-tryggt:enkelresa";
  const params = new URLSearchParams(window.location.search);
  const destination = params.get("destination");
  const validDestination = Object.hasOwn(destinations, destination);

  function readDraft() {
    try {
      return JSON.parse(sessionStorage.getItem(draftKey));
    } catch {
      return null;
    }
  }

  // Steg 1: återställ valt resmål om Birgitta går tillbaka från steg 2.
  const singleTripForm = document.querySelector("#single-trip-form");
  if (singleTripForm) {
    const select = singleTripForm.elements.namedItem("destination");

    if (validDestination) {
      select.value = destination;
      select.dispatchEvent(new Event("change"));
    }

    singleTripForm.addEventListener("submit", () => {
      // En ny bokning ska inte ärva instruktionen från en tidigare resa.
      if (!validDestination || select.value !== destination) {
        try {
          sessionStorage.removeItem(draftKey);
        } catch {
          // Steg 1 fungerar utan lagring.
        }
      }
    });
  }

  // Steg 2: för vidare resmålet och spara fritexten utanför webbadressen.
  const optionsForm = document.querySelector("#trip-options-form");
  if (optionsForm && validDestination) {
    const note = document.querySelector("#driver-note");
    const backLink = document.querySelector("#back-to-single-trip");
    const draft = readDraft();

    document.querySelector("#trip-destination").value = destination;
    backLink.href = "enkelresa.html?" + new URLSearchParams({ destination });

    if (draft?.destination === destination) {
      note.value = draft.note;
      if (Object.hasOwn(companions, draft.companion)) {
        optionsForm.elements.namedItem("companion").value = draft.companion;
      }
    }

    note.addEventListener("input", () => note.setCustomValidity(""));

    optionsForm.addEventListener("submit", (event) => {
      const instruction = note.value.trim();

      try {
        sessionStorage.setItem(
          draftKey,
          JSON.stringify({
            destination,
            companion: optionsForm.elements.namedItem("companion").value,
            note: instruction,
          }),
        );
      } catch {
        if (instruction) {
          event.preventDefault();
          note.setCustomValidity(
            "Instruktionen kan inte sparas i den här fliken. " +
              "Ta bort texten om du vill fortsätta utan instruktion.",
          );
          note.reportValidity();
        }
      }
    });
  }

  // Steg 3: visa det Birgitta valde och skrev, inte exempelvärden.
  const review = document.querySelector("#booking-review");
  const companion = params.get("companion");

  if (review && validDestination && Object.hasOwn(companions, companion)) {
    const draft = readDraft();
    const instruction = draft?.destination === destination ? draft.note : "";

    document.querySelector("#review-destination").textContent =
      destinations[destination];
    document.querySelector("#review-companion").textContent =
      companions[companion];
    // Exempelresa inom en zon. Medresenären räknas som vuxen i demon.
    const ownFare = 52;
    const companionFare = companion === "passenger" ? ownFare : 0;
    const total = ownFare + companionFare;

    const fareDetails = {
      none: "Birgitta: 52 kr",
      passenger: "Birgitta: 52 kr + vuxen medresenär: 52 kr",
      escort: "Birgitta: 52 kr + beviljad ledsagare: 0 kr",
    };

    const fareSummary = review.querySelector(".notice:not(#review-warning) p");
    fareSummary.textContent =
      total +
      " kr totalt · " +
      fareDetails[companion] +
      " · samlingsfaktura (exempel)";
    const notePreview = document.querySelector("#review-driver-note");
    notePreview.replaceChildren();

    // Visa radbrytningarna från skrivfältet och behandla texten som text, inte HTML.
    for (const line of (instruction || "Ingen instruktion angiven.").split(
      "\n",
    )) {
      const paragraph = document.createElement("p");
      paragraph.textContent = line;
      notePreview.append(paragraph);
    }

    document.querySelector("#back-to-trip-options").href =
      "anpassa.html?" + new URLSearchParams({ destination });
    document.querySelector("#review-warning").hidden = true;
    document.querySelector("#confirm-booking").disabled = false;
  }
})();
(() => {
  const bookingKey = "resa-tryggt:bekraftad-resa";
  const confirmButton = document.querySelector("#confirm-booking");

  if (confirmButton) {
    confirmButton.form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (confirmButton.disabled) return;

      const params = new URLSearchParams(window.location.search);
      const booking = {
        reference: "DEMO-" + Date.now().toString(36).toUpperCase(),
        destination: document.querySelector("#review-destination").textContent,
        destinationId: params.get("destination"),
        companion: params.get("companion"),
        pickupDate: "2026-12-18",
        pickupTime: "10:00",
        status: "booked",
      };

      try {
        sessionStorage.setItem(bookingKey, JSON.stringify(booking));
      } catch {
        const warning = document.querySelector("#review-warning");
        warning.setAttribute("role", "alert");
        warning.hidden = false;
        warning.textContent =
          "Demobokningen kunde inte sparas i den här fliken.";
        return;
      }

      // Bara bokningsnumret hamnar i webbadressen, inte instruktionen.
      const confirmationUrl = new URL("bekraftelse.html", window.location.href);
      confirmationUrl.searchParams.set("bokning", booking.reference);
      window.location.assign(confirmationUrl.href);
    });
  }

  const confirmation = document.querySelector("#confirmation-content");
  if (!confirmation) return;

  let booking;

  try {
    booking = JSON.parse(sessionStorage.getItem(bookingKey));
  } catch {
    return;
  }

  // Utan ett matchande nummer visas sidans vanliga tomläge.
  const reference = new URLSearchParams(window.location.search).get("bokning");
  if (!booking || !reference || booking.reference !== reference) return;

  document.querySelector("#confirmation-title").textContent = "Resan är bokad";
  document.querySelector("#confirmation-reference").textContent =
    booking.reference;
  document.querySelector("#confirmation-destination").textContent =
    booking.destination;
  document.querySelector("#confirmation-empty").hidden = true;
  confirmation.hidden = false;
  document.title = "Resan är bokad | Resa tryggt";
})();
(() => {
  const tripCard = document.querySelector("#booked-trip");
  const emptyState = document.querySelector("#trips-empty");

  if (!tripCard || !emptyState) return;

  const dateFormat = new Intl.DateTimeFormat("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  function showBookedTrip() {
    let booking = null;

    try {
      booking = JSON.parse(
        sessionStorage.getItem("resa-tryggt:bekraftad-resa"),
      );
    } catch {
      // Om bokningen inte går att läsa visar vi sidans tomläge.
    }

    const pickupValue = booking
      ? booking.pickupDate + "T" + booking.pickupTime
      : "";
    const pickup = new Date(pickupValue);

    if (
      !booking?.reference ||
      !booking.destination ||
      Number.isNaN(pickup.getTime())
    ) {
      tripCard.hidden = true;
      emptyState.hidden = false;
      return;
    }

    // Skilj aktiva resor från avbokade resor med både text och färg.
    const isCancelled = booking.status === "cancelled";

    document.querySelector("#trip-status").textContent = isCancelled
      ? "Avbokad"
      : "Bokad";

    document.querySelector("#booked-trip-title").textContent = isCancelled
      ? "Din avbokade resa"
      : "Din bokade resa";

    tripCard
      .querySelector("article")
      .classList.toggle("warning-card", isCancelled);
    document.querySelector("#trip-reference").textContent = booking.reference;
    document.querySelector("#trip-destination-label").textContent =
      booking.destination;

    const pickupTime = document.querySelector("#trip-pickup");
    pickupTime.dateTime = pickupValue;
    pickupTime.textContent =
      dateFormat.format(pickup) +
      " kl. " +
      booking.pickupTime.replace(":", ".");

    const detailsUrl = new URL("resedetaljer.html", window.location.href);
    detailsUrl.searchParams.set("bokning", booking.reference);
    document.querySelector("#trip-details-link").href = detailsUrl.href;

    emptyState.hidden = true;
    tripCard.hidden = false;
  }

  showBookedTrip();

  // Läs in bokningen på nytt när besökaren kommer tillbaka med Bakåt.
  window.addEventListener("pageshow", showBookedTrip);
})();
// Resedetaljer: visa den sparade bokningen och tillgängliga åtgärder.
(() => {
  const content = document.querySelector("#details-content");
  const emptyState = document.querySelector("#details-empty");

  // Kör bara koden på resedetaljer.html.
  if (!content || !emptyState) return;

  const title = document.querySelector("#details-title");
  const actions = document.querySelector("#details-actions");
  const bookingKey = "resa-tryggt:bekraftad-resa";

  const dateFormat = new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
  });

  function showTripDetails() {
    let booking = null;

    try {
      booking = JSON.parse(sessionStorage.getItem(bookingKey));
    } catch {
      // Visa tomläget om bokningen inte kan läsas.
    }

    const reference = new URLSearchParams(location.search).get("bokning");
    const pickupValue = booking
      ? `${booking.pickupDate}T${booking.pickupTime}`
      : "";
    const pickup = new Date(pickupValue);

    // Kontrollera att uppgifterna tillhör rätt bokning.
    if (
      !booking?.reference ||
      !booking.destination ||
      (reference !== null && reference !== booking.reference) ||
      Number.isNaN(pickup.getTime()) ||
      !["booked", "cancelled"].includes(booking.status)
    ) {
      title.textContent = "Resedetaljer";
      content.hidden = true;
      actions.hidden = true;
      emptyState.hidden = false;
      return;
    }

    const isCancelled = booking.status === "cancelled";

    title.textContent = `Resa ${dateFormat.format(pickup)}`;
    document.querySelector("#details-route").textContent =
      `Hem till ${booking.destination}.`;
    document.querySelector("#details-status").textContent = isCancelled
      ? "Avbokad"
      : "Bokad";
    document.querySelector("#details-reference").textContent =
      booking.reference;

    const time = document.querySelector("#details-pickup");
    time.dateTime = pickupValue;
    time.textContent = booking.pickupTime.replace(":", ".");

    // En avbokad resa ska inte kunna ändras eller avbokas igen.
    document.querySelector("#details-pickup-row").hidden = isCancelled;
    actions.hidden = isCancelled;

    // Skicka med bokningsnumret, inte personuppgifter.
    const params = new URLSearchParams({ bokning: booking.reference });
    document.querySelector("#change-trip-link").href =
      `andra-resa.html?${params}`;
    document.querySelector("#cancel-trip-link").href =
      `avboka-resa.html?${params}`;

    emptyState.hidden = true;
    content.hidden = false;
  }

  showTripDetails();

  // Läs in aktuell status även när besökaren använder Bakåt.
  window.addEventListener("pageshow", showTripDetails);
})();
// Avbokning av en befintlig demoresa.
(() => {
  const form = document.querySelector("#cancel-form");
  if (!form) return;

  const bookingKey = "resa-tryggt:bekraftad-resa";
  const reference = new URLSearchParams(location.search).get("bokning");
  const title = document.querySelector("#cancel-title");
  const breadcrumb = document.querySelector("#cancel-breadcrumb");
  const emptyState = document.querySelector("#cancel-empty");
  const content = document.querySelector("#cancel-content");
  const confirmation = document.querySelector("#cancel-confirmation");
  const error = document.querySelector("#cancel-error");

  const dateFormat = new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
  });

  // Läs endast den bokning som matchar numret i webbadressen.
  function readBooking() {
    try {
      const booking = JSON.parse(sessionStorage.getItem(bookingKey));
      const pickup = new Date(`${booking?.pickupDate}T${booking?.pickupTime}`);

      if (
        booking?.reference &&
        booking.reference === reference &&
        booking.destination &&
        !Number.isNaN(pickup.getTime()) &&
        ["booked", "cancelled"].includes(booking.status)
      ) {
        return booking;
      }
    } catch {
      // Om lagringen inte kan läsas visas tomläget.
    }
    return null;
  }

  function fillPickup(element, booking) {
    const value = `${booking.pickupDate}T${booking.pickupTime}`;
    element.dateTime = value;
    element.textContent = `${dateFormat.format(new Date(value))} kl. ${booking.pickupTime.replace(":", ".")}`;
  }

  function renderCancellation() {
    const booking = readBooking();

    emptyState.hidden = !!booking;
    content.hidden = true;
    confirmation.hidden = true;

    title.textContent = "Avboka resan?";
    breadcrumb.textContent = "Avboka resan";
    document.title = "Avboka resan | Resa tryggt";

    if (!booking) return;

    const route = `Hem till ${booking.destination}.`;

    // Visa bekräftelsen även efter att sidan laddas om.
    if (booking.status === "cancelled") {
      title.textContent = "Resan är avbokad";
      breadcrumb.textContent = "Resan är avbokad";
      document.title = "Resan är avbokad | Resa tryggt";
      document.querySelector("#cancelled-reference").textContent =
        booking.reference;
      document.querySelector("#cancelled-route").textContent = route;
      fillPickup(document.querySelector("#cancelled-pickup"), booking);
      confirmation.hidden = false;
      return;
    }

    document.querySelector("#cancel-route").textContent = route;
    document.querySelector("#cancel-reference").textContent = booking.reference;
    fillPickup(document.querySelector("#cancel-pickup"), booking);

    const params = new URLSearchParams({ bokning: booking.reference });
    document.querySelector("#keep-trip-link").href =
      `resedetaljer.html?${params}`;
    content.hidden = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const booking = readBooking();

    if (!booking || booking.status !== "booked") {
      renderCancellation();
      return;
    }

    // Behåll reseuppgifterna och bokningsnumret, men ändra statusen.
    booking.status = "cancelled";

    try {
      sessionStorage.setItem(bookingKey, JSON.stringify(booking));
    } catch {
      error.hidden = false;
      error.textContent = "Resan kunde inte avbokas. Försök igen.";
      return;
    }

    error.hidden = true;
    renderCancellation();

    // Flytta fokus till bekräftelserubriken för tangentbord och skärmläsare.
    title.focus();
  });

  renderCancellation();
  window.addEventListener("pageshow", renderCancellation);
})();
// Dashboard: visa endast en aktiv bokning som nästa resa.
(() => {
  const emptyState = document.querySelector("#next-trip-empty");
  const tripCard = document.querySelector("#next-trip-booked");
  if (!emptyState || !tripCard) return;

  const bookingKey = "resa-tryggt:bekraftad-resa";
  const dateFormat = new Intl.DateTimeFormat("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  function updateNextTrip() {
    let booking = null;

    try {
      booking = JSON.parse(sessionStorage.getItem(bookingKey));
    } catch {
      // Vid otillgänglig lagring visas tomläget.
    }

    const pickup = new Date(`${booking?.pickupDate}T${booking?.pickupTime}`);

    if (
      !booking?.reference ||
      !booking.destination ||
      booking.status !== "booked" ||
      Number.isNaN(pickup.getTime())
    ) {
      emptyState.hidden = false;
      tripCard.hidden = true;
      return;
    }

    const date = document.querySelector("#next-trip-date");
    const time = document.querySelector("#next-trip-time");
    const formattedDate = dateFormat.format(pickup);

    date.dateTime = booking.pickupDate;
    date.textContent =
      formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
    time.dateTime = booking.pickupTime;
    time.textContent = booking.pickupTime.replace(":", ".");

    document.querySelector("#next-trip-destination").textContent =
      booking.destination;

    const params = new URLSearchParams({ bokning: booking.reference });
    document.querySelector("#next-trip-link").href =
      `resedetaljer.html?${params}`;

    emptyState.hidden = true;
    tripCard.hidden = false;
  }

  updateNextTrip();
  window.addEventListener("pageshow", updateNextTrip);
})();
