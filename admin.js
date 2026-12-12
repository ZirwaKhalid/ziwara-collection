let sb = null, session = null, adminProducts = [], adminCategories = [];
const $ = id => document.getElementById(id), money = n => "Rs. " + Number(n || 0).toLocaleString("en-PK");
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])) }
function formatPkPhone(p) { let d = String(p || "").replace(/\D/g, ""); if (d.startsWith("0")) d = "92" + d.slice(1); return d }
function ready() { return window.ZIWARA_CONFIG && ZIWARA_CONFIG.SUPABASE_URL.startsWith("https://") && ZIWARA_CONFIG.SUPABASE_ANON_KEY.length > 20 }
function showLogin() { $("loginPanel").classList.remove("hidden"); $("dashboard").classList.add("hidden"); $("logoutBtn").classList.add("hidden") }
function showDash() { $("loginPanel").classList.add("hidden"); $("dashboard").classList.remove("hidden"); $("logoutBtn").classList.remove("hidden"); refreshAll() }

async function refreshAll() {
  await Promise.all([loadProducts(), loadCategories(), loadOrders(), loadReviews()]);
}

async function loadProducts() {
  let r = await sb.from("products").select("*").order("created_at", { ascending: false });
  if (r.error) return;
  adminProducts = r.data || [];
  $("statProducts").textContent = adminProducts.length;
  $("adminProducts").innerHTML = adminProducts.length ? adminProducts.map(p => `
    <div class="adminRow">
      <img class="thumb" src="${esc(p.image_url || "")}" onerror="this.style.visibility='hidden'">
      <div class="rowMain">
        <b>${esc(p.name)}</b>
        <small>${esc(p.category)} · ${money(p.price)} · ${p.available ? "Available" : "Unavailable"}</small>
      </div>
      <div class="rowActions">
        <button class="smallBtn" onclick="editProduct('${p.id}')">Edit</button>
        <button class="smallBtn" onclick="deleteProduct('${p.id}')">Delete</button>
      </div>
    </div>
  `).join("") : '<p class="muted">No products yet. Add your first product.</p>';
}

async function loadCategories() {
  let r = await sb.from("categories").select("*").order("name");
  if (r.error) return;
  adminCategories = r.data || [];
  $("adminCategories").innerHTML = adminCategories.map(c => `
    <span class="chip">${esc(c.name)} <button class="smallBtn" onclick="removeCategory('${c.id}')">×</button></span>
  `).join("") || '<p class="muted">No categories yet.</p>';
  $("productCategory").innerHTML = adminCategories.map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join("");
}

async function loadOrders() {
  let r = await sb.from("orders").select("*").order("created_at", { ascending: false });
  if (r.error) { $("adminOrders").innerHTML = '<p class="muted">Could not load orders.</p>'; return }
  let orders = r.data || [];
  $("statOrders").textContent = orders.length;
  $("statPending").textContent = orders.filter(o => o.status === "Pending").length;
  $("adminOrders").innerHTML = orders.length ? orders.map(o => {
    let waPhone = formatPkPhone(o.phone);
    let itemsText = (o.items || []).map(i => `${i.name} × ${i.quantity} (${money(i.line_total)})`).join(", ");
    let waMsg = encodeURIComponent(`Assalam-o-Alaikum ${o.customer_name}! Thank you for your order with Ziwara Collection (${money(o.total)}).\n\nItems: ${itemsText}\nDelivery Address: ${o.address}\n\nPlease reply to confirm your order and address so we can dispatch it!`);
    let waBtn = waPhone ? `<a class="smallBtn" style="background:#25D366;color:#fff;border:none;text-decoration:none;display:inline-flex;align-items:center;gap:6px;font-weight:600" target="_blank" rel="noopener" href="https://wa.me/${waPhone}?text=${waMsg}">WhatsApp Customer</a>` : "";
    return `
      <article class="orderCard">
        <div class="orderTop"><b>${esc(o.customer_name)} · ${money(o.total)}</b><span class="status">${esc(o.status)}</span></div>
        <p>${esc(o.phone)}<br>${esc(o.address)}<br>${(o.items || []).map(i => `${esc(i.name)} × ${i.quantity} — ${money(i.line_total)}`).join("<br>")}<br>${o.notes ? `Notes: ${esc(o.notes)}<br>` : ""}${new Date(o.created_at).toLocaleString()}</p>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px">
          <select class="statusSelect" onchange="setStatus('${o.id}',this.value)">
            ${["Pending", "Confirmed", "Dispatched", "Delivered", "Cancelled"].map(s => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
          </select>
          ${waBtn}
        </div>
      </article>
    `;
  }).join("") : '<p class="muted">No customer orders yet.</p>';
}

async function loadReviews() {
  let r = await sb.from("reviews").select("*").order("created_at", { ascending: false });
  if (r.error) { $("adminReviews").innerHTML = '<p class="muted">Could not load reviews.</p>'; return }
  let reviews = r.data || [];
  $("statReviews").textContent = reviews.filter(rev => !rev.approved).length;
  $("adminReviews").innerHTML = reviews.length ? reviews.map(rev => `
    <article class="orderCard">
      <div class="orderTop">
        <b>${esc(rev.customer_name)} · ${"★".repeat(rev.rating)}${"☆".repeat(5 - rev.rating)}</b>
        <span class="status" style="background:${rev.approved ? "#e3f5ea" : "#fdf0e6"};color:${rev.approved ? "#1e6b3b" : "#8a4b1e"}">
          ${rev.approved ? "Approved (Live)" : "Pending Approval"}
        </span>
      </div>
      ${rev.product_name ? `<small class="muted" style="display:block;margin-bottom:6px">Product: ${esc(rev.product_name)}</small>` : ""}
      <p style="margin:6px 0">${esc(rev.comment)}</p>
      ${rev.photo_url ? `<div style="margin:8px 0"><a href="${esc(rev.photo_url)}" target="_blank" rel="noopener"><img src="${esc(rev.photo_url)}" alt="Review photo" style="width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid #e5d4d0"></a></div>` : ""}
      <small class="muted">${new Date(rev.created_at).toLocaleString()}</small>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        ${rev.approved
          ? `<button class="smallBtn" onclick="toggleReview(${rev.id}, false)">Hide from Store</button>`
          : `<button class="smallBtn" style="background:#25D366;color:#fff;border:none;font-weight:600" onclick="toggleReview(${rev.id}, true)">Approve &amp; Publish</button>`
        }
        <button class="smallBtn" onclick="deleteReview(${rev.id})">Delete</button>
      </div>
    </article>
  `).join("") : '<p class="muted">No customer reviews submitted yet.</p>';
}

