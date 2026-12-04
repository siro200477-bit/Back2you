async function loadItems(){
  const list = $("itemsList");
  if(!list) return;
  const filter = $("filter").value;
  const search = $("searchInput").value.trim().toLowerCase();
  list.textContent = "جاري البحث...";

  let allItems;
  try {
    if(!supabaseClient) throw new Error("Supabase is unavailable");
    const { data, error } = await supabaseClient.from("items").select("*");
    if(error) throw error;
    allItems = data || [];
    setLocalDB("items", allItems);
  } catch(error) {
    console.error("Unable to load items", error);
    list.textContent = "تعذر تحميل البلاغات، تحقق من الاتصال ثم أعد المحاولة";
    return;
  }

  allItems.sort((a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0));
  let filtered = allItems;
  if(filter !== "الكل") filtered = filtered.filter(item => item.category === filter);
  if(search) {
    filtered = filtered.filter(item =>
      (item.name || "").toLowerCase().includes(search)
      || (item.description || "").toLowerCase().includes(search)
    );
  }

  list.innerHTML = "";
  if(!filtered.length) {
    list.textContent = "ما كو نتائج";
    return;
  }

  const count = document.createElement("p");
  count.className = "muted";
  count.style.marginBottom = "10px";
  count.textContent = "عدد النتائج: " + filtered.length;
  list.append(count);

  filtered.forEach(item => {
    const box = document.createElement("div");
    box.className = "item";
    box.innerHTML = `<h3>${ICONS.search} ${escapeHTML(item.name)}</h3>`;
    if(item.image) {
      const image = document.createElement("img");
      image.src = item.image;
      image.className = "item-img";
      box.append(image);
    }

    const details = document.createElement("p");
    details.style.whiteSpace = "pre-line";
    details.textContent = `${item.description}\nالنوع: ${item.category} • المكان: ${item.location}\nالتاريخ: ${item.date} • التواصل: ${maskContact(item.contact)}\nبواسطة: ${item.userName}`;
    box.append(details);

    const qrButton = document.createElement("button");
    qrButton.textContent = "عرض QR";
    qrButton.onclick = () => showQRCode(item);
    box.append(qrButton);
    list.append(box);
  });
}
