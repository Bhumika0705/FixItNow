
const chatBox =
document.getElementById("chatBox");

const userInput =
document.getElementById("userInput");

const sendBtn =
document.getElementById("sendBtn");

/* =========================
   ADD MESSAGE
========================= */

function addMessage(text,type){

  const div =
  document.createElement("div");

  div.className =
  type === "user"
  ? "user-message"
  : "ai-message";

  div.innerHTML = text;

  chatBox.appendChild(div);

  chatBox.scrollTop =
  chatBox.scrollHeight;

}

/* =========================
   SEND MESSAGE
========================= */

async function sendMessage(){

  const message =
  userInput.value.trim();

  if(!message) return;

  /* USER MESSAGE */

  addMessage(message,"user");

  userInput.value = "";

  /* LOADING */

  const loading =
  document.createElement("div");

  loading.className =
  "ai-message";

  loading.innerHTML =
  "🤖 Typing...";

  chatBox.appendChild(loading);

  chatBox.scrollTop =
  chatBox.scrollHeight;

  try{

    const response =
    await fetch(
      "http://localhost:3001/chat",
      {

        method:"POST",

        headers:{
          "Content-Type":"application/json"
        },

        body:JSON.stringify({
          message
        })

      }
    );

    const data =
    await response.json();

    loading.remove();

    addMessage(
      data.reply,
      "ai"
    );

  }

  catch(err){

    console.log(err);

    loading.remove();

    addMessage(
      "⚠️ AI server not running",
      "ai"
    );

  }

}

/* =========================
   EVENTS
========================= */

sendBtn.addEventListener(
  "click",
  sendMessage
);

userInput.addEventListener(
  "keypress",
  (e)=>{

    if(e.key === "Enter"){

      sendMessage();

    }

  }
);

