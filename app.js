const VIEW_FILES = {
  dashboard: "dashboard.html",
  publish: "publish.html",
  lost: "lost.html",
  notes: "notes.html",
  messages: "messages.html",
  admin: "admin.html"
};
let sectionLoadId = 0;

async function loadViewTemplate(name){
  if(!Object.prototype.hasOwnProperty.call(VIEW_FILES, name)) {
    throw new Error("Unknown view: " + name);
  }

  const response = await fetch("assets/views/" + VIEW_FILES[name]);
  if(!response.ok) throw new Error(`Unable to load ${name} view (${response.status})`);
  return response.text();
}

async function openSection(section){
  if(!currentUser) {
    appMsg("⚠️ سجّل الدخول أولاً");
    return;
  }
  if(!Object.prototype.hasOwnProperty.call(VIEW_FILES, section) || section === "dashboard") {
    appMsg("⚠️ الواجهة المطلوبة غير موجودة");
    return;
  }
  if(section === "admin" && currentUser.role !== "leader") {
    $("dashboard").classList.add("hidden");
    $("sectionPanel").classList.remove("hidden");
    $("sectionContent").textContent =
      "هذا الحساب ليس لديه صلاحية القائد. غيّر role إلى leader لهذا الحساب في public.users من SQL Editor في Supabase.";
    appMsg("⚠️ الحساب الحالي ليس قائداً");
    return;
  }

  const requestId = ++sectionLoadId;
  const content = $("sectionContent");
  $("dashboard").classList.add("hidden");
  $("sectionPanel").classList.remove("hidden");
  content.textContent = "جاري تحميل الواجهة...";

  try {
    const markup = await loadViewTemplate(section);
    if(requestId !== sectionLoadId) return;
    content.innerHTML = markup;
    tempImage = null;

    const initializers = {
      lost: loadItems,
      notes: loadNotes,
      admin: loadAdmin
    };
    if(initializers[section]) await initializers[section]();
  } catch(error) {
    if(requestId !== sectionLoadId) return;
    console.error(`Unable to open ${section} view`, error);
    content.textContent = "تعذر تحميل الواجهة، تحقق من الاتصال ثم أعد المحاولة";
    appMsg("❌ تعذر تحميل الواجهة");
  }
}

function backDashboard(){
  sectionLoadId++;
  $("sectionPanel").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
}
