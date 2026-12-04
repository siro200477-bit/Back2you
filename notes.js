async function saveNote(){
  const text = $("noteText").value.trim();
  if(!text) return appMsg("⚠️ اكتب ملاحظتك");
  const newNote = {
    text,
    userEmail: currentUser.email,
    createdAt: new Date().toISOString()
  };

  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");
  const { error } = await supabaseClient.from("notes").insert([newNote]);
  if(error) {
    console.error("Unable to save note", error);
    return appMsg("❌ تعذر حفظ الملاحظة");
  }

  const notes = getLocalDB("notes");
  notes.unshift(newNote);
  setLocalDB("notes", notes);
  $("noteText").value = "";
  loadNotes();
  appMsg("✅ انحفظت");
}

async function loadNotes(){
  const list = $("notesList");
  if(!list) return;

  let notes;
  try {
    if(!supabaseClient) throw new Error("Supabase is unavailable");
    const { data, error } = await supabaseClient
      .from("notes")
      .select("*")
      .eq("userEmail", currentUser.email);
    if(error) throw error;
    notes = data || [];
    setLocalDB("notes", notes);
  } catch(error) {
    console.error("Unable to load notes", error);
    list.textContent = "تعذر تحميل الملاحظات، تحقق من الاتصال ثم أعد المحاولة";
    return;
  }

  notes.sort((a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0));
  list.innerHTML = "";
  if(!notes.length) {
    list.textContent = "ما عندك ملاحظات";
    return;
  }

  notes.forEach(note => {
    const box = document.createElement("div");
    box.className = "note";
    const rawDate = note.createdAt || note.created_at;
    if(rawDate) {
      const date = document.createElement("div");
      date.style.cssText = "font-size:11px;color:#a895c0;margin-bottom:6px";
      date.textContent = new Date(rawDate).toLocaleString("ar-EG");
      box.append(date);
    }
    const text = document.createElement("div");
    text.textContent = note.text;
    box.append(text);
    list.append(box);
  });
}
