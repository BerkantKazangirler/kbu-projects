// 1. API, durum ve yardımcı fonksiyonlar
const API = "https://www.apicountries.com/countries";
const $ = (id) => document.getElementById(id);
let countries = [];
let limit = 24;

const regions = {
  Africa: "Afrika",
  Americas: "Amerika",
  Asia: "Asya",
  Europe: "Avrupa",
  Oceania: "Okyanusya",
  Antarctic: "Antarktika",
  Antarctica: "Antarktika",
  Polar: "Kutup bölgeleri",
  "Antarctic Ocean": "Antarktika Okyanusu",
};
const namesTR = new Intl.DisplayNames(["tr"], { type: "region" });
function countryName(c) {
  return /^[A-Z]{2}$/.test(c.alpha2Code || "")
    ? namesTR.of(c.alpha2Code) || c.name
    : c.name;
}
function searchText(text) {
  return text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");
}
function regionGroup(region) {
  return ["Polar", "Antarctic", "Antarctica", "Antarctic Ocean"].includes(
    region,
  )
    ? "Polar"
    : region;
}
function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// 2. API'den verileri al
async function loadCountries() {
  $("refresh").disabled = true;
  $("status").textContent = "Ülkeler yükleniyor…";
  try {
    const response = await fetch(API);
    if (!response.ok) throw new Error("HTTP " + response.status);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Beklenmeyen veri");
    countries = data
      .filter((c) => typeof c.name === "string")
      .sort((a, b) => countryName(a).localeCompare(countryName(b), "tr"));
    limit = 24;
    render();
  } catch (error) {
    $("status").textContent =
      "Veri alınamadı. İnterneti kontrol edip Yenile'ye bas.";
    console.error(error);
  } finally {
    $("refresh").disabled = false;
  }
}

// 3. Ülke kartları ve filtreler
function createCard(c) {
  const col = element("div", "col");
  const card = element("article", "card h-100");
  const img = element("img", "flag");
  img.alt = countryName(c) + " bayrağı";
  img.loading = "lazy";
  img.onerror = () => {
    img.onerror = null;
    img.src = "icons/icon-192.png";
  };
  const code = c.alpha2Code?.toLowerCase();
  img.src = /^[a-z]{2}$/.test(code || "")
    ? "https://flagcdn.com/w320/" + code + ".png"
    : "icons/icon-192.png";
  const body = element("div", "card-body");
  const title = element("h2", "h5 card-title", countryName(c));
  const capital = element(
    "p",
    "mb-1",
    "Başkent: " + (c.capital || "Belirtilmemiş"),
  );
  const region = element(
    "p",
    "mb-1",
    "Bölge: " + (regions[c.region] || c.region || "Belirtilmemiş"),
  );
  const population = element(
    "p",
    "mb-0 text-secondary",
    "Nüfus: " +
      (typeof c.population === "number"
        ? c.population.toLocaleString("tr-TR")
        : "Bilinmiyor"),
  );
  body.append(title, capital, region, population);
  card.append(img, body);
  col.append(card);
  return col;
}
function render() {
  const query = searchText($("search").value.trim());
  const region = $("region").value;
  const list = countries.filter((c) => {
    const matchName = searchText(c.name + " " + countryName(c)).includes(query);
    return matchName && (!region || regionGroup(c.region) === region);
  });
  $("cards").replaceChildren(...list.slice(0, limit).map(createCard));
  $("status").textContent = list.length
    ? list.length + " kayıt bulundu."
    : "Sonuç bulunamadı.";
  $("more").hidden = list.length <= limit;
}
function resetFilter() {
  limit = 24;
  render();
}
$("search").addEventListener("input", resetFilter);
$("region").addEventListener("change", resetFilter);
$("more").addEventListener("click", () => {
  limit += 24;
  render();
});
$("refresh").addEventListener("click", loadCountries);

// 4. Masaüstüne yükleme
let installPrompt = null;
const installButton = $("install");
function showInstallInfo(message) {
  $("installInfo").textContent = message;
  $("installInfo").hidden = false;
}
function markInstalled() {
  installPrompt = null;
  installButton.textContent = "✓ TravelGo yüklendi";
  installButton.disabled = true;
  showInstallInfo("Uygulamayı ayrı bir pencere olarak kullanabilirsin.");
}
if (window.matchMedia("(display-mode: standalone)").matches) markInstalled();

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.disabled = false;
  installButton.textContent = "⬇ Masaüstüne yükle";
  showInstallInfo("TravelGo yüklenmeye hazır. Yükleme düğmesine bas.");
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) {
    showInstallInfo(
      "Chrome/Edge menüsünden uygulama yükleme seçeneğini kontrol et. " +
        "PWA hazır değilse HTTPS/localhost, manifest ve ikonları kontrol et; " +
        "normal tarayıcı profilinde biraz etkileşim kurup yeniden dene.",
    );
    return;
  }
  const prompt = installPrompt;
  installPrompt = null;
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "dismissed") {
      showInstallInfo(
        "Yükleme iptal edildi. Tarayıcı menüsünden tekrar deneyebilirsin.",
      );
    }
  } catch (error) {
    showInstallInfo("Kurulum açılamadı. Tarayıcının uygulama menüsünü dene.");
  }
});
window.addEventListener("appinstalled", markInstalled);

// 5. Bağlantı durumu ve Service Worker
function connection() {
  $("connection").textContent = navigator.onLine
    ? "Ağ bağlantısı var"
    : "Çevrimdışı";
}
window.addEventListener("online", connection);
window.addEventListener("offline", connection);
connection();

async function start() {
  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("./sw.js");
      await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 1000);
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true },
          );
        });
      }
    } catch (error) {
      console.warn("Service Worker:", error);
    }
  }
  loadCountries();
}
start();
