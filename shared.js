const supabaseUrl = 'https://ighfbsnoplmovrghxs.supabase.co';
const supabaseKey = 'sb_publishable_OOCN1Odc6iZWEInMxxSAjg_zpl9XiIW';
let supabaseClient = null;
try {
  if (window.supabase) {
    supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);
  }
} catch(error) {
  console.error("Unable to initialize Supabase", error);
}

let currentUser = null;
let tempImage = null;
let adminData = { items: [], messages: [], users: [] };
let itemsChartInstance = null;

const $ = id => document.getElementById(id);

const showToast = (msg, type = 'info') => {
  const container = $("toastContainer");
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
};

const authMsg = t => {
  const type = (t.includes("⚠️") || t.includes("❌")) ? "error" : (t.includes("✅") ? "success" : "info");
  showToast(t, type);
};
const appMsg = t => {
  const type = (t.includes("⚠️") || t.includes("❌")) ? "error" : (t.includes("✅") ? "success" : "info");
  showToast(t, type);
};

const readLocalJSON = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch (error) {
    console.error(`تعذر قراءة ${key} من التخزين المحلي`, error);
    showToast("تعذر قراءة البيانات المحفوظة محلياً", "error");
    return fallback;
  }
};

const escapeHTML = value => String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

const maskContact = (contact) => {
  if(!contact) return '-';
  if(contact.length <= 4) return contact;
  return contact.substring(0, 4) + '********' + contact.substring(contact.length - 2);
};

const showQRCode = (item) => {
  if (typeof QRCode === "undefined") {
    appMsg("⚠️ تعذر إنشاء رمز QR، أعد تحميل الصفحة");
    return;
  }
  $("qrcode").innerHTML = "";
  $("qrModal").classList.remove("hidden");
  const qrData = `اسم الغرض: ${item.name}\nالوصف: ${item.description}\nالمكان: ${item.location}\nالتواصل: ${item.contact}`;
  new QRCode($("qrcode"), {
    text: qrData, width: 200, height: 200,
    colorDark : "#100b1c", colorLight : "#ffffff",
    correctLevel : QRCode.CorrectLevel.H
  });
};

const SVG = {
  users: '<svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  items: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>',
  mail: '<svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  key: '<svg viewBox="0 0 24 24"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3"/></svg>',
  crown: '<svg viewBox="0 0 24 24"><path d="M2 7l5 5 5-7 5 7 5-5v12H2z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  qr: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'
};

const rainPhrases = ["شنو مضيع؟", "تريد تلكي غرض؟", "هنا حل مشكلتك"];
function createRainWord() {
  const layer = $("rainLayer");
  if (!layer || layer.offsetParent === null) return;
  const wordDiv = document.createElement("div");
  wordDiv.className = "rain-word";
  wordDiv.textContent = rainPhrases[Math.floor(Math.random() * rainPhrases.length)];
  wordDiv.style.left = `${Math.random() * 100}vw`;
  wordDiv.style.animationDuration = `${10 + Math.random() * 10}s`;
  wordDiv.style.animationDelay = `${Math.random() * -20}s`;
  wordDiv.style.fontSize = `${0.8 + Math.random() * 0.7}rem`;
  layer.appendChild(wordDiv);
  setTimeout(() => { wordDiv.remove(); }, 30000);
}
setInterval(createRainWord, 800);
for(let i = 0; i < 15; i++) { createRainWord(); }

const ICONS = {
  publish:  '<svg viewBox="0 0 24 24"><path d="M3 11l18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
  lost:     '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  notes:    '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/></svg>',
  messages: '<svg viewBox="0 0 24 24"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>',
  admin:    '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  search:   '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
};

const wiredFields = new WeakSet();
function activateNanoGlow(){
  document.querySelectorAll('input, textarea, select').forEach(el => {
    const field = el.parentElement;
    if(!field) return;
    if(!field.classList.contains('nano-field')) field.classList.add('nano-field');
    if(wiredFields.has(el)) return;
    wiredFields.add(el);
    el.addEventListener('focus', () => field.classList.add('active'));
    el.addEventListener('blur', () => field.classList.remove('active'));
    el.addEventListener('click', () => {
      document.querySelectorAll('.nano-field.active').forEach(n => { if(n !== field) n.classList.remove('active'); });
      field.classList.add('active');
    });
  });
}
new MutationObserver(activateNanoGlow).observe(document.body, { childList: true, subtree: true });
activateNanoGlow();

const getLocalDB = (key) => readLocalJSON('b2y_local_' + key, []);
const setLocalDB = (key, data) => localStorage.setItem('b2y_local_' + key, JSON.stringify(data));

