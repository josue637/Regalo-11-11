const STORAGE_KEY = "mi-diario-seguro";
const ACCOUNTS_STORAGE_KEY = "mi-diario-cuentas";
const PBKDF2_ITERATIONS = 310_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const app = document.querySelector("#app");
const phoneOnly = document.querySelector("#phone-only");
const accessScreen = document.querySelector("#access-screen");
const journalScreen = document.querySelector("#journal-screen");
const loginVideo = document.querySelector("#login-video");
const journalVideo = document.querySelector("#journal-video");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const accessForm = document.querySelector("#access-form");
const passwordInput = document.querySelector("#password");
const confirmInput = document.querySelector("#confirm-password");
const confirmWrap = document.querySelector("#confirm-wrap");
const accessTitle = document.querySelector("#access-title");
const accessDescription = document.querySelector("#access-description");
const accessSubmit = document.querySelector("#access-submit");
const accessError = document.querySelector("#access-error");
const accessToggle = document.querySelector("#access-toggle");
const entryForm = document.querySelector("#entry-form");
const entryTitleInput = document.querySelector("#entry-title");
const entryBodyInput = document.querySelector("#entry-body");
const editorLabel = document.querySelector("#editor-label");
const cancelEditButton = document.querySelector("#cancel-edit");
const saveEntryButton = document.querySelector("#save-entry");
const entriesList = document.querySelector("#entries-list");
const entryCount = document.querySelector("#entry-count");
const todayDate = document.querySelector("#today-date");

let diaryKey = null;
let diaryAccountId = null;
let entries = [];
let diariesExist = false;
let creatingDiary = false;
let editingEntryId = null;

function onPhone() {
  return window.matchMedia("(max-width: 600px) and (pointer: coarse)").matches;
}

function updateDeviceView() {
  const phone = onPhone();
  phoneOnly.hidden = phone;
  app.hidden = !phone;
  if (!phone) lockDiary();
  updateLoginVideo();
}

function updateLoginVideo() {
  if (app.hidden || accessScreen.hidden || document.hidden || reducedMotion.matches) {
    loginVideo.pause();
    return;
  }

  if (loginVideo.paused) {
    loginVideo.play().catch(error => {
      if (error.name !== "NotAllowedError") {
        console.error("No se pudo reproducir el vídeo del inicio de sesión.", error);
      }
    });
  }
}

function updateJournalVideo() {
  const shouldPlay = !app.hidden && !journalScreen.hidden &&
    !document.hidden && !reducedMotion.matches;
  if (shouldPlay) {
    if (!journalVideo.hasAttribute("src")) {
      journalVideo.src = journalVideo.dataset.src;
    }
  } else {
    journalVideo.removeAttribute("src");
  }
}

function readStoredDiary() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw);
    if (typeof stored.salt !== "string" || typeof stored.iv !== "string" ||
        typeof stored.data !== "string") {
      throw new Error("El formato del diario no es válido.");
    }
    return stored;
  } catch (error) {
    throw new Error("No se pudo leer el diario guardado en este teléfono.", { cause: error });
  }
}

function readStoredAccounts() {
  const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
  if (raw) {
    try {
      const accounts = JSON.parse(raw);
      if (!Array.isArray(accounts) || accounts.some(account =>
        typeof account.id !== "string" || typeof account.salt !== "string" ||
        typeof account.iv !== "string" || typeof account.data !== "string"
      )) {
        throw new Error("El formato de los diarios no es válido.");
      }
      return accounts;
    } catch (error) {
      throw new Error("No se pudieron leer los diarios guardados en este teléfono.", { cause: error });
    }
  }

  const legacyDiary = readStoredDiary();
  return legacyDiary ? [{ id: "legacy", ...legacyDiary }] : [];
}

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptEntries(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(JSON.stringify(value))
  );
  return { iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(encrypted)) };
}

async function decryptEntries(key, stored) {
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(stored.iv) },
    key,
    base64ToBytes(stored.data)
  );
  const result = JSON.parse(decoder.decode(plaintext));
  if (!Array.isArray(result) || result.some(entry =>
    typeof entry.id !== "string" || typeof entry.body !== "string" ||
    typeof entry.title !== "string" || typeof entry.createdAt !== "string"
  )) {
    throw new Error("El contenido del diario no tiene un formato válido.");
  }
  return result;
}

