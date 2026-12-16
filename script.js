
const COUNTRIES_DATA_URL =
  "https://raw.githubusercontent.com/mledoze/countries/master/countries.json";
const WEATHER_API = "https://api.open-meteo.com/v1/forecast";

let countries = [];
let selectedCountry = null;
let countryLayers = {};
let geoLayer = null;
let clockInterval = null;
let toastTimer = null;

// ELEMENTS
const $ = id => document.getElementById(id);

const searchInput = $("countrySearch");
const searchResults = $("searchResults");


 // MAP
const map = L.map("worldMap", {
  zoomControl: true,
  minZoom: 2,
  maxZoom: 7,
  worldCopyJump: true
}).setView([20, 0], 2);

L.tileLayer(
  "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
  {
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: "abc",
    maxZoom: 19
  }
).addTo(map);


 L.tileLayer(
  "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
  {
    attribution: '&copy; OpenStreetMap contributors',
    subdomains: "abc",
    maxZoom: 19
  }
).addTo(map);
// COUNTRY MAP STYLE
function countryStyle() {
  return {
    color: "#456477",
    weight: 0.6,
    fillColor: "#142b3b",
    fillOpacity: 0.12
  };
}

function selectedStyle() {
  return {
    color: "#53c7df",
    weight: 2,
    fillColor: "#53c7df",
    fillOpacity: 0.35
  };
}

// INITIALIZATION
async function initialize() {
  $("todayDate").textContent = new Date().toLocaleDateString(
    "en-US",
    { weekday: "short", month: "short", day: "numeric", year: "numeric" }
  );

  try {
    $("countryStatus").textContent = "CONNECTING TO GLOBAL DATA...";

   const response = await fetch(COUNTRIES_DATA_URL);

if (!response.ok) {
  throw new Error("Could not load country data.");
}

countries = await response.json();

    countries.sort((a, b) =>
      a.name.common.localeCompare(b.name.common)
    );

    updateGlobalStatistics();
    await loadWorldMap();

    $("countryStatus").textContent = "GLOBAL DATA CONNECTED";

    // Initial country
    const morocco = countries.find(country => country.cca3 === "MAR");

    if (morocco) {
      selectCountry(morocco);
    } else if (countries.length) {
      selectCountry(countries[0]);
    }

  } catch (error) {
    console.error(error);
    $("countryStatus").textContent = "CONNECTION ERROR";
    showToast("Unable to load data. Check your internet connection.");
  }
}

// LOAD WORLD MAP
async function loadWorldMap() {
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson"
    );

    if (!response.ok) throw new Error("Map unavailable");

    const geoData = await response.json();

    geoLayer = L.geoJSON(geoData, {
      style: countryStyle,

      onEachFeature: function(feature, layer) {
        const properties = feature.properties || {};

        const code =
          properties["ISO3166-1-Alpha-3"] ||
          properties.ISO_A3 ||
          properties.ADM0_A3 ||
          properties.iso_a3;

        const name =
          properties.name ||
          properties.ADMIN ||
          properties.NAME ||
          "Unknown country";

        countryLayers[code] = layer;

        layer.bindTooltip(name, {
          sticky: true,
          className: "country-tooltip"
        });

        layer.on({
          mouseover: function() {
            if (selectedCountry?.cca3 !== code) {
              layer.setStyle({
                fillColor: "#53c7df",
                fillOpacity: 0.3,
                color: "#53c7df",
                weight: 1.5
              });
            }
          },

          mouseout: function() {
            if (selectedCountry?.cca3 !== code) {
              layer.setStyle(countryStyle());
            }
          },

          click: function() {
            const country = countries.find(c => c.cca3 === code);

            if (country) {
              selectCountry(country);
            } else {
              showToast("Information for this territory is unavailable.");
            }
          }
        });
      }
    }).addTo(map);

  } catch (error) {
    console.error("Map error:", error);
    showToast("The world map could not be loaded.");
  }
}

