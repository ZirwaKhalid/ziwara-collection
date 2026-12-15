let sb=null, products=[], categories=[], cart=[], activeCategory="All";
const CART_KEY="ziwara_saved_cart_v1";
const SINGLE_STICK_MARKUP=1.30; // +30% extra price for single stick
const MIN_ORDER_AMOUNT=1200; // Minimum order subtotal across entire website

// Products with 0% single-stick markup (exact packPrice / packCount)
const ZERO_MARKUP_PRODUCTS=[
 "150pcs medium almond french tips (5 sticks)",
 "150pcs (5 sticks) short nail tips - wine red almond shaped nail tips",
 "150pcs( 5 sticks) almond-shaped ombre yellow nail tips"
];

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

// Check if product is a direct per-stick item ("Fancy nail stick" title in sticks category)
function isDirectSingleStick(p){
 const cat=String(p.category||"").toLowerCase();
 const normName=String(p.name||"").trim().toLowerCase().replace(/\s+/g," ");
 return cat.includes("stick") && normName.includes("fancy nail stick");
}

// Detect if product belongs to Nail Sticks category & calculate pack vs single stick price
function getStickPricing(p){
 const cat=String(p.category||"").toLowerCase();
 const isStickCat=cat.includes("stick");
 if(!isStickCat)return null;

 const normName=String(p.name||"").trim().toLowerCase().replace(/\s+/g," ");
 if(normName.includes("fancy nail stick")){
  const directPrice=Number(p.price||0);
  return {directSingle:true,packCount:1,packPrice:directPrice,singlePrice:directPrice};
 }

 const text=`${p.name||""} ${p.description||""}`;
 const match=text.match(/(\d+)\s*(?:nail\s*)?sticks?/i);
 const packCount=match?Math.max(2,parseInt(match[1],10)):5;
 const packPrice=Number(p.price||0);

 const isZeroMarkup=ZERO_MARKUP_PRODUCTS.some(z=>{
  const normZ=z.trim().toLowerCase().replace(/\s+/g," ");
  return normName.includes(normZ)||normZ.includes(normName);
 });
 const markup=isZeroMarkup?1.0:SINGLE_STICK_MARKUP;

 const rawSingle=(packPrice/packCount)*markup;
 const singlePrice=isZeroMarkup?Math.round(rawSingle):(Math.ceil(rawSingle/5)*5);

 return {directSingle:false,packCount,packPrice,singlePrice};
}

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
  const baseId=String(item.product_id||item.id).split("__")[0];
  const live=products.find(p=>String(p.id)===baseId);
  if(!live)return null;
  const sp=getStickPricing(live);
  if(sp&&sp.directSingle){
   return {...live,id:String(live.id),product_id:live.id,name:live.name,price:sp.singlePrice,buy_mode:"direct_single",qty:item.qty};
  }
  if(item.buy_mode==="single"&&sp){
   return {...live,id:`${live.id}__single`,product_id:live.id,name:`${live.name} (Single Stick)`,price:sp.singlePrice,buy_mode:"single",qty:item.qty};
  }
  return {...live,id:String(live.id),product_id:live.id,buy_mode:"pack",qty:item.qty};
 }).filter(Boolean);
 saveCart();
}

function setupFooterWa(){let wa=getStoreWa(),wrap=document.getElementById("footerWaWrap");if(wa&&wrap){wrap.innerHTML=`<a class="waBtn" style="margin-top:8px;padding:8px 16px;font-size:.88rem" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent("Assalam-o-Alaikum Ziwara Collection! I have a question about your products.")}">Chat on WhatsApp</a>`}}
function renderCategories(){const el=document.getElementById("categoryChips");const names=["All",...categories.map(c=>c.name)];el.innerHTML=names.map(n=>`<button class="chip ${n===activeCategory?'active':''}" data-cat="${esc(n)}">${esc(n)}</button>`).join("");el.querySelectorAll("button").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;renderCategories();renderProducts()})}

function updateCardStickUI(id){
 const p=products.find(x=>String(x.id)===String(id));
 const sp=p?getStickPricing(p):null;
 if(!sp||sp.directSingle)return;
 const modeEl=document.getElementById(`mode_${id}`);
 const priceEl=document.getElementById(`price_${id}`);
 const qtyBox=document.getElementById(`qtyBox_${id}`);
 if(!modeEl||!priceEl)return;
 const isSingle=modeEl.value==="single";
 priceEl.textContent=isSingle?`${money(sp.singlePrice)} / stick`:`${money(sp.packPrice)} (${sp.packCount} sticks)`;
 if(qtyBox)qtyBox.style.display=isSingle?"flex":"none";
}