async function saveDiary(nextEntries, key = diaryKey) {
  const encrypted = await encryptEntries(key, nextEntries);
  const accounts = readStoredAccounts();
  const accountIndex = accounts.findIndex(account => account.id === diaryAccountId);
  if (accountIndex < 0) throw new Error("No se encontró el diario que intentas guardar.");
  accounts[accountIndex] = { ...accounts[accountIndex], ...encrypted };
  localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  localStorage.removeItem(STORAGE_KEY);
}

function configureAccess() {
  try {
    diariesExist = readStoredAccounts().length > 0;
  } catch (error) {
    showAccessError(error.message);
    diariesExist = true;
  }
  creatingDiary = !diariesExist;
  updateAccessMode();
  todayDate.textContent = new Intl.DateTimeFormat("es", {
    day: "numeric", month: "long", year: "numeric"
  }).format(new Date());
}

function updateAccessMode() {
  confirmWrap.hidden = !creatingDiary;
  confirmInput.required = creatingDiary;
  accessTitle.textContent = creatingDiary
    ? (diariesExist ? "Un rincón\nnuevo." : "Tu refugio\nsecreto.")
    : "Qué alegría\nverte de nuevo.";
  accessDescription.textContent = creatingDiary
    ? (diariesExist
      ? "Crea una contraseña nueva para abrir tu propio diario privado en este teléfono. Los demás diarios no cambiarán."
      : "Crea una contraseña para guardar aquí tus pensamientos. Solo tú podrás abrir este pequeño refugio.")
    : "Escribe tu contraseña y vuelve a tu rincón entre la nieve.";
  accessSubmit.textContent = creatingDiary ? "Crear mi diario" : "Abrir mi diario";
  passwordInput.autocomplete = creatingDiary ? "new-password" : "current-password";
  accessToggle.hidden = !diariesExist;
  accessToggle.textContent = creatingDiary ? "Ya tengo un diario" : "Crear otro diario con contraseña";
}

function showAccessError(message) {
  accessError.textContent = message;
  accessError.hidden = false;
}

function clearAccessError() {
  accessError.textContent = "";
  accessError.hidden = true;
}

function lockDiary() {
  diaryKey = null;
  diaryAccountId = null;
  entries = [];
  resetEntryEditor();
  journalScreen.hidden = true;
  accessScreen.hidden = false;
  passwordInput.value = "";
  confirmInput.value = "";
  updateAccessMode();
  updateLoginVideo();
  updateJournalVideo();
}

function renderEntries() {
  entriesList.replaceChildren();
  entryCount.textContent = entries.length;

  if (entries.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Todavía no hay momentos guardados. Cuando quieras, empieza por escribir uno.";
    entriesList.append(empty);
    return;
  }

  for (const entry of entries) {
    const card = document.createElement("article");
    card.className = "entry-card";
    const top = document.createElement("div");
    top.className = "entry-card__top";
    const title = document.createElement("h3");
    title.textContent = entry.title || "Un momento de mi día";
    const date = document.createElement("time");
    date.dateTime = entry.createdAt;
    date.textContent = new Intl.DateTimeFormat("es", {
      day: "numeric", month: "short", year: "numeric"
    }).format(new Date(entry.createdAt));
    const body = document.createElement("p");
    body.textContent = entry.body;
    const actions = document.createElement("div");
    actions.className = "entry-card__actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit-button";
    edit.textContent = "Editar recuerdo";
    edit.addEventListener("click", () => editEntry(entry.id));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-button";
    remove.textContent = "Borrar momento";
    remove.addEventListener("click", () => deleteEntry(entry.id));
    top.append(title, date);
    actions.append(edit, remove);
    card.append(top, body, actions);
    entriesList.append(card);
  }
}

function resetEntryEditor() {
  editingEntryId = null;
  entryTitleInput.value = "";
  entryBodyInput.value = "";
  editorLabel.hidden = true;
  cancelEditButton.hidden = true;
  saveEntryButton.textContent = "Guardar recuerdo ✧";
}

function editEntry(id) {
  const entry = entries.find(item => item.id === id);
  if (!entry || !diaryKey) return;

  editingEntryId = entry.id;
  entryTitleInput.value = entry.title;
  entryBodyInput.value = entry.body;
  editorLabel.hidden = false;
  cancelEditButton.hidden = false;
  saveEntryButton.textContent = "Guardar cambios";
  entryForm.scrollIntoView({
    behavior: reducedMotion.matches ? "auto" : "smooth",
    block: "center"
  });
  entryTitleInput.focus({ preventScroll: true });
}

