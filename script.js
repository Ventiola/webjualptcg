// ---------------------- FIREBASE CONFIG ----------------------
const firebaseConfig = {
  apiKey: "AIzaSyAEQk7Lv5Aja_sg4DaAYWzdU1sFcMLtZA0",
  authDomain: "webjualkartu.firebaseapp.com",
  projectId: "webjualkartu",
  storageBucket: "webjualkartu.appspot.com",
  messagingSenderId: "826498072947",
  appId: "1:826498072947:web:2d6a09024abf28b882c506",
  measurementId: "G-6WQVF56DY5",
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// ---------------------- PRODUK ----------------------
const container = document.querySelector(".produk-container");
const filterBox = document.getElementById("filterBox");
const filterRarity = document.getElementById("filterRarity");

let allData = [];
let unsubscribe = null;

function loadData(box = "", rarity = "") {
  if (unsubscribe) unsubscribe();

  let query = db.collection("datakartu");
  if (box) query = query.where("id-box", "==", box);
  if (rarity) query = query.where("rarity", "==", rarity);

  unsubscribe = query.onSnapshot((querySnapshot) => {
    container.innerHTML = "";
    allData = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      allData.push({ ...data, id: doc.id });

      container.innerHTML += `
        <div class="mt-4 bg-white rounded-2xl shadow-md overflow-hidden hover:scale-105 transition transform max-w-xs mx-auto">
          <div class="px-3 pt-3">
            <img src="${data["gmb-kartu"]}" alt="${data["nm-kartu"]}" class="w-full h-60 object-cover rounded-xl">
          </div>
          <div class="p-4">
            <h3 class="text-lg font-semibold text-gray-700">${data["nm-kartu"]}</h3>
            <p class="text-orange-500 font-bold mb-3">Rp ${data["hrg-kartu"].toLocaleString("id-ID")}</p>
            <button class="px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition"
              onclick="tambahKeranjang('${doc.id}')">
              Tambah ke Keranjang
            </button>
          </div>
        </div>
      `;
    });
    updateKeranjangCount();
  });
}

// Event listener filter
if (filterBox) filterBox.addEventListener("change", () => loadData(filterBox.value, filterRarity.value));
if (filterRarity) filterRarity.addEventListener("change", () => loadData(filterBox.value, filterRarity.value));
loadData();

// ---------------------- TAMBAH KE KERANJANG ----------------------
async function tambahKeranjang(id) {
  const user = auth.currentUser;
  if (!user) {
    alert("Silakan login dulu untuk menambahkan ke keranjang!");
    return;
  }

  console.log("Menambahkan ke keranjang:", id);

  // Ambil data produk dari koleksi datakartu
  const produkRef = db.collection("datakartu").doc(id);
  const produkSnap = await produkRef.get();

  if (!produkSnap.exists) {
    alert("Produk tidak ditemukan!");
    return;
  }

  const produk = produkSnap.data();
  const keranjangRef = db.collection("users").doc(user.uid).collection("keranjang").doc(id);
  const snap = await keranjangRef.get();

  if (snap.exists) {
    // Jika sudah ada, tambah qty +1
    await keranjangRef.update({
      qty: firebase.firestore.FieldValue.increment(1),
    });
  } else {
    // Jika belum ada, tambahkan baru
    await keranjangRef.set({
      nama: produk["nm-kartu"],
      harga: produk["hrg-kartu"],
      gambar: produk["gmb-kartu"],
      qty: 1,
    });
  }

  updateKeranjangCount();
  console.log("Berhasil menambahkan ke keranjang:", id);
}