function stepCardQty(id,delta){
 const inp=document.getElementById(`cqty_${id}`);
 if(!inp)return;
 let v=(parseInt(inp.value,10)||1)+delta;
 if(v<1)v=1;
 if(v>20)v=20;
 inp.value=v;
}

function renderProducts(){
 const q=document.getElementById("search").value.toLowerCase();
 let list=products.filter(p=>(activeCategory==="All"||p.category===activeCategory)&&(`${p.name} ${p.description||""} ${p.category}`).toLowerCase().includes(q));
 document.getElementById("listingTitle").textContent=activeCategory==="All"?"All products":activeCategory;
 document.getElementById("productGrid").innerHTML=list.length?list.map(p=>{
  const sp=getStickPricing(p);
  let stickControls="";
  if(sp&&sp.directSingle){
   stickControls=`
   <div style="margin:8px 0 6px;">
    <div id="qtyBox_${p.id}" style="display:flex;align-items:center;justify-content:space-between;background:#f7efed;padding:4px 8px;border-radius:10px;">
     <span style="font-size:.78rem;color:#6e4f4b;font-weight:600;">Sticks Qty:</span>
     <div style="display:flex;align-items:center;gap:6px;">
      <button type="button" onclick="stepCardQty('${p.id}',-1)" style="width:24px;height:24px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">−</button>
      <input id="cqty_${p.id}" type="number" min="1" max="20" value="1" readonly style="width:30px;text-align:center;border:none;background:transparent;font-weight:700;font-size:.88rem;color:#4a3330;">
      <button type="button" onclick="stepCardQty('${p.id}',1)" style="width:24px;height:24px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">+</button>
     </div>
    </div>
   </div>`;
  }else if(sp){
   stickControls=`
   <div style="margin:8px 0 6px;">
    <select id="mode_${p.id}" onchange="updateCardStickUI('${p.id}')" style="width:100%;padding:7px 9px;border-radius:10px;border:1px solid #e5d4d0;background:#fff;font-size:.82rem;color:#4a3330;font-weight:600;">
     <option value="single">Single Stick — ${money(sp.singlePrice)} each</option>
     <option value="pack">Full Pack (${sp.packCount} sticks) — ${money(sp.packPrice)}</option>
    </select>
    <div id="qtyBox_${p.id}" style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;background:#f7efed;padding:4px 8px;border-radius:10px;">
     <span style="font-size:.78rem;color:#6e4f4b;font-weight:600;">Sticks Qty:</span>
     <div style="display:flex;align-items:center;gap:6px;">
      <button type="button" onclick="stepCardQty('${p.id}',-1)" style="width:24px;height:24px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">−</button>
      <input id="cqty_${p.id}" type="number" min="1" max="20" value="1" readonly style="width:30px;text-align:center;border:none;background:transparent;font-weight:700;font-size:.88rem;color:#4a3330;">
      <button type="button" onclick="stepCardQty('${p.id}',1)" style="width:24px;height:24px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">+</button>
     </div>
    </div>
   </div>`;
  }
  const initialPrice=sp?`${money(sp.singlePrice)} / stick`:money(p.price);
  return `<article class="productCard"><div class="productPhoto" onclick="openProduct('${p.id}')">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:"Product photo"}</div><div class="productInfo"><h3 onclick="openProduct('${p.id}')">${esc(p.name)}</h3><p>${esc(p.description||"")}</p><span class="viewLink" onclick="openProduct('${p.id}')">View details</span>${stickControls}<div class="price" id="price_${p.id}">${initialPrice}</div><button class="addBtn" onclick="addCart('${p.id}',this)">Add to bag</button></div></article>`;
 }).join(""):'<div class="empty">No products found in this collection yet.</div>';
}

