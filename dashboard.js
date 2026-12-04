let dashboardLoadId = 0;

async function renderDashboard(){
  const loadId = ++dashboardLoadId;
  const dashboard = $("dashboard");

  try {
    const markup = await loadViewTemplate("dashboard");
    if(loadId !== dashboardLoadId || !currentUser) return;
    dashboard.innerHTML = markup;
    const adminCard = $("adminCard");
    adminCard.classList.toggle("hidden", currentUser.role !== "leader");
  } catch(error) {
    if(loadId !== dashboardLoadId) return;
    console.error("Unable to load dashboard view", error);
    dashboard.textContent = "تعذر تحميل لوحة البداية";
    appMsg("❌ تعذر تحميل لوحة البداية");
  }
}
