function handleImage(event){
  const file = event.target.files[0];
  if(!file) return;

  const reader = new FileReader();
  reader.onload = eventResult => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 500 / image.width);
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      tempImage = canvas.toDataURL("image/jpeg", 0.7);
      $("imagePreview").innerHTML = `
        <img src="${tempImage}" style="max-width:100%;max-height:150px;border-radius:10px;">
        <br><button onclick="removeImage()" style="background:#a33;color:white;border:0;padding:5px;border-radius:5px;margin-top:5px;">إزالة</button>`;
    };
    image.src = eventResult.target.result;
  };
  reader.readAsDataURL(file);
}

function removeImage(){
  tempImage = null;
  if($("imageInput")) $("imageInput").value = "";
  if($("imagePreview")) $("imagePreview").innerHTML = "";
}

async function publishItem(){
  const name = $("itemName").value.trim();
  const description = $("description").value.trim();
  const location = $("location").value.trim();
  const date = $("date").value;
  const contact = $("contact").value.trim();
  if(!name || !description || !location || !date || !contact) {
    return appMsg("⚠️ املأ كل الخانات");
  }

  const newItem = {
    name,
    description,
    location,
    date,
    contact,
    category: $("category").value,
    image: tempImage,
    userName: currentUser.name,
    userEmail: currentUser.email,
    createdAt: new Date().toISOString()
  };

  if(!supabaseClient) return appMsg("❌ تعذر الاتصال بقاعدة البيانات");
  const { error } = await supabaseClient.from("items").insert([newItem]);
  if(error) {
    console.error("Unable to publish item", error);
    return appMsg("❌ تعذر نشر البلاغ");
  }

  const localItems = getLocalDB("items");
  localItems.unshift(newItem);
  setLocalDB("items", localItems);
  tempImage = null;
  appMsg("✅ تم النشر");
  openSection("lost");
}