// SELECT COUNTRY
function selectCountry(country) {
  if (!country) return;

  selectedCountry = country;

  searchResults.classList.remove("active");
  searchInput.value = "";

  // Flag
  const flag = $("countryFlag");
  flag.innerHTML = "";

  if (country.flags?.svg || country.flags?.png) {
    const img = document.createElement("img");
    img.src = country.flags.svg || country.flags.png;
    img.alt = `${country.name.common} flag`;
    flag.appendChild(img);
  } else {
    flag.textContent = "🌍";
  }

  // Main information
  $("countryName").textContent = country.name.common;
  $("countryOfficial").textContent =
    country.name.official || country.name.common;

  $("capital").textContent =
    country.capital?.join(", ") || "N/A";

  $("continent").textContent =
    country.region || "N/A";

  $("population").textContent =
    country.population != null
      ? country.population.toLocaleString("en-US")
      : "N/A";

  $("area").textContent =
    country.area != null
      ? country.area.toLocaleString("en-US") + " km²"
      : "N/A";

  const currencies = country.currencies
    ? Object.values(country.currencies)
        .map(c => `${c.name} (${c.symbol || "—"})`)
        .join(", ")
    : "N/A";

  $("currency").textContent = currencies;

  const languages = country.languages
    ? Object.values(country.languages).join(", ")
    : "N/A";

  $("languages").textContent = languages;

  $("countryCode").textContent = country.cca3 || "N/A";

  // Map link
  if (country.latlng?.length === 2) {
    $("mapLink").href =
      `https://www.google.com/maps?q=${country.latlng[0]},${country.latlng[1]}`;
  } else {
    $("mapLink").href = "https://www.google.com/maps";
  }

  // Reset selected map styles
  if (geoLayer) {
    geoLayer.setStyle(countryStyle());
  }

  const selectedLayer = countryLayers[country.cca3];

  if (selectedLayer && geoLayer) {
    selectedLayer.setStyle(selectedStyle());

    try {
      map.flyToBounds(selectedLayer.getBounds(), {
        padding: [40, 40],
        duration: 1.2,
        maxZoom: 5
      });
    } catch (error) {
      console.log("Map navigation unavailable.");
    }

    if (selectedLayer.bringToFront) {
      selectedLayer.bringToFront();
    }
  } else if (country.latlng?.length === 2) {
    map.flyTo(country.latlng, 4, { duration: 1.2 });
  }

  // Weather and time
  loadWeather(country);
  updateLocalTime();

  if (clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(updateLocalTime, 1000);

  $("countryStatus").textContent = "COUNTRY SELECTED";
}

// SEARCH COUNTRIES
searchInput.addEventListener("input", function() {
  const query = this.value.trim().toLowerCase();

  if (!query) {
    searchResults.classList.remove("active");
    return;
  }

  const matches = countries
    .filter(country =>
      country.name.common.toLowerCase().includes(query) ||
      country.cca2?.toLowerCase() === query ||
      country.cca3?.toLowerCase() === query
    )
    .slice(0, 8);

  searchResults.innerHTML = "";

  if (!matches.length) {
    searchResults.innerHTML =
      '<div class="search-empty">No countries found.</div>';
  } else {
    matches.forEach(country => {
      const result = document.createElement("div");
      result.className = "search-result";

      const flag = document.createElement("img");
      flag.src = country.flags?.png || "";
      flag.alt = "";

      const name = document.createElement("span");
      name.textContent = country.name.common;

      result.append(flag, name);

      result.addEventListener("click", () => {
        selectCountry(country);
      });

      searchResults.appendChild(result);
    });
  }

  searchResults.classList.add("active");
});

// CLOSE SEARCH RESULTS
document.addEventListener("click", event => {
  if (!event.target.closest(".search-wrapper")) {
    searchResults.classList.remove("active");
  }
});

searchInput.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    searchResults.classList.remove("active");
  }

  if (event.key === "Enter") {
    const firstResult = searchResults.querySelector(".search-result");

    if (firstResult) firstResult.click();
  }
});

