async function saveInviteCode(){
  const value = $("inviteCodeInput").value.trim();
  if(value.length < 4) return appMsg("⚠️ رمز الدعوة يجب أن يكون 4 أحرف على الأقل");
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");

  const { error } = await supabaseClient.rpc("update_invite_code", { new_code: value });
  if(error) {
    console.error("Unable to update invitation code", error);
    return appMsg("❌ تعذر حفظ رمز الدعوة");
  }

  $("inviteCodeInput").value = "";
  appMsg("✅ تم حفظ رمز الدعوة");
}

async function loadAdmin(){
  const statsBox=$("adminStats"); if(!statsBox) return;

  let items, messages, users;

  try {
    if(!supabaseClient) throw new Error("Supabase is unavailable");
    const [iRes, mRes, uRes] = await Promise.all([
      supabaseClient.from("items").select("*"),
      supabaseClient.from("messages").select("*"),
      supabaseClient.from("users").select("*")
    ]);
    const failedResult = [iRes, mRes, uRes].find(result => result.error);
    if(failedResult) throw failedResult.error;

    items = iRes.data || [];
    messages = mRes.data || [];
    users = uRes.data || [];
    setLocalDB("items", items);
    setLocalDB("messages", messages);
    setLocalDB("users", users);
  } catch(error) {
    console.error("Unable to load admin data", error);
    statsBox.textContent = "تعذر تحميل بيانات لوحة الإدارة";
    appMsg("❌ تعذر تحميل بيانات لوحة الإدارة");
    return;
  }

  items.sort((a,b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0));
  messages.sort((a,b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0));

  adminData.items = items; adminData.messages = messages; adminData.users = users;
  const students = users.filter(u => u.role === "student");

  statsBox.innerHTML = `
    <div class="stat-card"><div class="stat-num">${students.length}</div><div class="stat-label">${SVG.users} الطلاب</div></div>
    <div class="stat-card"><div class="stat-num">${items.length}</div><div class="stat-label">${SVG.items} البلاغات</div></div>
    <div class="stat-card"><div class="stat-num">${messages.length}</div><div class="stat-label">${SVG.mail} الرسائل</div></div>`;

  const bi = $("badgeItems"), bm = $("badgeMessages"), bu = $("badgeUsers");
  if(bi) bi.textContent = items.length; if(bm) bm.textContent = messages.length; if(bu) bu.textContent = users.length;

  const categories = { "أجهزة": 0, "فلوس": 0, "ملازم وكتب": 0, "أشياء ثانية": 0 };
  items.forEach(item => {
    if(categories[item.category] !== undefined) categories[item.category]++;
    else categories["أشياء ثانية"]++;
  });

  const chartContainer = document.querySelector(".chart-container");
  if (typeof Chart === "undefined") {
    chartContainer.textContent = "تعذر تحميل الرسم البياني";
  } else {
    if(itemsChartInstance) itemsChartInstance.destroy();
    const ctx = $("itemsChart").getContext('2d');
    itemsChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: Object.keys(categories),
        datasets: [{ data: Object.values(categories), backgroundColor: ['#9252d6', '#bd7aff', '#d4a5ff', '#4a2b7a'], borderWidth: 0, hoverOffset: 4 }]
      },
      options: { responsive: true, plugins: { legend: { labels: { color: '#fff', font: { family: 'Cairo' } } } } }
    });
  }

  const activeTab = document.querySelector('.admin-tab.active')?.dataset.tab || 'items';
  switchAdminTab(activeTab);
}