function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function openProduct(id){
 let p=products.find(x=>String(x.id)===String(id));if(!p)return;
 const sp=getStickPricing(p);
 document.getElementById("detailImg").innerHTML=p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:"<p class='muted'>No photo</p>";
 document.getElementById("detailCat").textContent=p.category||"Collection";
 document.getElementById("detailName").textContent=p.name;

 const priceEl=document.getElementById("detailPrice");
 const descEl=document.getElementById("detailDesc");
 const baseDesc=p.description||"Salon-quality nail essential from Ziwara Collection.";

 if(sp&&sp.directSingle){
  priceEl.innerHTML=`
   <div style="margin:6px 0 10px;">
    <div style="font-size:1.1rem;font-weight:700;color:#6e4f4b;margin-bottom:8px;">${money(sp.singlePrice)} / stick</div>
    <div id="modalQtyWrap" style="display:flex;align-items:center;justify-content:space-between;background:#f7efed;padding:7px 12px;border-radius:12px;font-size:.88rem;">
     <span style="color:#6e4f4b;font-weight:600;">Select Quantity:</span>
     <div style="display:flex;align-items:center;gap:8px;">
      <button type="button" id="modalQtyMinus" style="width:28px;height:28px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">−</button>
      <span id="modalQtyVal" style="min-width:22px;text-align:center;font-weight:700;">1</span>
      <button type="button" id="modalQtyPlus" style="width:28px;height:28px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">+</button>
     </div>
    </div>
    <div id="modalLiveTotal" style="margin-top:8px;font-size:1.15rem;font-weight:700;color:#4a3330;">Total: ${money(sp.singlePrice)}</div>
   </div>`;
  descEl.textContent=baseDesc;

  let mQty=1;
  const qtyVal=document.getElementById("modalQtyVal");
  const liveTotal=document.getElementById("modalLiveTotal");
  document.getElementById("modalQtyMinus").onclick=()=>{if(mQty>1){mQty--;qtyVal.textContent=mQty;liveTotal.textContent=`Total: ${money(sp.singlePrice*mQty)}`;}};
  document.getElementById("modalQtyPlus").onclick=()=>{if(mQty<20){mQty++;qtyVal.textContent=mQty;liveTotal.textContent=`Total: ${money(sp.singlePrice*mQty)}`;}};
 }else if(sp){
  priceEl.innerHTML=`
   <div style="margin:6px 0 10px;">
    <select id="modalStickMode" style="width:100%;padding:9px 11px;border-radius:12px;border:1px solid #e5d4d0;background:#fff;font-size:.9rem;color:#4a3330;font-weight:600;margin-bottom:8px;">
     <option value="single">Single Stick — ${money(sp.singlePrice)} each</option>
     <option value="pack">Full Pack (${sp.packCount} sticks) — ${money(sp.packPrice)}</option>
    </select>
    <div id="modalQtyWrap" style="display:flex;align-items:center;justify-content:space-between;background:#f7efed;padding:7px 12px;border-radius:12px;font-size:.88rem;">
     <span style="color:#6e4f4b;font-weight:600;">Select Quantity:</span>
     <div style="display:flex;align-items:center;gap:8px;">
      <button type="button" id="modalQtyMinus" style="width:28px;height:28px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">−</button>
      <span id="modalQtyVal" style="min-width:22px;text-align:center;font-weight:700;">1</span>
      <button type="button" id="modalQtyPlus" style="width:28px;height:28px;border-radius:50%;border:1px solid #d8c2bd;background:#fff;cursor:pointer;font-weight:700;">+</button>
     </div>
    </div>
    <div id="modalLiveTotal" style="margin-top:8px;font-size:1.15rem;font-weight:700;color:#4a3330;">Total: ${money(sp.singlePrice)}</div>
   </div>`;
  descEl.textContent=`${baseDesc}\n\n• Single Stick: ${money(sp.singlePrice)} each\n• Full Pack (${sp.packCount} sticks): ${money(sp.packPrice)}`;

  let mQty=1;
  const modeSel=document.getElementById("modalStickMode");
  const qtyWrap=document.getElementById("modalQtyWrap");
  const qtyVal=document.getElementById("modalQtyVal");
  const liveTotal=document.getElementById("modalLiveTotal");

  function syncModalStick(){
   const isSingle=modeSel.value==="single";
   qtyWrap.style.display=isSingle?"flex":"none";
   const unit=isSingle?sp.singlePrice:sp.packPrice;
   const count=isSingle?mQty:1;
   liveTotal.textContent=`Total: ${money(unit*count)}`;
  }
  modeSel.onchange=syncModalStick;
  document.getElementById("modalQtyMinus").onclick=()=>{if(mQty>1){mQty--;qtyVal.textContent=mQty;syncModalStick();}};
  document.getElementById("modalQtyPlus").onclick=()=>{if(mQty<20){mQty++;qtyVal.textContent=mQty;syncModalStick();}};
 }else{
  priceEl.textContent=money(p.price);
  descEl.textContent=baseDesc;
 }

 const addBtn=document.getElementById("detailAddBtn");
 addBtn.textContent="Add to bag";
 addBtn.onclick=()=>{
  if(sp&&sp.directSingle){
   const mQty=parseInt(document.getElementById("modalQtyVal")?.textContent||"1",10)||1;
   addDirectStick(p,mQty,addBtn);
  }else if(sp){
   const mMode=document.getElementById("modalStickMode")?.value||"single";
   const mQty=parseInt(document.getElementById("modalQtyVal")?.textContent||"1",10)||1;
   addStickCustom(p,mMode,mMode==="single"?mQty:1,addBtn);
  }else{
   addCart(p.id,addBtn);
  }
  setTimeout(()=>{document.getElementById("productDetailModal").classList.remove("open");document.getElementById("cartShade").classList.add("open");renderCart()},350);
 };

 const wa=getStoreWa(),waBtn=document.getElementById("detailWaBtn");
 if(wa){
  const priceNote=(sp&&!sp.directSingle)?`Single: ${money(sp.singlePrice)} | Pack: ${money(sp.packPrice)}`:money(p.price);
  waBtn.style.display="inline-flex";
  waBtn.href=`https://wa.me/${wa}?text=${encodeURIComponent(`Assalam-o-Alaikum Ziwara Collection! I would like to ask about:\n*${p.name}* (${priceNote})`)}`;
 }else{waBtn.style.display="none"}
 document.getElementById("productDetailModal").classList.add("open");
}

