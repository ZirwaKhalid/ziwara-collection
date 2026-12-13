let sb=null, products=[], categories=[], cart=[], activeCategory="All";
const CART_KEY="ziwara_saved_cart_v1";

function loadSavedCart(){
 try{
  const raw=localStorage.getItem(CART_KEY);
  const parsed=raw?JSON.parse(raw):[];
  cart=Array.isArray(parsed)?parsed:[];
 }catch(e){cart=[];}
}
function saveCart(){
 try{localStorage.setItem(CART_KEY,JSON.stringify(cart));}catch(e){}
}
loadSavedCart();

const money=n=>"Rs. "+Number(n||0).toLocaleString("en-PK");
function configured(){return window.ZIWARA_CONFIG && ZIWARA_CONFIG.SUPABASE_URL.startsWith("https://") && ZIWARA_CONFIG.SUPABASE_ANON_KEY.length>20}
function getStoreWa(){let d=String(window.ZIWARA_CONFIG?.WHATSAPP_NUMBER||"").replace(/\D/g,"");if(d.startsWith("0"))d="92"+d.slice(1);return d}
function initClient(){if(configured()&&window.supabase)sb=window.supabase.createClient(ZIWARA_CONFIG.SUPABASE_URL,ZIWARA_CONFIG.SUPABASE_ANON_KEY)}

async function loadStore(){
 initClient();setupFooterWa();renderCart();
 const grid=document.getElementById("productGrid");
 if(!sb){grid.innerHTML='<div class="empty">The store is nearly ready! The owner needs to connect the free database before products can appear.</div>';return}
 const [pr,cr]=await Promise.all([sb.from("products").select("*").eq("available",true).order("created_at",{ascending:false}),sb.from("categories").select("*").order("name")]);
 if(pr.error||cr.error){grid.innerHTML='<div class="empty">Could not load products. Please try again later.</div>';return}
 products=pr.data||[];categories=cr.data||[];
 syncCartWithProducts();
 renderCategories();renderProducts();renderCart();
}

function syncCartWithProducts(){
 if(!products.length||!cart.length)return;
 cart=cart.map(item=>{
  const live=products.find(p=>String(p.id)===String(item.id));
  return live?{...live,qty:item.qty}:null;
 }).filter(Boolean);
 saveCart();
}

function setupFooterWa(){let wa=getStoreWa(),wrap=document.getElementById("footerWaWrap");if(wa&&wrap){wrap.innerHTML=`<a class="waBtn" style="margin-top:8px;padding:8px 16px;font-size:.88rem" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent("Assalam-o-Alaikum Ziwara Collection! I have a question about your products.")}">Chat on WhatsApp</a>`}}
function renderCategories(){const el=document.getElementById("categoryChips");const names=["All",...categories.map(c=>c.name)];el.innerHTML=names.map(n=>`<button class="chip ${n===activeCategory?'active':''}" data-cat="${esc(n)}">${esc(n)}</button>`).join("");el.querySelectorAll("button").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;renderCategories();renderProducts()})}
function renderProducts(){const q=document.getElementById("search").value.toLowerCase();let list=products.filter(p=>(activeCategory==="All"||p.category===activeCategory)&&(`${p.name} ${p.description||""} ${p.category}`).toLowerCase().includes(q));document.getElementById("listingTitle").textContent=activeCategory==="All"?"All products":activeCategory;document.getElementById("productGrid").innerHTML=list.length?list.map(p=>`<article class="productCard"><div class="productPhoto" onclick="openProduct('${p.id}')">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:"Product photo"}</div><div class="productInfo"><h3 onclick="openProduct('${p.id}')">${esc(p.name)}</h3><p>${esc(p.description||"")}</p><span class="viewLink" onclick="openProduct('${p.id}')">View details</span><div class="price">${money(p.price)}</div><button class="addBtn" onclick="addCart('${p.id}',this)">Add to bag</button></div></article>`).join(""):'<div class="empty">No products found in this collection yet.</div>'}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function openProduct(id){
 let p=products.find(x=>String(x.id)===String(id));if(!p)return;
 document.getElementById("detailImg").innerHTML=p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:"<p class='muted'>No photo</p>";
 document.getElementById("detailCat").textContent=p.category||"Collection";
 document.getElementById("detailName").textContent=p.name;
 document.getElementById("detailPrice").textContent=money(p.price);
 document.getElementById("detailDesc").textContent=p.description||"Salon-quality nail essential from Ziwara Collection.";
 const addBtn=document.getElementById("detailAddBtn");
 addBtn.textContent="Add to bag";
 addBtn.onclick=()=>{addCart(p.id,addBtn);setTimeout(()=>{document.getElementById("productDetailModal").classList.remove("open");document.getElementById("cartShade").classList.add("open");renderCart()},350)};
 const wa=getStoreWa(),waBtn=document.getElementById("detailWaBtn");
 if(wa){waBtn.style.display="inline-flex";waBtn.href=`https://wa.me/${wa}?text=${encodeURIComponent(`Assalam-o-Alaikum Ziwara Collection! I would like to ask about:\n*${p.name}* (${money(p.price)})`)}`}else{waBtn.style.display="none"}
 document.getElementById("productDetailModal").classList.add("open");
}

