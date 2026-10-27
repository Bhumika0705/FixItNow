import { db } from "./firebase.js";

import {
  doc,
  updateDoc,
  serverTimestamp
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const user =
JSON.parse(
  sessionStorage.getItem("loggedInUser")
);

/* UPDATE FIREBASE STATUS */

if(user){

  await updateDoc(

    doc(db,"users",user.id),

    {
      online:false,
      lastSeen:serverTimestamp()
    }

  );

}

/* REMOVE SESSION */

localStorage.removeItem(
  "loggedInUser"
);

/* REDIRECT */

window.location.href =
"login.html";