function addDirectStick(p,qtyToAdd,btn=null){
 const cartId=String(p.id);
 const unitPrice=Number(p.price||0);
 let existing=cart.find(x=>String(x.id)===cartId);
 if(existing){
  existing.qty+=qtyToAdd;
 }else{
  cart.push({...p,id:cartId,product_id:p.id,name:p.name,price:unitPrice,buy_mode:"direct_single",qty:qtyToAdd});
 }
 saveCart();renderCart();
 if(btn){let orig=btn.textContent;btn.textContent="Added ✓";setTimeout(()=>btn.textContent=orig,900)}
}

function addStickCustom(p,mode,qtyToAdd,btn=null){
 const sp=getStickPricing(p);
 if(!sp)return;
 if(sp.directSingle){addDirectStick(p,qtyToAdd,btn);return;}
 const isSingle=mode==="single";
 const cartId=isSingle?`${p.id}__single`:String(p.id);
 const itemName=isSingle?`${p.name} (Single Stick)`:`${p.name} (Full Pack - ${sp.packCount} sticks)`;
 const unitPrice=isSingle?sp.singlePrice:sp.packPrice;

 let existing=cart.find(x=>String(x.id)===cartId);
 if(existing){
  existing.qty+=qtyToAdd;
 }else{
  cart.push({...p,id:cartId,product_id:p.id,name:itemName,price:unitPrice,buy_mode:mode,qty:qtyToAdd});
 }
 saveCart();renderCart();
 if(btn){let orig=btn.textContent;btn.textContent="Added ✓";setTimeout(()=>btn.textContent=orig,900)}
}

function addCart(id,btn=null){
 let p=products.find(x=>String(x.id)===String(id));if(!p)return;
 const sp=getStickPricing(p);
 if(sp&&sp.directSingle){
  const q=parseInt(document.getElementById(`cqty_${id}`)?.value||"1",10)||1;
  addDirectStick(p,q,btn);
  return;
 }
 if(sp){
  const mode=document.getElementById(`mode_${id}`)?.value||"single";
  const q=mode==="single"?(parseInt(document.getElementById(`cqty_${id}`)?.value||"1",10)||1):1;
  addStickCustom(p,mode,q,btn);
  return;
 }
 let item=cart.find(x=>String(x.id)===String(id));
 if(item)item.qty++;else cart.push({...p,id:String(p.id),product_id:p.id,buy_mode:"pack",qty:1});
 saveCart();renderCart();
 if(btn){let orig=btn.textContent;btn.textContent="Added ✓";setTimeout(()=>btn.textContent=orig,900)}
}