// GLOBAL STATISTICS
function updateGlobalStatistics() {
  $("totalCountries").textContent =
    countries.length.toLocaleString("en-US");

  const totalPopulation = countries.reduce(
    (sum, country) => sum + (country.population || 0),
    0
  );

  $("worldPopulation").textContent =
    (totalPopulation / 1_000_000_000).toFixed(2) + "B";

  const continents = new Set(
    countries
      .map(country => country.region)
      .filter(region => region && region !== "Antarctic")
  );

  $("totalContinents").textContent = continents.size;
}

// WEATHER
async function loadWeather(country) {
  $("temperature").textContent = "--°";
  $("weatherIcon").textContent = "◌";
  $("weatherDescription").textContent = "Loading weather...";
  $("windSpeed").textContent = "—";

  const capital = country.capital?.[0];

  if (!capital) {
    $("weatherDescription").textContent = "Capital unavailable";
    return;
  }

  try {
    const geoUrl =
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(capital)}&count=10&language=en&format=json`;

    const geoResponse = await fetch(geoUrl);

    if (!geoResponse.ok) throw new Error("Geocoding unavailable");

    const geoData = await geoResponse.json();

    const results = geoData.results || [];

    const location = results.find(item =>
      item.country_code === country.cca2
    ) || results[0];

    if (!location) {
      throw new Error("Capital location not found");
    }

    // Ignore outdated requests if user selected another country
    if (selectedCountry?.cca3 !== country.cca3) return;

    const weatherUrl =
      `${WEATHER_API}?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto`;

    const weatherResponse = await fetch(weatherUrl);

    if (!weatherResponse.ok) throw new Error("Weather unavailable");

    const weatherData = await weatherResponse.json();

    if (selectedCountry?.cca3 !== country.cca3) return;

    const current = weatherData.current;

    $("temperature").textContent =
      Math.round(current.temperature_2m) + "°";

    $("weatherIcon").textContent =
      getWeatherIcon(current.weather_code, current.is_day);

    $("weatherDescription").textContent =
      getWeatherDescription(current.weather_code);

    $("windSpeed").textContent =
      current.wind_speed_10m + " km/h";

  } catch (error) {
    console.error("Weather error:", error);

    if (selectedCountry?.cca3 === country.cca3) {
      $("weatherDescription").textContent =
        "Weather currently unavailable";
    }
  }
}

// WEATHER ICON
function getWeatherIcon(code, isDay) {
  if (code === 0) return isDay ? "☀️" : "🌙";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code <= 48) return "🌫️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "❄️";
  if (code <= 82) return "🌦️";
  if (code <= 86) return "🌨️";
  if (code <= 99) return "⛈️";
  return "🌡️";
}

// WEATHER DESCRIPTION
function getWeatherDescription(code) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code <= 48) return "Foggy conditions";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snowfall";
  if (code <= 82) return "Rain showers";
  if (code <= 86) return "Snow showers";
  if (code <= 99) return "Thunderstorms";
  return "Unknown conditions";
}

// LOCAL TIME
function updateLocalTime() {
  if (!selectedCountry) return;

  const timezone = selectedCountry.timezones?.[0];

  if (!timezone) {
    $("localTime").textContent = "--:--:--";
    $("timeZone").textContent = "Timezone unavailable";
    $("timeZoneShort").textContent = "N/A";
    return;
  }

  try {
    const now = new Date();

    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(now);

    $("localTime").textContent = time;
    $("timeZone").textContent = selectedCountry.capital?.[0] || "Local time";

    const zoneName = new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      timeZoneName: "short"
    }).formatToParts(now).find(part =>
      part.type === "timeZoneName"
    )?.value;

    $("timeZoneShort").textContent = zoneName || timezone;

  } catch (error) {
    $("localTime").textContent = "--:--:--";
    $("timeZone").textContent = "Timezone unavailable";
    $("timeZoneShort").textContent = timezone;
  }
}

// TOAST MESSAGE
function showToast(message) {
  const toast = $("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// START
initialize();