// ---------------------- KERANJANG ----------------------
async function tampilkanKeranjang() {
  const user = auth.currentUser;
  const isi = document.getElementById("keranjangIsi");
  if (!isi) return;

  if (!user) {
    isi.innerHTML = "<p class='text-gray-500'>Silakan login untuk melihat keranjang.</p>";
    document.getElementById("keranjangModal").classList.remove("hidden");
    return;
  }

  const snap = await db.collection("users").doc(user.uid).collection("keranjang").get();

  if (snap.empty) {
    isi.innerHTML = "<p class='text-gray-500'>Keranjang kosong.</p>";
  } else {
    let subtotal = 0;
    let html = "";

    snap.forEach((doc) => {
      const item = doc.data();
      const harga = item.harga * (item.qty || 1);
      subtotal += harga;

      html += `
        <div class="flex items-center justify-between border-b py-2 gap-2">
          <img src="${item.gambar}" alt="${item.nama}" class="w-12 h-12 object-cover rounded" />
          <span class="flex-1 ml-2">${item.nama}</span>

          <div class="flex items-center gap-2">
            <button onclick="ubahQty('${doc.id}', -1)" class="bg-red-500 text-white px-2 rounded">-</button>
            <span>${item.qty || 1}</span>
            <button onclick="ubahQty('${doc.id}', 1)" class="bg-green-500 text-white px-2 rounded">+</button>
          </div>

          <span>= Rp ${harga.toLocaleString("id-ID")}</span>
        </div>
      `;
    });

    html += `
      <div class="flex justify-between font-bold pt-4">
        <span>Subtotal</span>
        <span>Rp ${subtotal.toLocaleString("id-ID")}</span>
      </div>
    `;

    isi.innerHTML = html;
  }

  document.getElementById("keranjangModal").classList.remove("hidden");
}

function tutupKeranjang() {
  document.getElementById("keranjangModal").classList.add("hidden");
}

document.getElementById("btnKeranjang").addEventListener("click", tampilkanKeranjang);

async function ubahQty(id, delta) {
  const user = auth.currentUser;
  if (!user) return alert("Silakan login dulu!");

  const keranjangRef = db.collection("users").doc(user.uid).collection("keranjang").doc(id);
  const snap = await keranjangRef.get();
  if (!snap.exists) return;

  const data = snap.data();
  const newQty = (data.qty || 1) + delta;

  if (newQty <= 0) {
    // jika qty turun ke 0 atau negatif, hapus item
    await keranjangRef.delete();
  } else {
    await keranjangRef.update({ qty: newQty });
  }

  updateKeranjangCount();
  tampilkanKeranjang(); // refresh tampilan isi keranjang
}

// ---------------------- JUMLAH KERANJANG ----------------------
async function updateKeranjangCount() {
  const user = auth.currentUser;
  const countEl = document.getElementById("keranjangCount");
  if (!countEl) return;

  if (!user) {
    countEl.textContent = "0";
    return;
  }

  const snap = await db.collection("users").doc(user.uid).collection("keranjang").get();
  let total = 0;
  snap.forEach((doc) => {
    const item = doc.data();
    total += item.qty || 1;
  });

  countEl.textContent = total;
}

// ---------------------- AUTH ----------------------
function logout() {
  auth.signOut();
}

auth.onAuthStateChanged((user) => {
  const authArea = document.getElementById("auth-area");
  if (!authArea) return;

  if (user) {
    authArea.innerHTML = `
      <div class="flex items-center gap-3">
        <span id="user-email" class="text-sm opacity-90">${user.email}</span>
        <button onclick="logout()" class="bg-red-500 px-3 py-1 rounded-lg hover:bg-red-600 text-sm">Logout</button>
      </div>
    `;
    updateKeranjangCount();
  } else {
    authArea.innerHTML = `
      <button id="btnLogin" class="bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 transition">
        Login
      </button>
    `;
    document.getElementById("keranjangCount").textContent = "0";
    document.getElementById("btnLogin").addEventListener("click", () => {
      window.location.href = "login.html";
    });
  }
});

// ---------------------- REGISTER FUNGSI GLOBAL ----------------------
window.tambahKeranjang = tambahKeranjang;
window.tampilkanKeranjang = tampilkanKeranjang;
window.tutupKeranjang = tutupKeranjang;
window.ubahQty = ubahQty;