accessForm.addEventListener("submit", async event => {
  event.preventDefault();
  clearAccessError();
  accessSubmit.disabled = true;

  try {
    const password = passwordInput.value;
    if (creatingDiary) {
      if (password.length < 8) {
        throw new Error("Tu contraseña debe tener al menos 8 caracteres.");
      }
      if (password !== confirmInput.value) {
        throw new Error("Las contraseñas no coinciden.");
      }
      const accounts = readStoredAccounts();
      for (const account of accounts) {
        const existingKey = await deriveKey(password, base64ToBytes(account.salt));
        try {
          await decryptEntries(existingKey, account);
          throw new Error("Ya existe un diario con esa contraseña. Elige otra para mantenerlos separados.");
        } catch (error) {
          if (error instanceof DOMException && error.name === "OperationError") {
            continue;
          }
          throw error;
        }
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const newKey = await deriveKey(password, salt);
      const encrypted = await encryptEntries(newKey, []);
      const newAccountId = crypto.randomUUID();
      accounts.push({
        id: newAccountId,
        salt: bytesToBase64(salt),
        ...encrypted
      });
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
      localStorage.removeItem(STORAGE_KEY);
      diaryKey = newKey;
      diaryAccountId = newAccountId;
      entries = [];
      diariesExist = true;
      creatingDiary = false;
    } else {
      const accounts = readStoredAccounts();
      if (accounts.length === 0) {
        throw new Error("No se encontró ningún diario guardado en este teléfono.");
      }
      let unlocked = false;
      for (const account of accounts) {
        const key = await deriveKey(password, base64ToBytes(account.salt));
        try {
          entries = await decryptEntries(key, account);
          diaryKey = key;
          diaryAccountId = account.id;
          unlocked = true;
          break;
        } catch (error) {
          if (error instanceof DOMException && error.name === "OperationError") {
            continue;
          }
          throw error;
        }
      }
      if (!unlocked) throw new Error("La contraseña no es correcta.");
    }

    accessScreen.hidden = true;
    journalScreen.hidden = false;
    updateLoginVideo();
    updateJournalVideo();
    renderEntries();
    document.querySelector("#entry-body").focus();
  } catch (error) {
    showAccessError(error.message || "No se pudo abrir el diario. Inténtalo de nuevo.");
  } finally {
    accessSubmit.disabled = false;
    if (!accessScreen.hidden) updateAccessMode();
  }
});

accessToggle.addEventListener("click", () => {
  creatingDiary = !creatingDiary;
  clearAccessError();
  passwordInput.value = "";
  confirmInput.value = "";
  updateAccessMode();
  passwordInput.focus();
});

entryForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!diaryKey) return;

  const body = entryBodyInput.value.trim();
  if (!body) return;

  const nextEntries = editingEntryId
    ? entries.map(entry => entry.id === editingEntryId
      ? { ...entry, title: entryTitleInput.value.trim(), body }
      : entry)
    : [{
      id: crypto.randomUUID(),
      title: entryTitleInput.value.trim(),
      body,
      createdAt: new Date().toISOString()
    }, ...entries];
  try {
    await saveDiary(nextEntries);
    entries = nextEntries;
    resetEntryEditor();
    renderEntries();
    entryBodyInput.focus();
  } catch (error) {
    showAccessError(`No se pudo guardar tu momento: ${error.message}`);
    lockDiary();
  }
});

cancelEditButton.addEventListener("click", () => {
  resetEntryEditor();
  entryTitleInput.focus();
});

async function deleteEntry(id) {
  if (!diaryKey) return;
  const nextEntries = entries.filter(entry => entry.id !== id);
  try {
    await saveDiary(nextEntries);
    entries = nextEntries;
    if (editingEntryId === id) resetEntryEditor();
    renderEntries();
  } catch (error) {
    showAccessError(`No se pudo borrar el momento: ${error.message}`);
    lockDiary();
  }
}

document.querySelector("#lock-button").addEventListener("click", lockDiary);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lockDiary();
  else {
    updateLoginVideo();
    updateJournalVideo();
  }
});
window.matchMedia("(max-width: 600px) and (pointer: coarse)")
  .addEventListener("change", updateDeviceView);
reducedMotion.addEventListener("change", () => {
  updateLoginVideo();
  updateJournalVideo();
});

configureAccess();
updateDeviceView();
updateLoginVideo();
updateJournalVideo();
