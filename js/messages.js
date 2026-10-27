import { db } from "./firebase.js";

import {
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  doc,
  setDoc,
  getDocs,
  getDoc,
  updateDoc
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* =========================
   CURRENT USER
========================= */

const currentUser =
JSON.parse(
  sessionStorage.getItem("loggedInUser")
);

if(!currentUser){

  window.location.href =
  "login.html";

}

/* =========================
   ELEMENTS
========================= */

const chatList =
document.getElementById("chatList");

const chatMessages =
document.getElementById("chatMessages");

const chatName =
document.getElementById("chatName");

const chatAvatar =
document.getElementById("chatAvatar");

const chatStatus =
document.getElementById("chatStatus");

const messageInput =
document.getElementById("messageInput");

const sendBtn =
document.getElementById("sendBtn");

const searchInput =
document.getElementById("searchInput");

/* =========================
   STATE
========================= */

let activeChat = null;

let allChats = [];

let unsubscribeChat = null;

let unsubscribeStatus = null;

/* =========================
   ONLINE STATUS
========================= */

async function setOnline(){

  try{

    await setDoc(

      doc(
        db,
        "onlineUsers",
        currentUser.email
      ),

      {
        email:currentUser.email,
        online:true,
        lastSeen:serverTimestamp()
      },

      { merge:true }

    );

  }

  catch(err){

    console.log(err);

  }

}

setOnline();

setInterval(
  setOnline,
  3000
);

window.addEventListener(
  "beforeunload",
  async ()=>{

    try{

      await setDoc(

        doc(
          db,
          "onlineUsers",
          currentUser.email
        ),

        {
          online:false,
          lastSeen:serverTimestamp()
        },

        { merge:true }

      );

    }

    catch(err){

      console.log(err);

    }

  }
);

/* =========================
   URL PARAMS
========================= */

const params =
new URLSearchParams(
  window.location.search
);

const receiverEmail =
params.get("email");

const receiverName =
params.get("name");

/* =========================
   LOAD CHAT LIST
========================= */

async function loadConversationList(){

  const q =
  query(

    collection(
      db,
      "users",
      currentUser.email,
      "conversations"
    ),

    orderBy(
      "timestamp",
      "desc"
    )

  );

  onSnapshot(q,(snapshot)=>{

    allChats = [];

    snapshot.forEach((docSnap)=>{

      allChats.push(
        docSnap.data()
      );

    });

    renderConversationList(allChats);

  });

}

/* =========================
   RENDER CHAT LIST
========================= */

function renderConversationList(chats){

  chatList.innerHTML = "";

  if(chats.length === 0){

    chatList.innerHTML = `

      <div class="empty-chat">

        <i class="fa-solid fa-comments"></i>

        <p>
          No conversations yet
        </p>

      </div>

    `;

    return;

  }

  chats.forEach((chat)=>{

    const activeClass =

    activeChat &&
    activeChat.email === chat.email
    ? "active"
    : "";

    const unreadBadge =

    chat.unread > 0

    ?

    `
      <div class="unread-badge">
        ${chat.unread}
      </div>
    `

    :

    "";

    const lastMsg =
    chat.lastMessage || "Start chatting";

    chatList.innerHTML += `

      <div
        class="chat-item ${activeClass}"
        data-email="${chat.email}"
        onclick="openChat(
          '${chat.email}',
          '${encodeURIComponent(chat.name)}'
        )"
      >

        <div class="chat-avatar">

          ${(chat.name || "U")
            .charAt(0)
            .toUpperCase()}

        </div>

        <div class="chat-info">

          <h4>
            ${chat.name || "Unknown"}
          </h4>

          <p>
            ${lastMsg}
          </p>

        </div>

        ${unreadBadge}

      </div>

    `;

  });

}

/* =========================
   SEARCH
========================= */

searchInput.addEventListener(
  "input",
  ()=>{

    const value =
    searchInput.value
    .toLowerCase();

    const filtered =
    allChats.filter(c =>

      c.name
      .toLowerCase()
      .includes(value)

    );

    renderConversationList(filtered);

  }
);

/* =========================
   ONLINE STATUS
========================= */

function updateStatus(email){

  if(unsubscribeStatus){

    unsubscribeStatus();

  }

  unsubscribeStatus = onSnapshot(

    doc(
      db,
      "onlineUsers",
      email
    ),

    (snap)=>{

      if(!snap.exists()){

        chatStatus.innerHTML =
        "Offline";

        return;

      }

      const data = snap.data();

      if(data.online){

        chatStatus.innerHTML =
        "Online";

      }

      else{

        chatStatus.innerHTML =
        "Offline";

      }

    }

  );

}

/* =========================
   OPEN CHAT
========================= */

window.openChat =
async function(email,name){

  const decodedName =
  decodeURIComponent(name);

  activeChat = {
    email,
    name:decodedName
  };

  chatName.innerText =
  decodedName;

  chatAvatar.innerText =
  decodedName
  .charAt(0)
  .toUpperCase();

  updateStatus(email);

  document
  .querySelectorAll(".chat-item")
  .forEach(item=>{

    item.classList.remove("active");

  });

  const activeItem =
  document.querySelector(
    `[data-email="${email}"]`
  );

  if(activeItem){

    activeItem.classList.add("active");

  }

  /* RESET UNREAD */

  await setDoc(

    doc(
      db,
      "users",
      currentUser.email,
      "conversations",
      email
    ),

    {
      unread:0
    },

    { merge:true }

  );

  /* CHAT ID */

  const clean1 =
  String(currentUser.email)
  .replace(/\s+/g,"");

  const clean2 =
  String(email)
  .replace(/\s+/g,"");

  const chatId =
  [clean1,clean2]
  .sort()
  .join("_");

  /* REMOVE OLD LISTENER */

  if(unsubscribeChat){

    unsubscribeChat();

  }

  const q =
  query(

    collection(
      db,
      "chats",
      chatId,
      "messages"
    ),

    orderBy("timestamp")

  );

  unsubscribeChat =

  onSnapshot(q,(snapshot)=>{

    chatMessages.innerHTML = "";

    if(snapshot.empty){

      chatMessages.innerHTML = `

        <div class="empty-chat">

          <i class="fa-solid fa-paper-plane"></i>

          <p>
            Start conversation 👋
          </p>

        </div>

      `;

      return;

    }

    snapshot.forEach((docSnap)=>{

      const msg =
      docSnap.data();

      const isMine =
      msg.senderId === currentUser.email;

      const time =

      msg.timestamp?.toDate

      ?

      msg.timestamp
      .toDate()
      .toLocaleTimeString([],{
        hour:"2-digit",
        minute:"2-digit"
      })

      :

      "Now";

      chatMessages.innerHTML += `

        <div class="message ${isMine ? "sent" : "received"}">

          <div class="msg-text">
            ${msg.text}
          </div>

          <div class="msg-time">
            ${time}
          </div>

        </div>

      `;

    });

    chatMessages.scrollTop =
    chatMessages.scrollHeight;

  });

};

/* =========================
   SEND MESSAGE
========================= */

async function sendMessage(){

  if(!activeChat) return;

  const text =
  messageInput.value.trim();

  if(!text) return;

  messageInput.value = "";

  const clean1 =
  String(currentUser.email)
  .replace(/\s+/g,"");

  const clean2 =
  String(activeChat.email)
  .replace(/\s+/g,"");

  const chatId =
  [clean1,clean2]
  .sort()
  .join("_");

  try{

    /* SAVE MESSAGE */

    await addDoc(

      collection(
        db,
        "chats",
        chatId,
        "messages"
      ),

      {
        text,
        senderId:currentUser.email,
        receiverId:activeChat.email,
        timestamp:serverTimestamp()
      }

    );

    /* MY CONVERSATION */

    await setDoc(

      doc(
        db,
        "users",
        currentUser.email,
        "conversations",
        activeChat.email
      ),

      {
        email:activeChat.email,
        name:activeChat.name,
        lastMessage:text,
        unread:0,
        timestamp:serverTimestamp()
      },

      { merge:true }

    );

    /* RECEIVER CONVERSATION */

    const receiverRef =
    doc(
      db,
      "users",
      activeChat.email,
      "conversations",
      currentUser.email
    );

    const receiverSnap =
    await getDoc(receiverRef);

    let unreadCount = 1;

    if(receiverSnap.exists()){

      unreadCount =
      (receiverSnap.data().unread || 0)
      + 1;

    }

    await setDoc(

      receiverRef,

      {
        email:currentUser.email,
        name:currentUser.name,
        lastMessage:text,
        unread:unreadCount,
        timestamp:serverTimestamp()
      },

      { merge:true }

    );

  }

  catch(err){

    console.log(err);

  }

}

/* =========================
   EVENTS
========================= */

sendBtn.addEventListener(
  "click",
  sendMessage
);

messageInput.addEventListener(
  "keypress",
  (e)=>{

    if(e.key === "Enter"){

      sendMessage();

    }

  }
);

/* =========================
   START
========================= */

window.addEventListener(
  "DOMContentLoaded",
  async ()=>{

    await loadConversationList();

    if(receiverEmail){

      openChat(
        receiverEmail,
        receiverName || "User"
      );

    }

  }
);