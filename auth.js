let passwordRecoveryInProgress = false;

function showLogin(){
  $("loginBox").classList.remove("hidden");
  $("registerBox").classList.add("hidden");
  $("passwordResetBox").classList.add("hidden");
}

function showRegister(){
  $("loginBox").classList.add("hidden");
  $("registerBox").classList.remove("hidden");
  $("passwordResetBox").classList.add("hidden");
}

function showPasswordReset(){
  passwordRecoveryInProgress = true;
  $("authPage").classList.remove("hidden");
  $("appPage").classList.add("hidden");
  $("loginBox").classList.add("hidden");
  $("registerBox").classList.add("hidden");
  $("passwordResetBox").classList.remove("hidden");
}

async function forgotPassword(){
  const email = $("loginEmail").value.trim().toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return appMsg("⚠️ اكتب بريدك الإلكتروني الصحيح أولاً");
  }
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");
  if(!["http:", "https:"].includes(window.location.protocol)) {
    return appMsg("❌ افتح الموقع من رابط الاستضافة لإرسال رابط الاستعادة");
  }

  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
  if(error) {
    console.error("Password reset request failed", error);
    return appMsg("❌ تعذر إرسال رابط الاستعادة");
  }

  appMsg("✅ إذا كان البريد مسجلاً، ستصلك رسالة لإعادة تعيين كلمة المرور");
}

async function updateForgottenPassword(){
  const password = $("newPassword").value;
  const confirmation = $("confirmNewPassword").value;
  if(password.length < 6) return appMsg("⚠️ كلمة السر 6 أحرف على الأقل");
  if(password !== confirmation) return appMsg("⚠️ كلمة السر غير متطابقة");
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");

  const { data, error } = await supabaseClient.auth.updateUser({ password });
  if(error) {
    console.error("Unable to update password", error);
    return appMsg("❌ تعذر تغيير كلمة المرور، أعد طلب رابط الاستعادة");
  }

  $("newPassword").value = "";
  $("confirmNewPassword").value = "";
  passwordRecoveryInProgress = false;

  try {
    await loadCurrentProfile(data.user);
    showApp();
    appMsg("✅ تم تغيير كلمة المرور");
  } catch(profileError) {
    console.error("Password changed but profile could not be loaded", profileError);
    showLogin();
    appMsg("✅ تم تغيير كلمة المرور، سجّل الدخول للمتابعة");
  }
}

async function loadCurrentProfile(authUser){
  const { data: profile, error } = await supabaseClient
    .from("users")
    .select("id, name, email, username, role")
    .eq("id", authUser.id)
    .single();

  if(error) throw error;
  currentUser = profile;
  return profile;
}

async function register(){
  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const password = $("regPassword").value;
  const confirmation = $("regConfirm").value;
  const invitationCode = $("regCode").value.trim();

  if(!name || !email || !password || !confirmation || !invitationCode) {
    return appMsg("⚠️ املأ كل الخانات");
  }
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return appMsg("⚠️ الإيميل غير صحيح");
  }
  if(password.length < 6) return appMsg("⚠️ كلمة السر 6 أحرف على الأقل");
  if(password !== confirmation) return appMsg("⚠️ كلمة السر غير متطابقة");
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: { name, invitation_code: invitationCode }
    }
  });

  if(error) {
    console.error("Registration failed", error);
    const message = error.message.includes("Invalid invitation code")
      ? "❌ رمز الدعوة غير صحيح"
      : "❌ تعذر إنشاء الحساب: " + error.message;
    return appMsg(message);
  }

  $("regName").value = "";
  $("regEmail").value = "";
  $("regPassword").value = "";
  $("regConfirm").value = "";
  $("regCode").value = "";

  if(!data.session) {
    showLogin();
    return appMsg("✅ تحقق من بريدك الإلكتروني لتفعيل الحساب");
  }

  try {
    await loadCurrentProfile(data.user);
    showApp();
    appMsg("✅ أهلاً " + currentUser.name + "! تم إنشاء حسابك");
  } catch(profileError) {
    console.error("Unable to load the new user profile", profileError);
    appMsg("❌ تم إنشاء الحساب لكن تعذر تحميل الملف الشخصي");
  }
}

async function login(){
  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPassword").value;
  if(!email || !password) return appMsg("⚠️ اكتب الإيميل وكلمة السر");
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if(error) {
    console.error("Login failed", error);
    if(error.name === "AuthRetryableFetchError") {
      return appMsg("❌ تعذر الاتصال بـ Supabase؛ تحقق من رابط المشروع في assets/js/shared.js");
    }
    return appMsg("❌ الإيميل أو كلمة السر غير صحيحة");
  }

  try {
    await loadCurrentProfile(data.user);
    $("loginEmail").value = "";
    $("loginPassword").value = "";
    showApp();
  } catch(profileError) {
    console.error("Unable to load the signed-in user profile", profileError);
    appMsg("❌ تعذر تحميل الملف الشخصي");
  }
}

async function logout(){
  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");

  const { error } = await supabaseClient.auth.signOut();
  if(error) {
    console.error("Logout failed", error);
    return appMsg("❌ تعذر تسجيل الخروج");
  }

  currentUser = null;
  $("appPage").classList.add("hidden");
  $("authPage").classList.remove("hidden");
  $("loginPassword").value = "";
  showLogin();
}

async function restoreSession(){
  $("authPage").classList.remove("hidden");
  $("appPage").classList.add("hidden");
  if(!supabaseClient) {
    showLogin();
    appMsg("❌ تعذر الاتصال بخدمة تسجيل الدخول");
    return;
  }

  const { data, error } = await supabaseClient.auth.getSession();
  if(error) {
    console.error("Unable to restore the authentication session", error);
    showLogin();
    appMsg("❌ تعذر استعادة جلسة تسجيل الدخول");
    return;
  }

  if(!data.session) {
    currentUser = null;
    showLogin();
    return;
  }

  if(passwordRecoveryInProgress) {
    showPasswordReset();
    return;
  }

  try {
    await loadCurrentProfile(data.session.user);
    showApp();
  } catch(profileError) {
    console.error("Unable to restore the user profile", profileError);
    showLogin();
    appMsg("❌ تعذر تحميل الملف الشخصي");
  }
}

function showApp(){
  if(!currentUser) return;
  $("authPage").classList.add("hidden");
  $("appPage").classList.remove("hidden");
  $("welcomeTitle").textContent = "أهلاً وسهلاً، " + currentUser.name;
  $("roleLabel").textContent = currentUser.role === "leader" ? "قائد" : "طالب";
  $("welcomeText").textContent = currentUser.role === "leader"
    ? "مركز تحكم القائد"
    : "دور على غرضك أو رجّع غرض غيرك";
  renderDashboard();
  backDashboard();

  const requestedView = new URLSearchParams(window.location.search).get("view");
  if(requestedView) {
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
    openSection(requestedView);
  }
}

if(supabaseClient) {
  supabaseClient.auth.onAuthStateChange(event => {
    if(event === "PASSWORD_RECOVERY") showPasswordReset();
  });
}