window.toggleReview = async (id, approved) => {
  let { error } = await sb.from("reviews").update({ approved }).eq("id", id);
  if (error) alert(error.message);
  else loadReviews();
};

window.deleteReview = async (id) => {
  if (!confirm("Delete this customer review permanently?")) return;
  let { error } = await sb.from("reviews").delete().eq("id", id);
  if (error) alert(error.message);
  else loadReviews();
};

async function setStatus(id, status) {
  let { error } = await sb.from("orders").update({ status }).eq("id", id);
  if (error) alert(error.message);
  else loadOrders();
}

async function uploadPhoto(file) {
  if (!file) return null;
  let ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  let path = `${crypto.randomUUID()}.${ext}`;
  let { error } = await sb.storage.from("product-images").upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  let { data } = sb.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

function openModal(p = null) {
  $("productForm").reset();
  $("productForm").elements.id.value = p?.id || "";
  $("modalTitle").textContent = p ? "Edit product" : "Add a product";
  $("productForm").elements.name.value = p?.name || "";
  $("productForm").elements.category.value = p?.category || adminCategories[0]?.name || "";
  $("productForm").elements.price.value = p?.price ?? "";
  $("productForm").elements.description.value = p?.description || "";
  $("productForm").elements.available.checked = p?.available ?? true;
  $("currentPhoto").textContent = p?.image_url ? "Current photo is saved. Upload another to replace it." : "";
  $("productMessage").textContent = "";
  $("productModal").classList.add("open");
}

window.editProduct = id => openModal(adminProducts.find(p => String(p.id) === String(id)));
window.deleteProduct = async id => { if (!confirm("Delete this product?")) return; let { error } = await sb.from("products").delete().eq("id", id); if (error) alert(error.message); else loadProducts() };
window.removeCategory = async id => { if (!confirm("Delete this category? Products already assigned to it will remain, but the category will disappear.")) return; let { error } = await sb.from("categories").delete().eq("id", id); if (error) alert(error.message); else loadCategories() };

$("productForm").onsubmit = async e => {
  e.preventDefault();
  let f = e.target, btn = f.querySelector("button[type=submit]");
  if (btn) btn.disabled = true;
  $("productMessage").textContent = "Saving…";
  try {
    let id = f.elements.id.value, old = adminProducts.find(p => String(p.id) === String(id));
    let image_url = old?.image_url || null;
    if (f.elements.photo.files[0]) image_url = await uploadPhoto(f.elements.photo.files[0]);
    let data = {
      name: f.elements.name.value.trim(),
      category: f.elements.category.value,
      price: Number(f.elements.price.value),
      description: f.elements.description.value.trim(),
      available: f.elements.available.checked,
      image_url
    };
    let res = id ? await sb.from("products").update(data).eq("id", id) : await sb.from("products").insert(data);
    if (res.error) throw res.error;
    $("productMessage").textContent = "Saved successfully!";
    await loadProducts();
    setTimeout(() => $("productModal").classList.remove("open"), 500);
  } catch (err) {
    $("productMessage").textContent = err.message || "Could not save product.";
  } finally {
    if (btn) btn.disabled = false;
  }
};

$("categoryForm").onsubmit = async e => {
  e.preventDefault();
  let name = new FormData(e.target).get("name").trim();
  let { error } = await sb.from("categories").insert({ name });
  if (error) alert(error.message);
  else { e.target.reset(); loadCategories() }
};

$("loginForm").onsubmit = async e => {
  e.preventDefault();
  let f = new FormData(e.target);
  $("loginMessage").textContent = "Signing in…";
  let { error } = await sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
  $("loginMessage").textContent = error ? error.message : "";
  if (!error) showDash();
};

$("logoutBtn").onclick = async () => { await sb.auth.signOut(); showLogin() };
$("newProductBtn").onclick = () => openModal();
$("modalClose").onclick = () => $("productModal").classList.remove("open");
$("productModal").onclick = e => { if (e.target.id === "productModal") e.currentTarget.classList.remove("open") };
$("refreshOrders").onclick = loadOrders;
$("refreshReviews").onclick = loadReviews;

document.querySelectorAll(".tab").forEach(b => b.onclick = () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === b));
  ["products", "orders", "categories", "reviews"].forEach(t => $(t + "Tab").classList.toggle("hidden", t !== b.dataset.tab));
});

(async () => {
  if (!ready() || !window.supabase) { $("setupNotice").classList.remove("hidden"); showLogin(); return }
  sb = window.supabase.createClient(ZIWARA_CONFIG.SUPABASE_URL, ZIWARA_CONFIG.SUPABASE_ANON_KEY);
  let { data } = await sb.auth.getSession();
  if (data.session) { session = data.session; showDash() } else showLogin();
  sb.auth.onAuthStateChange((_event, s) => { session = s; if (s) showDash(); else showLogin() });
})();
