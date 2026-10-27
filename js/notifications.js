import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  limit,
  doc,
  updateDoc
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/* =========================
   START
========================= */

document.addEventListener("DOMContentLoaded",()=>{

  const currentUser =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

  if(!currentUser){

    window.location.href =
    "login.html";

    return;
  }

  const notificationList =
  document.getElementById(
    "notificationList"
  );

  /* =========================
     QUERY
  ========================= */

  const q = query(

    collection(db,"notifications"),

    where(
      "to",
      "==",
      String(currentUser.email)
      .toLowerCase()
      .trim()
    ),

    orderBy("createdAt","desc"),

    limit(50)

  );

  /* =========================
     REALTIME
  ========================= */

  onSnapshot(q, async(snapshot)=>{

    if(snapshot.empty){

      notificationList.innerHTML = `

        <div class="empty-state">

          <i class="fa-solid fa-bell-slash"></i>

          <h2>
            No Notifications Yet
          </h2>

        </div>

      `;

      return;
    }

    let html = "";

    const unreadDocs = [];

    snapshot.forEach((docSnap)=>{

      const n = docSnap.data();

      if(!n.read){

        unreadDocs.push(docSnap.id);

      }

      html += `

        <div class="notification-card ${n.read ? "" : "unread"}">

          <div class="notification-left">

            <div class="notification-icon ${getIconClass(n.type)}">

              <i class="${getIcon(n.type)}"></i>

            </div>

            <div class="notification-content">

              <h3>

                ${getTitle(n.type)}

              </h3>

              <p>

                ${n.text || ""}

              </p>

              <div class="notification-time">

                ${formatTime(n.createdAt)}

              </div>

            </div>

          </div>

          ${getButton(n)}

        </div>

      `;

    });

    notificationList.innerHTML = html;

    /* MARK READ */

    unreadDocs.forEach(async(id)=>{

      try{

        await updateDoc(

          doc(
            db,
            "notifications",
            id
          ),

          {
            read:true
          }

        );

      }

      catch(err){

        console.log(err);

      }

    });

  });

});

/* =========================
   TIME
========================= */

function formatTime(timestamp){

  if(!timestamp){

    return "Now";

  }

  const date =
  timestamp.toDate
  ? timestamp.toDate()
  : new Date(timestamp);

  return date.toLocaleString([],{

    hour:"2-digit",

    minute:"2-digit",

    day:"numeric",

    month:"short"

  });

}

/* =========================
   TITLES
========================= */

function getTitle(type){

  if(type === "message"){

    return "💬 New Message";

  }

  if(type === "booking"){

    return "📦 Booking Request";

  }

  if(type === "accepted"){

    return "✅ Booking Accepted";

  }

  if(type === "quotation"){

    return "💰 Quotation Received";

  }

  if(type === "payment"){

    return "💳 Payment Received";

  }

  if(type === "completed"){

    return "🎉 Work Completed";

  }

  return "🔔 Notification";

}

/* =========================
   BUTTON
========================= */

function getButton(notification){

  return `

    <a
      href="${notification.link || "#"}"
      class="open-btn"
    >

      Open

    </a>

  `;
}

/* =========================
   ICONS
========================= */

function getIcon(type){

  if(type === "message"){

    return "fa-solid fa-comments";

  }

  if(type === "booking"){

    return "fa-solid fa-calendar-check";

  }

  if(type === "accepted"){

    return "fa-solid fa-circle-check";

  }

  if(type === "quotation"){

    return "fa-solid fa-money-bill-wave";

  }

  if(type === "payment"){

    return "fa-solid fa-credit-card";

  }

  if(type === "completed"){

    return "fa-solid fa-circle-check";

  }

  return "fa-solid fa-bell";

}

/* =========================
   COLORS
========================= */

function getIconClass(type){

  if(type === "message"){

    return "message-icon";

  }

  if(type === "booking"){

    return "booking-icon";

  }

  if(type === "accepted"){

    return "completed-icon";

  }

  if(type === "completed"){

    return "completed-icon";

  }

  return "message-icon";

}