function switchAdminTab(tab){
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const content = $("adminTabContent"); if(!content) return;

  if(tab === 'items'){
    if(!adminData.items.length){ content.innerHTML = '<p class="muted" style="text-align:center;padding:24px">ما كو بلاغات حالياً</p>'; return; }
    content.innerHTML = "";
    adminData.items.forEach(x=>{
      const box=document.createElement("div"); box.className="item";
      box.innerHTML=`<h3>${ICONS.search} ${escapeHTML(x.name)}</h3>`;
      if(x.image){ const img=document.createElement("img"); img.src=x.image; img.className="item-img"; box.append(img); }
      const p=document.createElement("p"); p.style.whiteSpace="pre-line";
      p.textContent=`${x.description||''}\nالنوع: ${x.category} • المكان: ${x.location}\nالتاريخ: ${x.date||'-'}\nبواسطة: ${x.userName}\nالتواصل: ${maskContact(x.contact)}`;
      box.append(p);

      const btnGroup = document.createElement("div");
      btnGroup.style.marginTop="10px"; btnGroup.style.display="flex"; btnGroup.style.gap="8px";

      const b=document.createElement("button"); b.className="icon-btn danger";
      b.innerHTML = SVG.trash + " حذف";
      b.onclick=async ()=>{
        if(!confirm("تحذف البلاغ نهائياً؟"))return;
        const { error } = await supabaseClient.from("items").delete().eq("id", x.id);
        if(error) {
          console.error("Unable to delete item", error);
          return appMsg("❌ تعذر حذف البلاغ");
        }

        let l = getLocalDB('items').filter(i => {
          if(i.id !== undefined && x.id !== undefined) return String(i.id) !== String(x.id);
          return !(i.name === x.name && i.userEmail === x.userEmail && i.date === x.date);
        });
        setLocalDB('items', l);
        appMsg("✅ تم الحذف");
        loadAdmin();
      };

      const qrBtn = document.createElement("button"); qrBtn.className="icon-btn";
      qrBtn.innerHTML = SVG.qr + " عرض QR";
      qrBtn.onclick = () => showQRCode(x);

      btnGroup.append(b, qrBtn);
      box.append(btnGroup);
      content.append(box);
    });
  }
  else if(tab === 'messages'){
    if(!adminData.messages.length){ content.innerHTML = '<p class="muted" style="text-align:center;padding:24px">ما كو رسائل</p>'; return; }
    content.innerHTML = "";
    adminData.messages.forEach(x=>{
      const box=document.createElement("div"); box.className="item";
      box.innerHTML=`<h3>${SVG.mail} ${escapeHTML(x.subject)}</h3><p style="white-space:pre-line">${escapeHTML(x.text)}</p><p style="font-size:12px;color:#a895c0;margin-top:6px">من: ${escapeHTML(x.userName)}</p>`;
      const b=document.createElement("button"); b.className="icon-btn danger";
      b.innerHTML = SVG.trash + " حذف";
      b.onclick=async ()=>{
        if(!confirm("تحذف الرسالة نهائياً؟"))return;
        const { error } = await supabaseClient.from("messages").delete().eq("id", x.id);
        if(error) {
          console.error("Unable to delete message", error);
          return appMsg("❌ تعذر حذف الرسالة");
        }

        let l = getLocalDB('messages').filter(i => {
          if(i.id !== undefined && x.id !== undefined) return String(i.id) !== String(x.id);
          return !(i.subject === x.subject && i.email === x.email && i.createdAt === x.createdAt);
        });
        setLocalDB('messages', l);
        appMsg("✅ تم الحذف");
        loadAdmin();
      };
      box.append(b); content.append(box);
    });
  }
  else if(tab === 'users'){
    if(!adminData.users.length){ content.innerHTML = '<p class="muted" style="text-align:center;padding:24px">ما كو مستخدمين</p>'; return; }
    content.innerHTML = "";
    adminData.users.forEach(u=>{
      const box=document.createElement("div"); box.className="item";
      const isLeader = u.role === "leader";
      box.innerHTML = `
        <h3>${isLeader ? SVG.crown : SVG.user} ${escapeHTML(u.name)} ${isLeader ? "(قائد)" : ""}</h3>
        <div class="user-row">
          <input id="u-name-${u.id}" value="${escapeHTML(u.name)}" placeholder="الاسم">
          <input value="${escapeHTML(u.email)}" type="email" aria-label="الإيميل" disabled>
          <select id="u-role-${u.id}" ${isLeader ? 'disabled' : ''}>
            <option value="student" ${u.role==='student'?'selected':''}>طالب</option>
            <option value="leader" ${u.role==='leader'?'selected':''}>قائد</option>
          </select>
        </div>
      `;
      const btnRow = document.createElement("div");
      btnRow.style.cssText = "margin-top:10px;display:flex;gap:8px;flex-wrap:wrap";

      const saveBtn = document.createElement("button");
      saveBtn.className = "icon-btn ok";
      saveBtn.innerHTML = SVG.save + " حفظ التعديلات";
      saveBtn.onclick = async () => {
        const newName = $(`u-name-${u.id}`).value.trim();
        const newRole = isLeader ? u.role : $(`u-role-${u.id}`).value;
        if(!newName) return appMsg("⚠️ الاسم مطلوب");
        if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");

        const { error } = await supabaseClient
          .from("users")
          .update({ name: newName, role: newRole })
          .eq("id", u.id);
        if(error) {
          console.error("Unable to update user profile", error);
          return appMsg("❌ تعذر حفظ التعديلات");
        }

        if(currentUser.id === u.id){
          currentUser.name = newName;
          currentUser.role = newRole;
          showApp();
        }
        appMsg("✅ تم حفظ التعديلات");
        loadAdmin();
      };

      const delBtn = document.createElement("button");
      delBtn.className = "icon-btn danger";
      delBtn.innerHTML = SVG.trash + " حذف الحساب";
      delBtn.onclick = async () => {
        if(isLeader) return appMsg("⚠️ لا يمكن حذف حساب القائد");
        if(!confirm(`تحذف حساب ${u.name}؟`)) return;
        if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");

        const { error } = await supabaseClient.rpc("delete_user", { target_id: u.id });
        if(error) {
          console.error("Unable to delete user", error);
          return appMsg("❌ تعذر حذف الحساب");
        }
        appMsg("✅ تم حذف الحساب");
        loadAdmin();
      };

      if(!isLeader) btnRow.appendChild(saveBtn);
      if(!isLeader) btnRow.appendChild(delBtn);
      if(isLeader){
        const info = document.createElement("div");
        info.className = "muted";
        info.style.cssText = "font-size:12px;margin-top:6px";
        info.textContent = "حساب القائد محمي";
        btnRow.appendChild(info);
      }
      box.append(btnRow);
      content.append(box);
    });
  }
}

restoreSession();