function addCart(id,btn=null){
 let p=products.find(x=>String(x.id)===String(id));if(!p)return;
 let item=cart.find(x=>String(x.id)===String(id));
 if(item)item.qty++;else cart.push({...p,qty:1});
 saveCart();renderCart();
 if(btn){let orig=btn.textContent;btn.textContent="Added ✓";setTimeout(()=>btn.textContent=orig,900)}
}

function renderCart(){
 document.getElementById("cartCount").textContent=cart.reduce((a,x)=>a+x.qty,0);
 document.getElementById("cartLines").innerHTML=cart.length?cart.map(p=>`<div class="cartLine"><div><b>${esc(p.name)}</b><br><small>${money(p.price)} each</small><div class="qty"><button onclick="qty('${p.id}',-1)">−</button> ${p.qty} <button onclick="qty('${p.id}',1)">+</button></div></div><b>${money(p.price*p.qty)}</b></div>`).join(""):'<p class="muted">Your bag is empty.</p>';
 document.getElementById("cartTotal").textContent=money(cart.reduce((a,x)=>a+x.price*x.qty,0));
}

function qty(id,d){
 let x=cart.find(p=>String(p.id)===String(id));if(!x)return;
 x.qty+=d;
 if(x.qty<1)cart=cart.filter(p=>p!==x);
 saveCart();renderCart();
}

document.getElementById("detailClose").onclick=()=>document.getElementById("productDetailModal").classList.remove("open");
document.getElementById("productDetailModal").onclick=e=>{if(e.target.id==="productDetailModal")e.currentTarget.classList.remove("open")};
document.getElementById("cartOpen").onclick=()=>{document.getElementById("cartShade").classList.add("open");renderCart()};
document.getElementById("cartClose").onclick=()=>document.getElementById("cartShade").classList.remove("open");
document.getElementById("cartShade").onclick=e=>{if(e.target.id==="cartShade")e.currentTarget.classList.remove("open")};
document.getElementById("search").oninput=renderProducts;

document.getElementById("checkoutForm").onsubmit=async e=>{
 e.preventDefault();
 if(!cart.length){alert("Your bag is empty.");return}
 if(!sb){alert("Store database is not connected yet.");return}
 let f=new FormData(e.target),items=cart.map(p=>({product_id:p.id,name:p.name,price:Number(p.price),quantity:p.qty,line_total:Number(p.price)*p.qty})),total=items.reduce((a,x)=>a+x.line_total,0);
 let customer_name=f.get("customer_name").trim(),phone=f.get("phone").trim(),address=f.get("address").trim(),notes=(f.get("notes")||"").trim();
 let payload={customer_name,phone,address,notes,items,total,status:"Pending"};
 let {error}=await sb.from("orders").insert(payload);
 let msg=document.getElementById("checkoutMessage"),waAction=document.getElementById("waOrderAction");
 if(error){msg.textContent="Sorry, your order could not be submitted. Please contact the store and try again.";return}
 const wa=getStoreWa();
 const lines=items.map(i=>`• ${i.name} × ${i.quantity} — ${money(i.line_total)}`).join("\n");
 const orderText=`*New Order — Ziwara Collection*\n\n*Name:* ${customer_name}\n*Phone:* ${phone}\n*Address:* ${address}${notes?`\n*Notes:* ${notes}`:""}\n\n*Items:*\n${lines}\n\n*Subtotal:* ${money(total)}\nPlease confirm my order and delivery charges.`;
 cart=[];saveCart();renderCart();e.target.reset();
 if(wa){
  const waUrl=`https://wa.me/${wa}?text=${encodeURIComponent(orderText)}`;
  msg.textContent="Order saved! Opening WhatsApp to send your order details to Ziwara Collection...";
  waAction.innerHTML=`<a class="waBtn" style="width:100%" target="_blank" rel="noopener" href="${waUrl}">Send Order on WhatsApp</a>`;
  window.open(waUrl,"_blank","noopener");
 }else{
  msg.textContent="Thank you! Your order has been received. We will contact you to confirm availability, delivery charges and payment.";
  waAction.innerHTML="";
 }
};
loadStore();
