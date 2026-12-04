async function sendMessage(){
  const subject = $("subject").value.trim();
  const text = $("message").value.trim();
  if(!subject || !text) return appMsg("⚠️ املأ الخانات");

  const newMessage = {
    subject,
    text,
    userName: currentUser.name,
    email: currentUser.email,
    createdAt: new Date().toISOString()
  };

  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");
  const { error } = await supabaseClient.from("messages").insert([newMessage]);
  if(error) {
    console.error("Unable to send message", error);
    return appMsg("❌ تعذر إرسال الرسالة");
  }

  const messages = getLocalDB("messages");
  messages.unshift(newMessage);
  setLocalDB("messages", messages);
  $("subject").value = "";
  $("message").value = "";
  appMsg("✅ انرسلت للقائد");
}