function renderCart(){
 const subtotal=cart.reduce((a,x)=>a+x.price*x.qty,0);
 document.getElementById("cartCount").textContent=cart.reduce((a,x)=>a+x.qty,0);

 let minBanner="";
 if(cart.length&&subtotal<MIN_ORDER_AMOUNT){
  const diff=MIN_ORDER_AMOUNT-subtotal;
  minBanner=`<div style="background:#fff1ee;border:1px solid #e7b9b0;color:#7a3e38;padding:10px 12px;border-radius:10px;font-size:.84rem;margin-bottom:10px;line-height:1.45;"><b>Minimum Order: ${money(MIN_ORDER_AMOUNT)}</b><br>Please add <b>${money(diff)}</b> more to place your order.</div>`;
 }

 document.getElementById("cartLines").innerHTML=cart.length?(minBanner+cart.map(p=>`<div class="cartLine"><div><b>${esc(p.name)}</b><br><small>${money(p.price)} each</small><div class="qty"><button onclick="qty('${esc(p.id)}',-1)">−</button> ${p.qty} <button onclick="qty('${esc(p.id)}',1)">+</button></div></div><b>${money(p.price*p.qty)}</b></div>`).join("")):'<p class="muted">Your bag is empty.</p>';
 document.getElementById("cartTotal").textContent=money(subtotal);

 const submitBtn=document.querySelector("#checkoutForm button[type='submit']");
 if(submitBtn){
  if(subtotal>0&&subtotal<MIN_ORDER_AMOUNT){
   submitBtn.disabled=true;
   submitBtn.style.opacity="0.55";
   submitBtn.textContent=`Minimum Order is ${money(MIN_ORDER_AMOUNT)}`;
  }else{
   submitBtn.disabled=false;
   submitBtn.style.opacity="1";
   submitBtn.textContent="Place order & Send on WhatsApp";
  }
 }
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
 let f=new FormData(e.target),items=cart.map(p=>({product_id:p.product_id||p.id,name:p.name,price:Number(p.price),quantity:p.qty,line_total:Number(p.price)*p.qty})),subtotal=items.reduce((a,x)=>a+x.line_total,0);
 if(subtotal<MIN_ORDER_AMOUNT){
  alert(`Minimum order amount is ${money(MIN_ORDER_AMOUNT)} (excluding delivery). Please add ${money(MIN_ORDER_AMOUNT-subtotal)} more to your bag.`);
  return;
 }
 if(!sb){alert("Store database is not connected yet.");return}

 const zoneEl=document.getElementById("cityZone");
 let fee=zoneEl?(parseInt(zoneEl.value,10)||0):350;
 if(subtotal>=10000)fee=0;
 const grandTotal=subtotal+fee;
 const advance=Math.ceil(grandTotal/2);
 const cod=grandTotal-advance;
 const feeText=fee===0?"FREE":money(fee);

 let customer_name=f.get("customer_name").trim(),phone=f.get("phone").trim(),address=f.get("address").trim(),notes=(f.get("notes")||"").trim();
 let payload={customer_name,phone,address,notes,items,total:grandTotal,status:"Pending"};
 let {error}=await sb.from("orders").insert(payload);
 let msg=document.getElementById("checkoutMessage"),waAction=document.getElementById("waOrderAction");
 if(error){msg.textContent="Sorry, your order could not be submitted. Please contact the store and try again.";return}
 const wa=getStoreWa();
 const lines=items.map(i=>`• ${i.name} × ${i.quantity} — ${money(i.line_total)}`).join("\n");
 const orderText=`*New Order — Ziwara Collection*\n\n*Name:* ${customer_name}\n*Phone:* ${phone}\n*Address:* ${address}${notes?`\n*Notes:* ${notes}`:""}\n\n*Items:*\n${lines}\n\n*Subtotal:* ${money(subtotal)}\n*Delivery:* ${feeText}\n*Grand Total:* ${money(grandTotal)}\n*50% Advance:* ${money(advance)}\n*50% COD:* ${money(cod)}\n\nPlease share advance payment details to confirm my order.`;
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
