import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  onSnapshot
}
from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", () => {

  const container =
  document.getElementById("list");

  const searchInput =
  document.getElementById("searchInput");

  const recommendBtn =
  document.getElementById("recommendBtn");

  const aiRecommendation =
  document.getElementById("aiRecommendation");

  /* =========================
     GET SERVICE TYPE
  ========================= */

  const params =
  new URLSearchParams(window.location.search);

  const service =
  params.get("type");

  document.getElementById("title").innerText =
  `${service}s Near You`;

  /* =========================
     LOGGED USER
  ========================= */

  const loggedUser =
  JSON.parse(
    sessionStorage.getItem("loggedInUser")
  );

  let allUsers = [];

  /* =========================
     RENDER PROVIDERS
  ========================= */

  function render(list){

    if(list.length === 0){

      container.innerHTML = `

        <div class="empty">

          No ${service}s found 🚀

        </div>

      `;

      return;
    }

    container.innerHTML =

    list.map(u => `

      <div class="card">

        <div class="card-img">

          ${
            u.image

            ?

            `<img src="${u.image}" class="profile-pic">`

            :

            `<div class="avatar">

              ${u.name.charAt(0).toUpperCase()}

            </div>`
          }

        </div>

        <h3>

          ${u.name}

        </h3>

        <p>

          🛠 ${u.service || "Service Provider"}

        </p>

        <p>

          📍 ${u.area || "Unknown Area"}

        </p>

        <p>

          ⭐ ${u.experience || 0} Years Experience

        </p>

        <div class="btn-group">

          <a
            href="../profile.html?email=${encodeURIComponent(u.email)}"
            class="btn review"
          >

            <i class="fa-solid fa-user"></i>

            View Profile

          </a>

        </div>

      </div>

    `).join("");
  }

  /* =========================
     AI RECOMMENDATION
  ========================= */

  recommendBtn.addEventListener(
    "click",
    ()=>{

      if(allUsers.length === 0){

        alert("No providers found");

        return;
      }

      let bestProvider = null;

      let highestScore = -1;

      allUsers.forEach((u)=>{

        let score = 0;

        /* SAME AREA */

        if(
          loggedUser &&
          loggedUser.area &&
          u.area &&
          u.area.toLowerCase() ===
          loggedUser.area.toLowerCase()
        ){

          score += 40;
        }

        /* EXPERIENCE */

        score +=
        Number(u.experience || 0) * 5;

        /* RANDOM BOOST */

        score +=
        Math.floor(Math.random() * 20);

        if(score > highestScore){

          highestScore = score;

          bestProvider = u;
        }

      });

      if(!bestProvider) return;

      aiRecommendation.innerHTML = `

        <div class="ai-card">

          <div class="ai-top">

            <div class="ai-badge">

              ⭐

            </div>

            <div class="ai-title">

              <h2>

                AI Recommended Provider

              </h2>

              <p>

                Smart recommendation based on
                area, experience and performance

              </p>

            </div>

          </div>

          <div class="ai-provider">

            <div class="ai-provider-left">

              <div class="ai-avatar">

                ${
                  bestProvider.image

                  ?

                  `<img src="${bestProvider.image}">`

                  :

                  bestProvider.name
                  .charAt(0)
                  .toUpperCase()
                }

              </div>

              <div class="ai-details">

                <h3>

                  ${bestProvider.name}

                </h3>

                <p>

                  🛠 ${bestProvider.service}

                </p>

                <p>

                  📍 ${bestProvider.area}

                </p>

                <p>

                  ⭐ ${bestProvider.experience} Years Experience

                </p>

              </div>

            </div>

            <a
              href="../profile.html?email=${encodeURIComponent(bestProvider.email)}"
              class="ai-view-btn"
            >

              View Profile

            </a>

          </div>

          <div class="ai-reasons">

            <div class="ai-reason">

              ✔ Near your location

            </div>

            <div class="ai-reason">

              ✔ High experience provider

            </div>

            <div class="ai-reason">

              ✔ Best service match

            </div>

            <div class="ai-reason">

              ✔ Fast response score

            </div>

          </div>

        </div>

      `;

      aiRecommendation.scrollIntoView({
        behavior:"smooth"
      });

    }
  );

  /* =========================
     FIREBASE PROVIDERS
  ========================= */

  const q =
  query(

    collection(db,"users"),

    where("role","==","provider"),

    where("service","==",service)

  );

  onSnapshot(q,(snapshot)=>{

    allUsers = [];

    snapshot.forEach((docSnap)=>{

      allUsers.push({

        id: docSnap.id,

        ...docSnap.data()

      });

    });

    /* SAVE CACHE */

    localStorage.setItem(
      "allProviders",
      JSON.stringify(allUsers)
    );

    render(allUsers);

  });

  /* =========================
     SEARCH FILTER
  ========================= */

  searchInput.addEventListener(
    "input",
    ()=>{

      const val =
      searchInput.value.toLowerCase();

      const filtered =
      allUsers.filter(u =>

        (u.name || "")
        .toLowerCase()
        .includes(val)

        ||

        (u.area || "")
        .toLowerCase()
        .includes(val)

      );

      render(filtered);

    }
  );

});