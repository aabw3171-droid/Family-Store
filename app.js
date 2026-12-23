const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
// ربط Supabase: المفتاح العام (publishable) آمن للوجود هنا. ممنوع وضع أي مفتاح secret / service_role.
const SUPABASE_URL="https://qhwjowcqgnxzhlyfwqif.supabase.co";
const SUPABASE_KEY="sb_publishable_j70x7yBj11mCP0E839ndZw_yS-1mvOG";
const sb=(window.supabase&&window.supabase.createClient)?window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY):null;
const SHIPPING={"القاهرة":55,"الجيزة":55,"الإسكندرية":65,"القليوبية":60,"الشرقية":65,"الدقهلية":70,"الغربية":70,"المنوفية":65,"البحيرة":75,"كفر الشيخ":75,"دمياط":75,"بورسعيد":75,"الإسماعيلية":70,"السويس":75,"الفيوم":75,"بني سويف":80,"المنيا":90,"أسيوط":100,"سوهاج":110,"قنا":120,"الأقصر":125,"أسوان":140,"مطروح":130,"شمال سيناء":140,"جنوب سيناء":160,"البحر الأحمر":130,"الوادي الجديد":160};
// مجموعات المقاسات الجاهزة (تقدري تعدلي الأرقام من هنا)
const SIZE_SETS={
 baby:{label:"بيبي 6M – 24M",sizes:["6M","12M","18M","24M"]},
 kids1:{label:"أطفال 2Y – 6Y",sizes:["2Y","3Y","4Y","5Y","6Y"]},
 kids2:{label:"أطفال 4Y – 8Y",sizes:["4Y","5Y","6Y","7Y","8Y"]},
 junior1:{label:"جونيور 9Y – 14Y",sizes:["9Y","10Y","11Y","12Y","13Y","14Y"]},
 junior2:{label:"جونيور 10Y – 16Y",sizes:["10Y","11Y","12Y","13Y","14Y","15Y","16Y"]},
 custom:{label:"مقاسات مخصصة",sizes:[]}
};
const STATUS_AR={new:"جديد",confirmed:"مؤكد",preparing:"قيد التجهيز",shipped:"تم الشحن",delivered:"تم التسليم",cancelled:"ملغي"};
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const uuid=()=>(crypto.randomUUID?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{let r=Math.random()*16|0;return(c==="x"?r:(r&3|8)).toString(16)}));
let products=[],cart=store.get("fs_cart",[]),settings={whatsapp:""},isAdmin=false,adminOrders=[],fv=[];
let activeFilter="الكل",activeCategory=null,priceMode="retail";
const money=n=>Number(n||0).toLocaleString("ar-EG")+" ج.م";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const saveCart=()=>store.set("fs_cart",cart);
function toast(t){let x=$("#toast");x.textContent=t;x.classList.add("show");setTimeout(()=>x.classList.remove("show"),2800)}
function sizeRank(l){const m=/^(\d+(?:\.\d+)?)\s*([MY])$/i.exec(String(l).trim());return m?(m[2].toUpperCase()==="M"?0:1000)+Number(m[1]):5000}
function sortSizes(o){return Object.fromEntries(Object.entries(o||{}).sort((a,b)=>sizeRank(a[0])-sizeRank(b[0])||a[0].localeCompare(b[0])))}
function stock(p){return (p.variants||[]).reduce((t,v)=>t+Object.values(v.sizes||{}).reduce((a,b)=>a+Number(b),0),0)}

/* ============ تحميل البيانات من Supabase ============ */
async function loadData(){
 if(!sb){$("#productGrid").innerHTML='<div class="empty">تعذر تحميل المتجر. تأكدي من الاتصال بالإنترنت وحدّثي الصفحة.</div>';return}
 const [p,v,s]=await Promise.all([
  sb.from("products").select("*").order("created_at",{ascending:false}),
  sb.from("product_variants").select("*").order("sort_order",{ascending:true}),
  sb.from("product_sizes").select("*")
 ]);
 const err=p.error||v.error||s.error;
 if(err){console.warn(err);$("#productGrid").innerHTML='<div class="empty">تعذر تحميل المنتجات حالياً. حاولي مرة أخرى بعد قليل.</div>';return}
 const map={};
 products=p.data.map(r=>{const o={id:r.id,name:r.name,price:Number(r.retail_price),wholesalePrice:Number(r.wholesale_price),wholesaleMin:r.wholesale_min||1,category:r.category,gender:r.gender,season:r.season||"",description:r.description||"",featured:!!r.featured,active:r.is_active!==false,image:r.image_url||"",variants:[]};map[o.id]=o;return o});
 const vmap={};
 v.data.forEach(r=>{const pr=map[r.product_id];if(!pr)return;const o={id:r.id,color:r.color_name,image:r.image_url||"",image2:r.image_url2||"",image3:r.image_url3||"",sizes:{}};pr.variants.push(o);vmap[r.id]=o});
 s.data.forEach(r=>{let o=r.variant_id?vmap[r.variant_id]:(map[r.product_id]?.variants[0]);if(o)o.sizes[r.size_label]=Number(r.stock)});
 products.forEach(pr=>{if(!pr.variants.length)pr.variants.push({id:null,color:"متاح",image:pr.image,sizes:{}});pr.variants.forEach(x=>x.sizes=sortSizes(x.sizes))});
 cart=cart.filter(i=>products.some(p=>p.id===i.id&&p.variants[i.colorIndex||0]));saveCart();
 renderProducts();renderCart();
}
async function loadSettings(){
 if(!sb)return;
 const {data}=await sb.from("store_settings").select("value").eq("key","public_contact").maybeSingle();
 settings.whatsapp=String(data?.value?.whatsapp||"").replace(/\D/g,"");
}

/* ============ المتجر ============ */
function visibleProducts(){return products.filter(p=>p.active)}
function sizeOptions(v){const e=Object.entries(v.sizes||{});return e.length?e.map(([z,q])=>`<option value="${esc(z)}" ${q<=0?"disabled":""}>${esc(z)} — ${q>0?"متاح "+q:"نفذ"}</option>`).join(""):'<option value="">غير متاح</option>'}
function renderProducts(){
 let list=visibleProducts().filter(p=>(!activeCategory||p.category===activeCategory)&&(activeFilter==="الكل"||(activeFilter==="الأكثر مبيعاً"?p.featured:p.gender===activeFilter)));
 $("#productGrid").innerHTML=list.length?list.map(p=>{let v=p.variants[0];return `<article class="product-card"><div class="product-image" id="photo-${p.id}">${v.image?`<img src="${esc(v.image)}" alt="${esc(p.name)}" onerror="this.remove()">`:`<span class="placeholder">✿</span>`}</div><div class="product-info"><small>${esc(p.category)} · ${esc(p.gender)}</small><h3>${esc(p.name)}</h3><div class="price-pair"><span>قطاعي <b>${money(p.price)}</b></span><span>جملة <b>${money(p.wholesalePrice||p.price)}</b></span></div><label>اللون<select id="color-${p.id}" onchange="changeProductColor('${p.id}')">${p.variants.map((x,i)=>`<option value="${i}">${esc(x.color)}</option>`).join("")}</select></label><label>المقاس<select id="size-${p.id}">${sizeOptions(v)}</select></label><button class="add-btn" onclick="addToCart('${p.id}')">أضيفي للسلة</button></div></article>`}).join(""):'<div class="empty">لا توجد منتجات في هذا القسم حالياً.</div>';
}
function changeProductColor(id){let p=products.find(x=>x.id===id),v=p.variants[Number($("#color-"+id).value)];$("#size-"+id).innerHTML=sizeOptions(v);$("#photo-"+id).innerHTML=v.image?`<img src="${esc(v.image)}" alt="${esc(p.name)}">`:'<span class="placeholder">✿</span>'}
function addToCart(id){
 let p=products.find(x=>x.id===id),vi=Number($(`#color-${id}`).value||0),v=p.variants[vi],size=$(`#size-${id}`).value;
 if(!size||!(v.sizes[size]>0))return toast("المقاس غير متاح");
 let item=cart.find(x=>x.id===id&&x.size===size&&x.colorIndex===vi&&x.mode===priceMode);
 if(item){if(item.qty>=v.sizes[size])return toast("الكمية المطلوبة غير متاحة");item.qty++}else cart.push({id,size,colorIndex:vi,color:v.color,qty:1,mode:priceMode});
 saveCart();renderCart();toast("تمت الإضافة للسلة");
}
function itemPrice(item){let p=products.find(x=>x.id===item.id);return Number(item.mode==="wholesale"?(p?.wholesalePrice??p?.price):(p?.price)||0)}
function subtotal(){return cart.reduce((sum,i)=>sum+itemPrice(i)*i.qty,0)}
function renderCart(){
 $("#cartCount").textContent=cart.reduce((a,i)=>a+i.qty,0);$("#cartSubtotal").textContent=money(subtotal());
 $("#cartItems").innerHTML=cart.length?cart.map((i,n)=>{let p=products.find(x=>x.id===i.id);return `<div class="cart-row"><div><b>${esc(p?.name||"منتج")}</b><small>${i.mode==="wholesale"?"سعر جملة":"سعر قطاعي"} · اللون: ${esc(i.color||"-")} · المقاس: ${esc(i.size)} · ${money(itemPrice(i))}</small><button onclick="removeCart(${n})">حذف</button></div><input type="number" min="1" max="${p?.variants?.[i.colorIndex||0]?.sizes?.[i.size]||1}" value="${i.qty}" onchange="changeQty(${n},this.value)"></div>`}).join(""):'<div class="empty">السلة فارغة — اختاري منتجاتك أولاً ♥</div>';
}
function removeCart(n){cart.splice(n,1);saveCart();renderCart()}
function changeQty(n,v){let i=cart[n],p=products.find(x=>x.id===i.id),q=Math.max(1,Math.min(Number(v)||1,p.variants[i.colorIndex||0].sizes[i.size]||1));i.qty=q;saveCart();renderCart()}
function showPanel(id){$(id).classList.add("show")}
function closeAll(){$$(".overlay").forEach(x=>x.classList.remove("show"))}
$("#cartOpen").onclick=()=>{renderCart();showPanel("#cartPanel")};
$("#checkoutOpen").onclick=()=>{if(!cart.length)return toast("السلة فارغة");closeAll();renderGovernorates();updateCheckout();showPanel("#checkoutPanel")};
$$("[data-close]").forEach(b=>b.onclick=closeAll);
$$(".overlay").forEach(o=>o.addEventListener("click",e=>{if(e.target===o)closeAll()}));
$$(".filter").forEach(b=>b.onclick=()=>{$$(".filter").forEach(x=>x.classList.remove("active"));b.classList.add("active");activeFilter=b.dataset.filter;activeCategory=null;renderProducts()});
$$(".category-tile").forEach(b=>b.onclick=()=>{activeCategory=b.dataset.cat;activeFilter="الكل";$$(".filter").forEach(x=>x.classList.toggle("active",x.dataset.filter==="الكل"));$("#shop").scrollIntoView();renderProducts()});
function renderGovernorates(){let g=$("#governorate");g.innerHTML='<option value="">اختاري المحافظة</option>'+Object.keys(SHIPPING).map(x=>`<option>${x}</option>`).join("")}
function updateCheckout(){let g=$("#governorate").value,ship=SHIPPING[g];$("#checkoutSubtotal").textContent=money(subtotal());$("#shippingCost").textContent=ship?money(ship):"—";$("#checkoutTotal").textContent=ship?money(subtotal()+ship):"—"}
$("#governorate").onchange=updateCheckout;
$("#globalPriceMode").onchange=e=>{priceMode=e.target.value};
/* ===== Checkout safety patch: persist order before clearing cart or opening WhatsApp ===== */
$("#checkoutForm").onsubmit=async e=>{
 e.preventDefault();
 if(!cart.length)return toast("السلة فارغة");
 if(!sb)return toast("تعذر الاتصال بقاعدة البيانات. لم يتم تسجيل الطلب.");
 const form=e.currentTarget,submit=form.querySelector('[type="submit"]');
 if(submit?.disabled)return;
 const f=new FormData(form),g=String(f.get("governorate")||""),ship=SHIPPING[g];
 if(!ship)return toast("اختاري المحافظة");
 if(!settings.whatsapp)return toast("رقم واتساب المتجر غير مضبوط بعد. تواصلي مع الإدارة.");
 const bad=cart.find(i=>i.mode==="wholesale"&&i.qty<(products.find(p=>p.id===i.id)?.wholesaleMin||1));
 if(bad){const p=products.find(x=>x.id===bad.id);return toast(`الحد الأدنى لجملة ${p.name}: ${p.wholesaleMin||1} قطعة`)}
 const number="FS"+Date.now().toString().slice(-7),sub=subtotal();
 const items=cart.map(i=>({name:products.find(p=>p.id===i.id)?.name||"منتج",color:i.color||"",size:i.size,qty:Number(i.qty),mode:i.mode,price:itemPrice(i)}));
 const lines=items.map(i=>`- ${i.name} | اللون: ${i.color} | المقاس: ${i.size} × ${i.qty} (${i.mode==="wholesale"?"جملة":"قطاعي"}) = ${money(i.price*i.qty)}`);
 const customerName=String(f.get("name")||"").trim(),phone=String(f.get("phone")||"").trim(),area=String(f.get("area")||"").trim(),address=String(f.get("address")||"").trim(),notes=String(f.get("notes")||"").trim();
 if(!customerName||!phone||!area||!address)return toast("أكملي الاسم ورقم الهاتف والمنطقة والعنوان");
 const fullNotes=[notes,"تفاصيل المنتجات:",...lines].filter(Boolean).join("\n");
 const msg=[`طلب جديد ${number}`,`الاسم: ${customerName}`,`الموبايل: ${phone}`,`العنوان: ${g} - ${area} - ${address}`,...lines,`المنتجات: ${money(sub)}`,`الشحن: ${money(ship)}`,`الإجمالي: ${money(sub+ship)}`,`الدفع عند الاستلام`].join("\n");
 if(submit){submit.disabled=true;submit.dataset.oldText=submit.textContent;submit.textContent="جاري تسجيل الطلب..."}
 try{
   const {data,error}=await sb.from("orders").insert({
     order_number:number,customer_name:customerName,phone,governorate:g,area,address,
     notes:fullNotes,sales_type:items.some(i=>i.mode==="wholesale")?"wholesale":"retail",
     subtotal:sub,shipping_cost:ship,total:sub+ship
   });
   if(error)throw error;
   cart=[];saveCart();renderCart();form.reset();closeAll();
   toast("تم تسجيل الطلب بنجاح: "+number);
   window.location.href="https://wa.me/"+settings.whatsapp+"?text="+encodeURIComponent(msg);
 }catch(err){
   console.error("FamilyStore order save failed",err);
   toast("لم يتم تسجيل الطلب. السلة محفوظة كما هي. السبب: "+(err.message||"خطأ اتصال"));
 }finally{
   if(submit){submit.disabled=false;submit.textContent=submit.dataset.oldText||"تأكيد الطلب"}
 }
};

/* ============ الإدارة (تسجيل دخول Supabase) ============ */
async function refreshAdmin(){
 isAdmin=false;if(!sb)return;
 const {data:{session}}=await sb.auth.getSession();if(!session)return;
 const {data}=await sb.from("profiles").select("role").eq("id",session.user.id).maybeSingle();
 isAdmin=data?.role==="admin";
}
async function enterAdmin(){
 await refreshAdmin();
 $("#adminLogin").hidden=isAdmin;$("#adminContent").hidden=!isAdmin;
 if(isAdmin){await loadData();await loadOrders();resetProductForm();renderAdmin()}
}
$("#adminOpen").onclick=async()=>{showPanel("#adminPanel");await enterAdmin()};
$("#adminLoginBtn").onclick=async()=>{
 if(!sb)return toast("تعذر الاتصال بالخادم");
 const email=$("#adminEmail").value.trim(),password=$("#adminPass").value;
 if(!email||!password)return toast("اكتبي الإيميل وكلمة السر");
 const {error}=await sb.auth.signInWithPassword({email,password});
 if(error)return toast("بيانات الدخول غير صحيحة");
 $("#adminPass").value="";
 await refreshAdmin();
 if(!isAdmin){await sb.auth.signOut();return toast("هذا الحساب ليس حساب إدارة")}
 await enterAdmin();
};
$("#adminLogout").onclick=async()=>{if(sb)await sb.auth.signOut();isAdmin=false;$("#adminLogin").hidden=false;$("#adminContent").hidden=true;await loadData()};
$$(".admin-tabs button[data-tab]").forEach(b=>b.onclick=()=>{$$(".admin-tabs button[data-tab]").forEach(x=>x.classList.remove("active"));b.classList.add("active");["productsTab","ordersTab","settingsTab","shippingTab","discountTab","moveTab","shareTab"].forEach(id=>{const el=$("#"+id);if(el)el.hidden=id!==b.dataset.tab});if(b.dataset.tab!=="shareTab"&&b.dataset.tab!=="moveTab")renderAdmin()});

/* ---- نموذج المنتج: ألوان + صورة لكل لون + مجموعة مقاسات ---- */
const newVariant=()=>({color:"",image:"",image2:"",image3:"",set:"custom",sizes:{},busy:false});
function detectSet(sizes){const keys=Object.keys(sizes).sort().join();for(const [k,s] of Object.entries(SIZE_SETS)){if(k!=="custom"&&s.sizes.slice().sort().join()===keys)return k}return "custom"}
function renderVariantBuilder(){
 $("#variantBuilder").innerHTML=fv.map((v,i)=>`<div class="vcard" data-i="${i}">
  <div class="vhead"><input class="v-color" placeholder="اسم اللون (مثال: أحمر)" value="${esc(v.color)}"><button type="button" class="v-del" title="حذف اللون">×</button></div>
  <div class="vimgs" style="display:flex;gap:10px;flex-wrap:wrap">${["image","image2","image3"].map((k,n)=>`<div class="vimg" style="flex:1;min-width:90px"><div class="vpreview">${v[k]?`<img src="${esc(v[k])}" alt="">`:"✿"}</div><label class="upload-btn">📷 ${v[k]?"تغيير":"صورة "+(n+1)}<input class="v-file" data-slot="${k}" type="file" accept="image/*"></label>${v[k]&&n>0?`<button type="button" class="v-imgdel" data-slot="${k}">حذف الصورة</button>`:""}</div>`).join("")}<span class="vstatus">${v.busy?"جاري رفع الصورة...":""}</span></div>
  <label>مجموعة المقاسات<select class="v-set">${Object.entries(SIZE_SETS).map(([k,s])=>`<option value="${k}" ${v.set===k?"selected":""}>${s.label}</option>`).join("")}</select></label>
  <div class="vsizes">${Object.entries(sortSizes(v.sizes)).map(([z,q])=>`<div class="vsize"><b>${esc(z)}</b><input class="v-qty" data-size="${esc(z)}" type="number" min="0" value="${q}" placeholder="الكمية"><button type="button" class="v-size-del" data-size="${esc(z)}" title="حذف المقاس">×</button></div>`).join("")||'<span class="hint">اختاري مجموعة مقاسات أو أضيفي مقاساً.</span>'}</div>
  <div class="vaddsize"><input class="v-newsize" placeholder="مقاس إضافي مثل 7Y"><button type="button" class="v-add-size">+ مقاس</button></div>
 </div>`).join("");
}
function applySet(i,key){
 const v=fv[i];v.set=key;
 if(key!=="custom"){const old=v.sizes;v.sizes={};SIZE_SETS[key].sizes.forEach(z=>v.sizes[z]=Number(old[z]||0))}
}
async function compressImage(file,max=900,q=.82){
 const bmp=await createImageBitmap(file);const sc=Math.min(1,max/Math.max(bmp.width,bmp.height));
 const c=document.createElement("canvas");c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);
 c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
 return await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error("تعذر معالجة الصورة")),"image/jpeg",q));
}
async function uploadVariantImage(i,file,slot){slot=slot||"image";
 if(!sb)return toast("تعذر الاتصال بالخادم");
 fv[i].busy=true;renderVariantBuilder();
 try{
  const blob=await compressImage(file),path=uuid()+".jpg";
  const {error}=await sb.storage.from("product-images").upload(path,blob,{contentType:"image/jpeg",upsert:false});
  if(error)throw error;
  fv[i][slot]=sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
  toast("تم رفع الصورة");
 }catch(e){toast("فشل رفع الصورة: "+(e.message||e))}
 fv[i].busy=false;renderVariantBuilder();
}
const vb=$("#variantBuilder");
vb.addEventListener("input",e=>{const c=e.target.closest(".vcard");if(!c)return;const i=Number(c.dataset.i);
 if(e.target.classList.contains("v-color"))fv[i].color=e.target.value;
 if(e.target.classList.contains("v-qty"))fv[i].sizes[e.target.dataset.size]=Math.max(0,Number(e.target.value)||0)});
vb.addEventListener("change",e=>{const c=e.target.closest(".vcard");if(!c)return;const i=Number(c.dataset.i);
 if(e.target.classList.contains("v-set")){applySet(i,e.target.value);renderVariantBuilder()}
 if(e.target.classList.contains("v-file")&&e.target.files[0])uploadVariantImage(i,e.target.files[0],e.target.dataset.slot)});
vb.addEventListener("click",e=>{const c=e.target.closest(".vcard");if(!c)return;const i=Number(c.dataset.i);
 if(e.target.classList.contains("v-imgdel")){fv[i][e.target.dataset.slot]="";renderVariantBuilder()}
 if(e.target.classList.contains("v-del")){fv.splice(i,1);if(!fv.length)fv.push(newVariant());renderVariantBuilder()}
 if(e.target.classList.contains("v-size-del")){delete fv[i].sizes[e.target.dataset.size];fv[i].set="custom";renderVariantBuilder()}
 if(e.target.classList.contains("v-add-size")){const inp=c.querySelector(".v-newsize"),z=inp.value.trim().toUpperCase();if(!z)return;if(!(z in fv[i].sizes))fv[i].sizes[z]=0;fv[i].set=detectSet(fv[i].sizes);renderVariantBuilder()}});
$("#addColor").onclick=()=>{fv.push(newVariant());renderVariantBuilder()};
function resetProductForm(){const f=$("#productForm");f.reset();f.elements.id.value="";f.elements.active.checked=true;fv=[newVariant()];renderVariantBuilder()}
$("#productForm").onsubmit=async e=>{
 e.preventDefault();if(!sb||!isAdmin)return toast("سجّلي دخول الإدارة أولاً");
 const f=new FormData(e.target);
 if(fv.some(v=>v.busy))return toast("استني لحد ما الصورة تخلص رفع");
 const vars=fv.filter(v=>v.color.trim()||Object.keys(v.sizes).length);
 if(!vars.length||vars.some(v=>!v.color.trim()||!Object.keys(v.sizes).length))return toast("كل لون لازم يكون له اسم ومقاسات");
 const id=f.get("id")||uuid(),btn=e.submitter||e.target.querySelector("[type=submit]");btn.disabled=true;
 try{
  let r=await sb.from("products").upsert({id,name:String(f.get("name")).trim(),description:String(f.get("description")||""),category:f.get("category"),gender:f.get("gender"),retail_price:Number(f.get("price")),wholesale_price:Number(f.get("wholesalePrice")),wholesale_min:Number(f.get("wholesaleMin")||1),image_url:vars[0].image||null,featured:f.has("featured"),is_active:f.has("active"),updated_at:new Date().toISOString()});
  if(r.error)throw r.error;
  r=await sb.from("product_sizes").delete().eq("product_id",id);if(r.error)throw r.error;
  r=await sb.from("product_variants").delete().eq("product_id",id);if(r.error)throw r.error;
  const vrows=vars.map((v,n)=>({id:uuid(),product_id:id,color_name:v.color.trim(),image_url:v.image||null,image_url2:v.image2||null,image_url3:v.image3||null,sort_order:n}));
  r=await sb.from("product_variants").insert(vrows);if(r.error)throw r.error;
  const srows=[];vars.forEach((v,n)=>Object.entries(v.sizes).forEach(([z,q])=>srows.push({product_id:id,variant_id:vrows[n].id,size_label:z,stock:Number(q)||0})));
  r=await sb.from("product_sizes").insert(srows);if(r.error)throw r.error;
  await loadData();resetProductForm();renderAdmin();toast("تم حفظ المنتج");
 }catch(err){toast("تعذر الحفظ: "+(err.message||err))}
 btn.disabled=false;
};
function editProduct(id){
 let p=products.find(x=>x.id===id),f=$("#productForm");
 Object.entries({id:p.id,name:p.name,price:p.price,wholesalePrice:p.wholesalePrice,wholesaleMin:p.wholesaleMin,category:p.category,gender:p.gender,description:p.description}).forEach(([k,v])=>f.elements[k].value=v);
 f.elements.featured.checked=p.featured;f.elements.active.checked=p.active;
 fv=p.variants.map(v=>({color:v.color==="متاح"&&!v.id?"":v.color,image:v.image||"",image2:v.image2||"",image3:v.image3||"",set:detectSet(v.sizes),sizes:{...v.sizes},busy:false}));
 renderVariantBuilder();$("#productsTab").scrollIntoView({block:"start"});
}
async function deleteProduct(id){
 if(!confirm("حذف المنتج نهائياً؟"))return;
 try{
  let r=await sb.from("product_sizes").delete().eq("product_id",id);if(r.error)throw r.error;
  r=await sb.from("product_variants").delete().eq("product_id",id);if(r.error)throw r.error;
  r=await sb.from("products").delete().eq("id",id);if(r.error)throw r.error;
  await loadData();renderAdmin();toast("تم الحذف");
 }catch(err){toast("تعذر الحذف: "+(err.message||err))}
}
async function loadOrders(){
 if(!sb)return;const {data,error}=await sb.from("orders").select("*").order("created_at",{ascending:false}).limit(100);
 adminOrders=error?[]:data;
}
function renderAdmin(){
 $("#adminProducts").innerHTML=products.map(p=>`<div class="admin-list"><span>${esc(p.name)}${p.active?"":" (مخفي)"} — قطاعي ${money(p.price)} / جملة ${money(p.wholesalePrice)} — مخزون ${stock(p)}</span><span><button onclick="editProduct('${p.id}')">تعديل</button><button onclick="deleteProduct('${p.id}')">حذف</button></span></div>`).join("")||'<p class="muted">لا توجد منتجات بعد. أضيفي أول منتج من النموذج.</p>';
 $("#adminOrders").innerHTML=adminOrders.length?adminOrders.map(o=>`<div class="admin-list"><span><b>${esc(o.order_number)}</b> · ${esc(o.customer_name)} · ${money(o.total)}<br>${new Date(o.created_at).toLocaleString("ar-EG")}</span><span><select onchange="setOrderStatus('${o.id}',this.value)">${Object.entries(STATUS_AR).map(([k,l])=>`<option value="${k}" ${o.status===k?"selected":""}>${l}</option>`).join("")}</select><button onclick="printOrder('${o.id}')">طباعة</button></span></div>`).join(""):'<p class="muted">لا توجد طلبات مسجلة بعد. الطلبات تصلك أساساً على واتساب.</p>';
 $("#whatsappNumber").value=settings.whatsapp;
}
async function setOrderStatus(id,status){const {error}=await sb.from("orders").update({status}).eq("id",id);toast(error?"تعذر تحديث الحالة":"تم تحديث الحالة")}
function printOrder(id){
 let o=adminOrders.find(x=>x.id===id);if(!o)return;let w=window.open("","_blank");
 w.document.write(`<html dir="rtl"><meta charset="utf-8"><title>طلب ${esc(o.order_number)}</title><body style="font-family:Arial;padding:30px"><h2>FamilyStore — ${esc(o.order_number)}</h2><p>${esc(o.customer_name)} | ${esc(o.phone)}</p><p>${esc(o.governorate)} - ${esc(o.area)} - ${esc(o.address)}</p><hr><pre style="font-family:Arial;white-space:pre-wrap">${esc(o.notes)}</pre><hr><p>المنتجات: ${money(o.subtotal)}</p><p>الشحن: ${money(o.shipping_cost)}</p><h3>الإجمالي: ${money(o.total)}</h3><p>الدفع عند الاستلام</p><script>window.print()<\/script></body></html>`);w.document.close();
}
$("#exportOrders").onclick=()=>{
 let rows=[["رقم الطلب","التاريخ","الاسم","الموبايل","المحافظة","الإجمالي","الحالة"],...adminOrders.map(o=>[o.order_number,new Date(o.created_at).toLocaleString("ar-EG"),o.customer_name,o.phone,o.governorate,o.total,STATUS_AR[o.status]||o.status])];
 let csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
 let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="FamilyStore-orders.csv";a.click();
};
$("#saveSettings").onclick=async()=>{
 const n=$("#whatsappNumber").value.replace(/\D/g,"");
 const {error}=await sb.from("store_settings").upsert({key:"public_contact",value:{whatsapp:n},updated_at:new Date().toISOString()});
 if(error)return toast("تعذر حفظ الإعدادات");settings.whatsapp=n;toast("تم حفظ الإعدادات");
};

$("#year").textContent=new Date().getFullYear();
renderCart();
Promise.resolve().then(()=>Promise.all([loadData(),loadSettings()]));
/* ============ استيراد منتجات من Excel / CSV ============ */
(function(){
 const XLSX_URL="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
 let xp=null;
 const loadXlsx=()=>window.XLSX?Promise.resolve():(xp=xp||new Promise((res,rej)=>{const s=document.createElement("script");s.src=XLSX_URL;s.onload=res;s.onerror=()=>{xp=null;rej(new Error("تعذر تحميل مكتبة Excel. جرّبي حفظ الملف بصيغة CSV."))};document.head.appendChild(s)}));
 const norm=s=>String(s??"").trim().replace(/[\u064B-\u0652]/g,"").replace(/[\s_\-]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").toLowerCase();
 const COLS={name:["اسمالمنتج","الاسم","name","product"],price:["سعرالقطاعي","القطاعي","سعرالبيع","price","retail"],wprice:["سعرالجمله","الجمله","wholesale","wholesaleprice"],wmin:["اقلكميهجمله","اقلكميه","الحدالادني","wholesalemin","min"],cat:["القسم","category"],gender:["النوع","الجنس","gender"],color:["اللون","color"],size:["المقاس","size"],qty:["الكميه","المخزون","qty","stock"],img:["رابطالصوره","الصوره","image","imageurl"],img2:["رابطالصوره2","الصوره2","image2","imageurl2"],img3:["رابطالصوره3","الصوره3","image3","imageurl3"],desc:["وصف","الوصف","description"],feat:["الاكثرمبيعا","مميز","featured"]};
 const LOOK={};Object.entries(COLS).forEach(([k,a])=>a.forEach(x=>LOOK[x]=k));
 const toNum=v=>Number(String(v??"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^\d.]/g,""));
 const CAT={baby:"Baby",بيبي:"Baby",kids:"Kids",اطفال:"Kids",طفل:"Kids",junior:"Junior",جونيور:"Junior"};
 const GEN={بناتي:"بناتي",بنات:"بناتي",girl:"بناتي",girls:"بناتي",ولادي:"ولادي",اولاد:"ولادي",ولد:"ولادي",boy:"ولادي",boys:"ولادي",مشترك:"مشترك",both:"مشترك",unisex:"مشترك"};
 function parseCSV(text){
  text=text.replace(/^\uFEFF/,"");
  const first=text.split(/\r?\n/)[0]||"";
  const d=[",",";","\t"].map(c=>[c,first.split(c).length]).sort((a,b)=>b[1]-a[1])[0][0];
  const rows=[];let row=[],cur="",q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
   if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
   else if(c==='"')q=true;
   else if(c===d){row.push(cur);cur=""}
   else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cur);cur="";rows.push(row);row=[]}
   else cur+=c}
  if(cur!==""||row.length){row.push(cur);rows.push(row)}
  return rows.filter(r=>r.some(x=>String(x).trim()!==""));
 }
 async function readRows(file){
  if(/\.csv$/i.test(file.name)){return parseCSV(await file.text())}
  await loadXlsx();
  const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:"",raw:false}).filter(r=>r.some(x=>String(x).trim()!==""));
 }
 function build(rows){
  const errors=[],map={};
  const head=rows[0]||[];head.forEach((h,i)=>{const k=LOOK[norm(h)];if(k&&!(k in map))map[k]=i});
  ["name","price","size"].forEach(k=>{if(!(k in map))errors.push("عمود ناقص: "+({name:"اسم المنتج",price:"سعر القطاعي",size:"المقاس"})[k])});
  if(errors.length)return {errors};
  const g=(r,k)=>k in map?String(r[map[k]]??"").trim():"";
  const prods=new Map();
  rows.slice(1).forEach((r,i)=>{
   const ln="سطر "+(i+2)+": ",name=g(r,"name");
   if(!name&&!g(r,"size"))return;
   if(!name)return errors.push(ln+"اسم المنتج فاضي");
   let p=prods.get(name);
   if(!p){
    const price=toNum(g(r,"price")),wp=g(r,"wprice")?toNum(g(r,"wprice")):price,wm=g(r,"wmin")?toNum(g(r,"wmin")):1;
    if(!(price>0))return errors.push(ln+"سعر القطاعي غير صحيح ("+name+")");
    const cat=CAT[norm(g(r,"cat"))];if(!cat)return errors.push(ln+"القسم غير معروف (بيبي / أطفال / جونيور)");
    const gen=g(r,"gender")?GEN[norm(g(r,"gender"))]:"مشترك";if(!gen)return errors.push(ln+"النوع غير معروف (بناتي / ولادي / مشترك)");
    p={name,price,wprice:wp>0?wp:price,wmin:wm>0?wm:1,cat,gen,desc:g(r,"desc"),feat:["نعم","yes","1","true","x","✓"].includes(norm(g(r,"feat"))),variants:new Map()};
    prods.set(name,p);
   }
   const size=g(r,"size").toUpperCase().replace(/\s+/g,"");
   if(!size)return errors.push(ln+"المقاس فاضي");
   const color=g(r,"color")||"لون واحد";
   let v=p.variants.get(color);if(!v){v={color,img:"",img2:"",img3:"",sizes:{}};p.variants.set(color,v)}
   const img=g(r,"img");if(img&&/^https?:\/\//i.test(img)&&!v.img)v.img=img;
   const im2=g(r,"img2");if(im2&&/^https?:\/\//i.test(im2)&&!v.img2)v.img2=im2;
   const im3=g(r,"img3");if(im3&&/^https?:\/\//i.test(im3)&&!v.img3)v.img3=im3;
   const qty=g(r,"qty")?toNum(g(r,"qty")):0;
   v.sizes[size]=(v.sizes[size]||0)+(qty>0?qty:0);
  });
  return {errors,prods:[...prods.values()]};
 }
 async function doImport(file){
  const st=$("#importStatus");
  if(!sb||!isAdmin)return toast("سجّلي دخول الإدارة أولاً");
  st.textContent="جاري قراءة الملف....season-home-title{text-align:center;margin:10px auto 24px}.season-home-title h2{font-size:30px;color:var(--ink);margin:0 0 8px}.season-home-title p,.season-intro{color:var(--muted);margin:0 0 18px}.season-main-card{display:flex;align-items:center;gap:18px;padding:26px 22px;margin:16px 0;border-radius:24px;text-decoration:none;color:var(--ink);border:1px solid #eadfd5;min-height:150px;box-shadow:0 8px 24px #182c1810}.season-main-card.summer{background:linear-gradient(110deg,#fff7ef,#f8e7d8)}.season-main-card.winter{background:linear-gradient(110deg,#f0f6fd,#dfeaf7);border-color:#dce6f3}.season-main-icon{font-size:54px}.season-main-copy{display:flex;flex-direction:column;gap:9px}.season-main-copy strong{font-size:28px}.season-main-copy small{font-size:15px;color:var(--muted)}.season-main-copy b,.season-stages .category-tile b{font-size:14px;color:#26743e}.season-back{display:inline-block;text-decoration:none;color:var(--ink);font-weight:bold;margin-bottom:18px}.season-intro{margin-top:-8px}.season-stages .category-tile{position:relative}.season-stages .category-tile b{margin-top:8px}@media(max-width:600px){.season-main-card{min-height:125px;padding:20px}.season-main-copy strong{font-size:24px}.season-main-icon{font-size:44px}}";
  let res;
  try{res=build(await readRows(file))}catch(e){st.textContent="";return toast(e.message||"تعذر قراءة الملف")}
  if(res.errors.length){st.textContent="";return alert("في مشاكل في الملف:\n"+res.errors.slice(0,8).join("\n")+(res.errors.length>8?"\n...و "+(res.errors.length-8)+" مشكلة تانية":""))}
  const have=new Set(products.map(p=>p.name.trim().toLowerCase()));
  const skipped=[],list=res.prods.filter(p=>have.has(p.name.toLowerCase())?(skipped.push(p.name),false):true);
  if(!list.length){st.textContent="";return alert("كل المنتجات اللي في الملف موجودة بالفعل.")}
  const nv=list.reduce((a,p)=>a+p.variants.size,0);
  if(!confirm("هيتم إضافة "+list.length+" منتج ("+nv+" لون)."+(skipped.length?"\nهيتم تخطي الموجود بالفعل: "+skipped.join("، "):"")+"\nمتابعة؟")){st.textContent="";return}
  const prows=[],vrows=[],srows=[];
  list.forEach(p=>{const id=uuid();let n=0,first="";
   p.variants.forEach(v=>{const vid=uuid();if(!first)first=v.img;vrows.push({id:vid,product_id:id,color_name:v.color,image_url:v.img||null,image_url2:v.img2||null,image_url3:v.img3||null,sort_order:n++});Object.entries(v.sizes).forEach(([z,q])=>srows.push({product_id:id,variant_id:vid,size_label:z,stock:q}))});
   prows.push({id,name:p.name,description:p.desc,category:p.cat,gender:p.gen,season:"winter",retail_price:p.price,wholesale_price:p.wprice,wholesale_min:p.wmin,image_url:first||null,featured:p.feat,is_active:true,updated_at:new Date().toISOString()});});
  const ids=prows.map(p=>p.id);
  try{
   st.textContent="جاري الحفظ...";
   let r=await sb.from("products").insert(prows);if(r.error)throw r.error;
   r=await sb.from("product_variants").insert(vrows);if(r.error)throw r.error;
   r=await sb.from("product_sizes").insert(srows);if(r.error)throw r.error;
   await loadData();renderAdmin();st.textContent="";
   toast("تم استيراد "+list.length+" منتج. ضيفي الصور من زر تعديل.");
  }catch(err){
   try{await sb.from("product_sizes").delete().in("product_id",ids);await sb.from("product_variants").delete().in("product_id",ids);await sb.from("products").delete().in("id",ids)}catch(e){}
   st.textContent="";toast("تعذر الاستيراد: "+(err.message||err));
  }
 }
 async function downloadTemplate(){
  const H=["اسم المنتج","سعر القطاعي","سعر الجملة","أقل كمية جملة","القسم","النوع","اللون","المقاس","الكمية","رابط الصورة","وصف","الأكثر مبيعاً","رابط الصورة 2","رابط الصورة 3"];
  const R=[["طقم صيفي بناتي",420,330,6,"أطفال","بناتي","وردي","4Y",5,"","طقم مريح","نعم"],["طقم صيفي بناتي",420,330,6,"أطفال","بناتي","وردي","6Y",3,"","",""],["طقم صيفي بناتي",420,330,6,"أطفال","بناتي","أبيض","4Y",4,"","",""],["سالوبت بيبي",310,245,6,"بيبي","مشترك","أزرق","6M",4,"","ناعم ومناسب للبشرة الحساسة",""]];
  try{await loadXlsx();const ws=XLSX.utils.aoa_to_sheet([H,...R]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"المنتجات");XLSX.writeFile(wb,"FamilyStore-products-template.xlsx")}
  catch(e){const csv="\uFEFF"+[H,...R].map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="FamilyStore-products-template.csv";a.click()}
 }
 const box=document.createElement("div");box.className="admin-list";box.style.cssText="display:block;margin:12px 0";
 box.innerHTML='<b>استيراد منتجات من Excel / CSV</b><p class="muted">كل سطر = مقاس واحد للون واحد من المنتج. المنتج الموجود بنفس الاسم بيتم تخطيه. الصور بتضيفيها بعد الاستيراد من زر "تعديل".</p><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="upload-btn">📥 رفع ملف Excel / CSV<input id="importFile" type="file" accept=".xlsx,.xls,.csv"></label><button type="button" class="secondary-btn" id="importTpl">تحميل نموذج</button><span class="vstatus" id="importStatus"></span></div>';
 $("#productsTab").insertBefore(box,$("#productForm"));
 $("#importFile").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await doImport(f)};
 $("#importTpl").onclick=downloadTemplate;
})();
/* ============ تصدير بيانات المبيعات Excel ============ */
(function(){
 const XLSX_URL="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
 let xp=null;
 const loadXlsx=()=>window.XLSX?Promise.resolve():(xp=xp||new Promise((res,rej)=>{const s=document.createElement("script");s.src=XLSX_URL;s.onload=res;s.onerror=()=>{xp=null;rej(new Error("تعذر تحميل مكتبة Excel"))};document.head.appendChild(s)}));
 const toNum=v=>Number(String(v??"").replace(/ج\.م/g,"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^\d.]/g,""))||0;
 const LINE=/^-\s*(.+?)\s*\|\s*(?:اللون:\s*)?(.*?)\s*\|\s*(?:المقاس:\s*)?(.+?)\s*×\s*(\d+)\s*\((جملة|قطاعي)\)\s*=\s*(.+)$/;
 const p2=n=>String(n).padStart(2,"0");
 const fmt=d=>{const x=new Date(d);return isNaN(x)?"":x.getFullYear()+"-"+p2(x.getMonth()+1)+"-"+p2(x.getDate())+" "+p2(x.getHours())+":"+p2(x.getMinutes())};
 async function fetchOrders(from,to){
  let q=sb.from("orders").select("*").order("created_at",{ascending:false}).limit(5000);
  if(from)q=q.gte("created_at",new Date(from+"T00:00:00").toISOString());
  if(to)q=q.lte("created_at",new Date(to+"T23:59:59").toISOString());
  const r=await q;if(r.error)throw r.error;return r.data||[];
 }
 function sheetFrom(rows,widths){const ws=XLSX.utils.aoa_to_sheet(rows);ws["!cols"]=widths.map(w=>({wch:w}));return ws}
 function buildBook(orders){
  const st=o=>STATUS_AR[o.status]||o.status||"";
  const live=orders.filter(o=>o.status!=="cancelled");
  const head=["رقم الطلب","التاريخ","العميل","الموبايل","المحافظة","المنطقة","العنوان","نوع البيع","قيمة المنتجات","الشحن","الإجمالي","الحالة","ملاحظات العميل"];
  const A=[head],B=[["رقم الطلب","التاريخ","الحالة","المنتج","اللون","المقاس","الكمية","نوع السعر","المبلغ"]];
  const byProd={},byStatus={},byGov={};
  orders.forEach(o=>{
   const lines=String(o.notes||"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   const own=lines.filter(l=>!l.startsWith("- ")).join(" ");
   A.push([o.order_number,fmt(o.created_at),o.customer_name,o.phone,o.governorate,o.area,o.address,o.sales_type==="wholesale"?"جملة":"قطاعي",Number(o.subtotal)||0,Number(o.shipping_cost)||0,Number(o.total)||0,st(o),own]);
   lines.filter(l=>l.startsWith("- ")).forEach(l=>{
    const m=LINE.exec(l);if(!m)return;
    const [,name,color,size,qty,mode,amt]=m,a=toNum(amt);
    B.push([o.order_number,fmt(o.created_at),st(o),name,color,size,Number(qty),mode,a]);
    if(o.status!=="cancelled"){const p=byProd[name]||(byProd[name]={q:0,a:0});p.q+=Number(qty);p.a+=a}
   });
   const s=byStatus[st(o)]||(byStatus[st(o)]={n:0,t:0});s.n++;s.t+=Number(o.total)||0;
   if(o.status!=="cancelled"){const g=byGov[o.governorate||"-"]||(byGov[o.governorate||"-"]={n:0,t:0});g.n++;g.t+=Number(o.total)||0}
  });
  const sum=k=>live.reduce((a,o)=>a+(Number(o[k])||0),0);
  const S=[["ملخص المبيعات (من غير الطلبات الملغية)",""],["عدد الطلبات",live.length],["قيمة المنتجات",sum("subtotal")],["الشحن",sum("shipping_cost")],["إجمالي المبيعات",sum("total")],["متوسط قيمة الطلب",live.length?Math.round(sum("total")/live.length):0],[""],["حسب المنتج","الكمية","المبيعات"]];
  Object.entries(byProd).sort((x,y)=>y[1].a-x[1].a).forEach(([k,v])=>S.push([k,v.q,v.a]));
  S.push([""],["حسب الحالة","عدد الطلبات","الإجمالي"]);
  Object.entries(byStatus).forEach(([k,v])=>S.push([k,v.n,v.t]));
  S.push([""],["حسب المحافظة","عدد الطلبات","الإجمالي"]);
  Object.entries(byGov).sort((x,y)=>y[1].t-x[1].t).forEach(([k,v])=>S.push([k,v.n,v.t]));
  const wb=XLSX.utils.book_new();wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,sheetFrom(S,[34,16,16]),"ملخص");
  XLSX.utils.book_append_sheet(wb,sheetFrom(A,[14,17,20,15,14,16,34,10,13,9,11,13,28]),"الطلبات");
  XLSX.utils.book_append_sheet(wb,sheetFrom(B,[14,17,12,26,12,9,8,10,11]),"تفاصيل المنتجات");
  return {wb,A};
 }
 const box=document.createElement("div");box.className="admin-list";box.style.cssText="display:block;margin:12px 0";
 box.innerHTML='<b>تصدير بيانات المبيعات (Excel)</b><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><label>من تاريخ<input type="date" id="salesFrom"></label><label>إلى تاريخ<input type="date" id="salesTo"></label></div><button type="button" class="primary-btn" id="salesExport">📊 تحميل ملف المبيعات Excel</button><p class="muted">من غير تواريخ هيتصدر كل الطلبات. الملف فيه 3 صفحات: ملخص، الطلبات، تفاصيل المنتجات. الطلبات الملغية مش بتتحسب في الإجماليات.</p>';
 const tab=$("#ordersTab");tab.insertBefore(box,tab.children[1]||null);
 $("#salesExport").onclick=async e=>{
  if(!sb||!isAdmin)return toast("سجّلي دخول الإدارة أولاً");
  const btn=e.currentTarget;btn.disabled=true;
  try{
   const orders=await fetchOrders($("#salesFrom").value,$("#salesTo").value);
   if(!orders.length){toast("مفيش طلبات في الفترة دي");return}
   const day=new Date(),name="FamilyStore-sales-"+day.getFullYear()+"-"+p2(day.getMonth()+1)+"-"+p2(day.getDate());
   try{await loadXlsx();const {wb}=buildBook(orders);XLSX.writeFile(wb,name+".xlsx");toast("تم تحميل ملف المبيعات")}
   catch(err){
    const csv="\uFEFF"+orders.map(o=>[o.order_number,fmt(o.created_at),o.customer_name,o.phone,o.governorate,o.total,STATUS_AR[o.status]||o.status].map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download=name+".csv";a.click();toast("اتحمل CSV لأن مكتبة Excel ما اشتغلتش");
   }
  }catch(err){toast("تعذر تصدير المبيعات: "+(err.message||err))}
  btn.disabled=false;
 };
})();
/* ===== addon3: السعر قبل/بعد الخصم + شارة نسبة الخصم ===== */
(function(){
  const st=document.createElement("style");
  st.textContent=".product-image{position:relative}.disc-badge{position:absolute;top:10px;right:10px;background:#d6455d;color:#fff;font-weight:900;font-size:13px;padding:5px 11px;border-radius:20px;z-index:2;box-shadow:0 2px 6px rgba(0,0,0,.2)}.price-pair b.was{color:var(--muted);text-decoration:line-through;font-weight:600}";
  document.head.appendChild(st);
  function decorate(){
    document.querySelectorAll("#productGrid .product-card").forEach(card=>{
      if(card.dataset.disc)return;
      const ph=card.querySelector(".product-image");if(!ph)return;
      const p=products.find(x=>"photo-"+x.id===ph.id);if(!p)return;
      card.dataset.disc="1";
      const w=Number(p.wholesalePrice),r=Number(p.price);
      if(!(w>0&&r>0&&w<r))return;
      const pct=Math.round((1-w/r)*100);
      const pair=card.querySelector(".price-pair");
      if(pair)pair.innerHTML='<span>السعر قبل الخصم <b class="was">'+money(r)+'</b></span><span>السعر بعد الخصم <b>'+money(w)+'</b></span>';
      const b=document.createElement("div");b.className="disc-badge";b.textContent="خصم "+pct+"%";ph.appendChild(b);
    });
  }
  const grid=document.getElementById("productGrid");
  if(grid)new MutationObserver(decorate).observe(grid,{childList:true});
  decorate();
  document.querySelectorAll("#productForm label").forEach(l=>{
    const t=l.firstChild;if(!t||t.nodeType!==3)return;
    if(t.textContent.includes("سعر القطاعي"))t.textContent="السعر قبل الخصم – قطاعي (ج.م)";
    else if(t.textContent.includes("سعر الجملة"))t.textContent="السعر بعد الخصم – جملة (ج.م)";
  });
})();
/* ===== addon4: حذف مضمون + أسعار الشحن + متابعة الطلبات ===== */
(function(){
  const ST={new:"جديد",confirmed:"تم تأكيد الطلب",shipped:"الطلب اتشحن",delivered:"الطلب وصل",paid:"تم تحصيل المقابل",cancelled:"ملغي"};
  const COL={new:"#8a6d1d",confirmed:"#1f5f8b",shipped:"#6b3fa0",delivered:"#2b7a4b",paid:"#0d5c2e",cancelled:"#b3261e"};
  Object.keys(STATUS_AR).forEach(k=>delete STATUS_AR[k]);Object.assign(STATUS_AR,ST);

  deleteProduct=async function(id){
    if(!confirm("حذف المنتج نهائياً؟"))return;
    try{
      let r=await sb.from("product_sizes").delete().eq("product_id",id).select();if(r.error)throw r.error;
      r=await sb.from("product_variants").delete().eq("product_id",id).select();if(r.error)throw r.error;
      r=await sb.from("products").delete().eq("id",id).select();if(r.error)throw r.error;
      if(!r.data||!r.data.length)throw new Error("الصلاحيات تمنع الحذف (شغّلي ملف SQL)");
      await loadData();renderAdmin();toast("تم الحذف");
    }catch(err){toast("تعذر الحذف: "+(err.message||err))}
  };

  setOrderStatus=async function(id,status){
    const r=await sb.from("orders").update({status}).eq("id",id).select();
    if(r.error||!r.data||!r.data.length)return toast("تعذر تحديث الحالة (شغّلي ملف SQL)");
    const o=adminOrders.find(x=>x.id===id);if(o)o.status=status;
    toast("تم تحديث الحالة");renderAdmin();
  };

  let flt="all";
  const css=document.createElement("style");
  css.textContent=".ofl{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}.ofl button{border:1px solid var(--line);background:#fff;border-radius:20px;padding:5px 11px;font-size:12px}.ofl button.on{background:var(--green);color:#fff}.ocard{border:1px solid var(--line);border-radius:10px;padding:11px;margin:9px 0;font-size:12px;line-height:1.8}.ocard .top{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.ochip{color:#fff;border-radius:20px;padding:2px 10px;font-size:11px;font-weight:700}.ocard select{border:1px solid var(--line);border-radius:6px;padding:5px}.ocard details pre{white-space:pre-wrap;font-family:inherit;margin:4px 0;background:#faf8f3;padding:8px;border-radius:6px}.ocard button,.ocard a.b{border:0;background:#eee;padding:5px 10px;border-radius:6px;font-size:12px;color:var(--ink)}.shipgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.shipgrid label{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;border:1px solid var(--line);border-radius:8px;padding:6px 9px}.shipgrid input{width:70px;border:1px solid var(--line);border-radius:6px;padding:4px}";
  document.head.appendChild(css);
  function ordersHTML(){
    const cnt={all:adminOrders.length};Object.keys(ST).forEach(k=>cnt[k]=adminOrders.filter(o=>(o.status||"new")===k).length);
    const bar='<div class="ofl">'+[["all","الكل"],...Object.entries(ST)].map(([k,l])=>`<button type="button" class="${flt===k?"on":""}" data-f="${k}">${l} (${cnt[k]})</button>`).join("")+"</div>";
    const list=adminOrders.filter(o=>flt==="all"||(o.status||"new")===flt);
    const cards=list.map(o=>{
      const s=o.status||"new",ph=String(o.phone||"").replace(/\D/g,""),wa=ph.startsWith("0")?"2"+ph:ph;
      return `<div class="ocard"><div class="top"><span><b>${esc(o.order_number)}</b> <span class="ochip" style="background:${COL[s]||"#666"}">${esc(ST[s]||s)}</span></span><span>${new Date(o.created_at).toLocaleString("ar-EG")}</span></div>
<div>${esc(o.customer_name)} · <a href="tel:${esc(ph)}">${esc(o.phone)}</a> · ${esc(o.governorate)} – ${esc(o.area)}</div>
<div>${esc(o.address)}</div>
<div>المنتجات ${money(o.subtotal)} + شحن ${money(o.shipping_cost)} = <b>${money(o.total)}</b></div>
<details><summary>تفاصيل المنتجات</summary><pre>${esc(o.notes)}</pre></details>
<div class="top"><select onchange="setOrderStatus('${o.id}',this.value)">${Object.entries(ST).map(([k,l])=>`<option value="${k}" ${s===k?"selected":""}>${l}</option>`).join("")}</select><span><a class="b" href="https://wa.me/${esc(wa)}" target="_blank">واتساب</a> <button type="button" onclick="printOrder('${o.id}')">طباعة</button></span></div></div>`}).join("");
    return bar+(cards||'<p class="muted">لا توجد طلبات في هذا التصنيف.</p>');
  }
  const baseRender=renderAdmin;
  renderAdmin=function(){
    baseRender();
    const box=document.getElementById("adminOrders");
    if(box){box.innerHTML=ordersHTML();box.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{flt=b.dataset.f;renderAdmin()})}
    renderShipGrid();
  };

  const DEFAULT_SHIP=Object.assign({},SHIPPING);
  function applyShip(v){
    if(!v||typeof v!=="object")return;
    Object.keys(v).forEach(k=>{const n=Number(v[k]);if(n>0&&(k in DEFAULT_SHIP))SHIPPING[k]=n});
    try{renderGovernorates();updateCheckout()}catch(e){}
  }
  async function fetchShip(){
    if(!sb)return;
    const {data}=await sb.from("store_settings").select("value").eq("key","shipping").maybeSingle();
    applyShip(data&&data.value);
  }
  const tabs=document.querySelector(".admin-tabs"),content=document.getElementById("adminContent");
  const logoutBtn=document.getElementById("adminLogout");
  const tb=document.createElement("button");tb.type="button";tb.dataset.tab="shippingTab";tb.textContent="الشحن";
  tabs.insertBefore(tb,logoutBtn);
  const sec=document.createElement("section");sec.id="shippingTab";sec.hidden=true;
  sec.innerHTML='<h3>أسعار الشحن للمحافظات</h3><p class="muted">عدّلي السعر واضغطي حفظ، والتغيير بيظهر للعملاء فوراً.</p><div id="shipGrid" class="shipgrid"></div><button class="primary-btn" id="saveShip" type="button" style="margin-top:14px">حفظ أسعار الشحن</button>';
  content.appendChild(sec);
  function renderShipGrid(){
    const g=document.getElementById("shipGrid");if(!g||g.dataset.done&&document.activeElement&&g.contains(document.activeElement))return;
    g.innerHTML=Object.keys(DEFAULT_SHIP).map(k=>`<label>${esc(k)}<input type="number" min="1" data-g="${esc(k)}" value="${SHIPPING[k]}"></label>`).join("");g.dataset.done="1";
  }
  const all=["productsTab","ordersTab","settingsTab","shippingTab","shareTab"];
  document.querySelectorAll(".admin-tabs button[data-tab]").forEach(b=>b.addEventListener("click",()=>{
    all.forEach(id=>{const e=document.getElementById(id);if(e)e.hidden=id!==b.dataset.tab});
    document.querySelectorAll(".admin-tabs button[data-tab]").forEach(x=>x.classList.toggle("active",x===b));
  }));
  document.getElementById("saveShip").onclick=async()=>{
    const v={};let bad=false;
    document.querySelectorAll("#shipGrid input").forEach(i=>{const n=Number(i.value);if(!(n>0))bad=true;v[i.dataset.g]=n});
    if(bad)return toast("كل الأسعار لازم تكون أكبر من صفر");
    const r=await sb.from("store_settings").upsert({key:"shipping",value:v,updated_at:new Date().toISOString()}).select();
    if(r.error||!r.data||!r.data.length)return toast("تعذر الحفظ (شغّلي ملف SQL)");
    applyShip(v);toast("تم حفظ أسعار الشحن");
  };
  fetchShip();
})();
/* ===== addon5: كل لون يظهر لوحده في الصفحة الرئيسية ===== */
(function(){
  const st=document.createElement("style");
  st.textContent=".color-tag{display:inline-block;background:#f4efe6;color:var(--green);font-size:12px;font-weight:800;padding:3px 11px;border-radius:20px;margin:2px 0 4px}";
  document.head.appendChild(st);
  renderProducts=function(){
    const list=visibleProducts().filter(p=>(!activeCategory||p.category===activeCategory)&&(activeFilter==="الكل"||(activeFilter==="الأكثر مبيعاً"?p.featured:p.gender===activeFilter)));
    const cards=[];
    list.forEach(p=>p.variants.forEach((v,i)=>{
      const k=p.id+"-"+i,img=v.image||p.image,w=Number(p.wholesalePrice),r=Number(p.price);
      const disc=w>0&&r>0&&w<r;
      const price=disc
        ?'<span>السعر قبل الخصم <b style="color:var(--muted);text-decoration:line-through;font-weight:600">'+money(r)+'</b></span><span>السعر بعد الخصم <b>'+money(w)+'</b></span>'
        :'<span>قطاعي <b>'+money(r)+'</b></span><span>جملة <b>'+money(w||r)+'</b></span>';
      const badge=disc?'<div class="disc-badge">خصم '+Math.round((1-w/r)*100)+'%</div>':"";
      const col=v.color&&v.color!=="متاح"?'<div class="color-tag">اللون: '+esc(v.color)+'</div>':"";
      cards.push('<article class="product-card"><div class="product-image" id="photo-'+k+'">'+(img?'<img src="'+esc(img)+'" alt="'+esc(p.name+" "+(v.color||""))+'" onerror="this.remove()">':'<span class="placeholder">✿</span>')+badge+'</div><div class="product-info"><small>'+esc(p.category)+' · '+esc(p.gender)+'</small><h3>'+esc(p.name)+'</h3>'+col+'<div class="price-pair">'+price+'</div><label>المقاس<select id="size-'+k+'">'+sizeOptions(v)+'</select></label><button class="add-btn" onclick="addToCart(\''+p.id+'\','+i+')">أضيفي للسلة</button></div></article>');
    }));
    $("#productGrid").innerHTML=cards.length?cards.join(""):'<div class="empty">لا توجد منتجات في هذا القسم حالياً.</div>';
  };
  addToCart=function(id,vi){
    vi=Number(vi||0);
    const p=products.find(x=>x.id===id),v=p.variants[vi],size=$("#size-"+id+"-"+vi).value;
    if(!size||!(v.sizes[size]>0))return toast("المقاس غير متاح");
    let item=cart.find(x=>x.id===id&&x.size===size&&x.colorIndex===vi&&x.mode===priceMode);
    if(item){if(item.qty>=v.sizes[size])return toast("الكمية المطلوبة غير متاحة");item.qty++}
    else cart.push({id,size,colorIndex:vi,color:v.color,qty:1,mode:priceMode});
    saveCart();renderCart();toast("تمت الإضافة للسلة");
  };
  if(products.length)renderProducts();
})();
/* ===== addon6: ربط حالة الطلب بالمخزون ===== */
(function(){
  const HOLD=["confirmed","shipped","delivered","paid"];
  function parseItems(notes){
    const out=[];
    String(notes||"").split("\n").forEach(l=>{
      const m=l.match(/^-\s*(.+?) \| (?:اللون: )?(.*?) \| (?:المقاس: )?(.+?) × (\d+) \(/);
      if(m)out.push({name:m[1].trim(),color:m[2].trim(),size:m[3].trim(),qty:Number(m[4])});
    });
    return out;
  }
  async function adjust(o,sign){
    let miss=0;
    for(const it of parseItems(o.notes)){
      const p=products.find(x=>x.name.trim()===it.name);
      const v=p&&(p.variants.find(x=>(x.color||"")===it.color)||(p.variants.length===1?p.variants[0]:null));
      if(!v||!v.id){miss++;continue}
      const g=await sb.from("product_sizes").select("stock").eq("variant_id",v.id).eq("size_label",it.size).maybeSingle();
      if(g.error||!g.data){miss++;continue}
      const ns=Math.max(0,Number(g.data.stock||0)+sign*it.qty);
      const u=await sb.from("product_sizes").update({stock:ns}).eq("variant_id",v.id).eq("size_label",it.size).select();
      if(u.error||!u.data||!u.data.length)miss++;
    }
    return miss;
  }
  setOrderStatus=async function(id,status){
    const o=adminOrders.find(x=>x.id===id);if(!o)return;
    const was=!!o.stock_deducted,want=HOLD.includes(status);
    let miss=0,flag=was;
    if(want&&!was){miss=await adjust(o,-1);flag=true}
    else if(!want&&was){miss=await adjust(o,+1);flag=false}
    const r=await sb.from("orders").update({status,stock_deducted:flag}).eq("id",id).select();
    if(r.error||!r.data||!r.data.length)return toast("تعذر تحديث الحالة (شغّلي ملف SQL)");
    o.status=status;o.stock_deducted=flag;
    await loadData();renderAdmin();
    toast(miss?"تم تحديث الحالة، لكن "+miss+" منتج لم يُطابق المخزون":(want&&!was?"تم تأكيد الطلب وخصم المخزون":(!want&&was?"تم إرجاع الكمية للمخزون":"تم تحديث الحالة")));
  };
})();
/* ===== addon7: صفحة المنتج (اختيار اللون والمقاس ثم السلة) ===== */
(function(){
  const st=document.createElement("style");
  st.textContent=`
.product-card{cursor:pointer}.product-card .product-info>label{display:none}
.pd{position:fixed;inset:0;background:#fff;z-index:9;overflow:auto;-webkit-overflow-scrolling:touch}.pd[hidden]{display:none}
.pd-bar{position:sticky;top:0;background:#fff;border-bottom:1px solid var(--line);padding:12px 5vw;display:flex;justify-content:space-between;align-items:center;z-index:2}
.pd-bar button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:8px 14px;font-weight:700;color:var(--ink)}
.pd-body{max-width:980px;margin:0 auto;padding:20px 5vw 40px;display:grid;grid-template-columns:1fr 1fr;gap:34px}
.pd-img{background:#f2eee8;border-radius:14px;overflow:hidden;aspect-ratio:1/1;display:grid;place-items:center;position:relative;color:#9b9b91;font-size:40px}.pd-img img{width:100%;height:100%;object-fit:cover}
.pd-info h2{margin:4px 0 6px;font-size:24px}.pd-info small{color:var(--muted)}
.pd-sec{margin:18px 0 6px;font-weight:800;font-size:14px}
.pd-sw,.pd-sz{display:flex;flex-wrap:wrap;gap:8px}
.pd-sw button{border:2px solid var(--line);background:#fff;border-radius:10px;padding:4px 10px 4px 4px;display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;color:var(--ink)}.pd-sw button.on{border-color:var(--green);background:#f1f6f3}
.pd-sw img{width:38px;height:38px;border-radius:7px;object-fit:cover;background:#eee}.pd-sw .nosw{width:38px;height:38px;border-radius:7px;background:#eee}
.pd-sz button{min-width:58px;border:2px solid var(--line);background:#fff;border-radius:10px;padding:9px 12px;font-weight:800;color:var(--ink)}.pd-sz button.on{border-color:var(--green);background:var(--green);color:#fff}.pd-sz button:disabled{opacity:.4;text-decoration:line-through;cursor:not-allowed}
.pd-qty{display:flex;align-items:center;gap:12px}.pd-qty button{width:38px;height:38px;border:1px solid var(--line);background:#fff;border-radius:8px;font-size:20px;font-weight:800}.pd-qty b{min-width:28px;text-align:center;font-size:17px}
.pd-price{display:flex;gap:18px;flex-wrap:wrap;margin:8px 0}.pd-price span{font-size:12px;color:var(--muted)}.pd-price b{display:block;font-size:20px;color:var(--green)}.pd-price b.was{font-size:15px;color:var(--muted);text-decoration:line-through;font-weight:600}
.pd-mode{display:flex;gap:8px}.pd-mode button{flex:1;border:2px solid var(--line);background:#fff;border-radius:10px;padding:9px;font-weight:700;color:var(--ink)}.pd-mode button.on{border-color:var(--green);background:#f1f6f3}
.pd-add{width:100%;margin-top:22px}.pd-note{font-size:12px;color:var(--muted);margin-top:8px}
@media(max-width:760px){.pd-body{grid-template-columns:1fr;gap:16px}}`;
  document.head.appendChild(st);

  const page=document.createElement("div");page.className="pd";page.hidden=true;page.id="pdPage";
  document.body.appendChild(page);
  let cur=null;

  function hide(){page.hidden=true;document.body.style.overflow="";cur=null}
  function close(){hide();if(/^#p=/.test(location.hash))history.replaceState(null,"",location.pathname+location.search)}
  function priceHTML(p){
    const w=Number(p.wholesalePrice),r=Number(p.price);
    return (w>0&&r>0&&w<r)
      ?'<span>السعر قبل الخصم<b class="was">'+money(r)+'</b></span><span>السعر بعد الخصم<b>'+money(w)+'</b></span><span style="align-self:end"><b style="font-size:14px;color:#d6455d">خصم '+Math.round((1-w/r)*100)+'%</b></span>'
      :'<span>قطاعي<b>'+money(r)+'</b></span><span>جملة<b>'+money(w||r)+'</b></span>';
  }
  function draw(){
    const c=cur,p=c.p,v=p.variants[c.vi],gal=[v.image||p.image,v.image2,v.image3].filter(Boolean),img=gal[Math.min(c.ii||0,Math.max(gal.length-1,0))]||"";
    const sizes=Object.entries(v.sizes||{});
    const max=c.size?Number(v.sizes[c.size]||0):0;
    page.innerHTML=
`<div class="pd-bar"><button type="button" id="pdBack">→ رجوع للمتجر</button><button type="button" id="pdCart">السلة ${cart.reduce((a,i)=>a+i.qty,0)}</button></div>
<div class="pd-body"><div><div class="pd-img">${img?`<img src="${esc(img)}" alt="${esc(p.name)}">`:"✿"}</div>${gal.length>1?`<div class="pd-sw" style="margin-top:10px">${gal.map((g,n)=>`<button type="button" data-ii="${n}" class="${n===(c.ii||0)?"on":""}" style="padding:3px"><img src="${esc(g)}" alt="" style="width:54px;height:54px"></button>`).join("")}</div>`:""}</div>
<div class="pd-info"><small>${esc(p.category)} · ${esc(p.gender)}</small><h2>${esc(p.name)}</h2>
<div class="pd-price">${priceHTML(p)}</div>
${p.description?`<p style="font-size:13px;color:var(--muted);margin:6px 0">${esc(p.description)}</p>`:""}
<div class="pd-sec">اللون: ${esc(v.color||"")}</div>
<div class="pd-sw">${p.variants.map((x,i)=>`<button type="button" data-vi="${i}" class="${i===c.vi?"on":""}">${(x.image||p.image)?`<img src="${esc(x.image||p.image)}" alt="">`:'<span class="nosw"></span>'}${esc(x.color||"-")}</button>`).join("")}</div>
<div class="pd-sec">المقاس</div>
<div class="pd-sz">${sizes.length?sizes.map(([z,q])=>`<button type="button" data-sz="${esc(z)}" class="${c.size===z?"on":""}" ${q<=0?"disabled":""}>${esc(z)}</button>`).join(""):'<span class="pd-note">غير متاح حالياً</span>'}</div>
<div class="pd-note">${c.size?"المتاح من هذا المقاس: "+max+" قطعة":"اختاري المقاس"}</div>
<div class="pd-sec">نوع السعر</div>
<div class="pd-mode"><button type="button" data-m="retail" class="${priceMode==="retail"?"on":""}">قطاعي</button><button type="button" data-m="wholesale" class="${priceMode==="wholesale"?"on":""}">جملة${p.wholesaleMin>1?" (من "+p.wholesaleMin+" قطع)":""}</button></div>
<div class="pd-sec">الكمية</div>
<div class="pd-qty"><button type="button" id="pdMinus">−</button><b>${c.qty}</b><button type="button" id="pdPlus">+</button></div>
<button class="primary-btn pd-add" type="button" id="pdAdd">أضيفي للسلة والانتقال للسلة</button></div></div>`;
    page.querySelector("#pdBack").onclick=close;
    page.querySelector("#pdCart").onclick=()=>{close();renderCart();showPanel("#cartPanel")};
    page.querySelectorAll("[data-ii]").forEach(b=>b.onclick=()=>{c.ii=Number(b.dataset.ii);draw()});
    page.querySelectorAll("[data-vi]").forEach(b=>b.onclick=()=>{c.vi=Number(b.dataset.vi);c.ii=0;c.size="";c.qty=1;history.replaceState(null,"","#p="+p.id+"-"+c.vi);draw()});
    page.querySelectorAll("[data-sz]").forEach(b=>b.onclick=()=>{c.size=b.dataset.sz;c.qty=1;draw()});
    page.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{priceMode=b.dataset.m;const g=document.getElementById("globalPriceMode");if(g)g.value=priceMode;draw()});
    page.querySelector("#pdMinus").onclick=()=>{if(c.qty>1){c.qty--;draw()}};
    page.querySelector("#pdPlus").onclick=()=>{if(!c.size)return toast("اختاري المقاس أولاً");if(c.qty<max){c.qty++;draw()}else toast("الكمية المطلوبة غير متاحة")};
    page.querySelector("#pdAdd").onclick=()=>{
      if(!c.size)return toast("اختاري المقاس أولاً");
      const stock=Number(v.sizes[c.size]||0);if(stock<=0)return toast("المقاس غير متاح");
      let item=cart.find(x=>x.id===p.id&&x.size===c.size&&x.colorIndex===c.vi&&x.mode===priceMode);
      if(item){item.qty=Math.min(stock,item.qty+c.qty)}
      else cart.push({id:p.id,size:c.size,colorIndex:c.vi,color:v.color,qty:Math.min(stock,c.qty),mode:priceMode});
      saveCart();renderCart();close();showPanel("#cartPanel");toast("تمت الإضافة للسلة");
    };
  }
  function open(id,vi,push){
    const p=products.find(x=>x.id===id);if(!p||!p.variants[vi])return;
    cur={p,vi,size:"",qty:1};
    if(push)history.pushState(null,"","#p="+id+"-"+vi);
    draw();page.hidden=false;page.scrollTop=0;document.body.style.overflow="hidden";
  }
  function fromHash(){
    const m=location.hash.match(/^#p=(.+)-(\d+)$/);
    if(m){if(!cur||cur.p.id!==m[1])open(m[1],Number(m[2]),false)}else if(cur)hide();
  }
  window.addEventListener("hashchange",fromHash);

  const base=renderProducts;
  renderProducts=function(){
    base();
    document.querySelectorAll("#productGrid .product-card").forEach(card=>{
      const btn=card.querySelector(".add-btn");if(!btn)return;
      const m=(btn.getAttribute("onclick")||"").match(/addToCart\('([^']+)',(\d+)\)/);if(!m)return;
      card.dataset.pid=m[1];card.dataset.vi=m[2];
      btn.textContent="اختاري اللون والمقاس";btn.setAttribute("onclick","");
    });
    if(!cur&&/^#p=/.test(location.hash))fromHash();
  };
  document.getElementById("productGrid").addEventListener("click",e=>{
    const card=e.target.closest(".product-card");if(!card||!card.dataset.pid)return;
    open(card.dataset.pid,Number(card.dataset.vi),true);
  });
  if(products.length)renderProducts();
})();
/* ===== addon8: إخفاء "جملة" — سعر واحد (بعد الخصم) لكل العملاء ===== */
(function(){
  const st=document.createElement("style");
  st.textContent=".mode-label{display:none!important}";
  document.head.appendChild(st);
  priceMode="retail";
  itemPrice=function(item){
    const p=products.find(x=>x.id===item.id);if(!p)return 0;
    const w=Number(p.wholesalePrice),r=Number(p.price);
    return w>0&&w<r?w:r;
  };
  cart.forEach(i=>i.mode="retail");saveCart();
  function clean(root){
    root.querySelectorAll(".price-pair,.pd-price").forEach(box=>{
      box.querySelectorAll(":scope>span").forEach(s=>{
        const t=s.firstChild&&s.firstChild.textContent?s.firstChild.textContent.trim():"";
        if(t==="جملة")s.remove();else if(t==="قطاعي")s.firstChild.textContent="السعر";
      });
    });
    root.querySelectorAll(".pd-mode").forEach(m=>{const t=m.previousElementSibling;if(t&&t.classList.contains("pd-sec"))t.remove();m.remove()});
  }
  const base=renderProducts;
  renderProducts=function(){base();clean(document.getElementById("productGrid"))};
  const pd=document.getElementById("pdPage");
  if(pd)new MutationObserver(()=>clean(pd)).observe(pd,{childList:true});
  if(products.length)renderProducts();
})();
/* ===== addon9: خصومات على منتجات محددة فقط ===== */
(function(){
  const tabs=document.querySelector(".admin-tabs"),admin=document.getElementById("adminContent"),logout=document.getElementById("adminLogout");
  if(!tabs||!admin)return;
  const tb=document.createElement("button");tb.type="button";tb.dataset.tab="discountTab";tb.textContent="الخصومات";tabs.insertBefore(tb,logout);
  const sec=document.createElement("section");sec.id="discountTab";sec.hidden=true;
  sec.innerHTML=`<h3>إدارة الخصومات</h3>
<p class="muted">لا يتم تطبيق أي خصم إلا على المنتجات التي تحددينها بعلامة الصح. اختاري الموسم أولاً.</p>
<div class="form-grid">
<label>الموسم المستهدف *<select id="dcSea"><option value="">اختاري الموسم</option><option value="summer">الصيفي فقط</option><option value="winter">الشتوي فقط</option></select></label>
<label>القسم<select id="dcCat"><option value="">كل الأقسام</option><option value="Baby">بيبي</option><option value="Kids">أطفال</option><option value="Junior">جونيور</option></select></label>
<label>النوع<select id="dcGen"><option value="">الكل</option><option>بناتي</option><option>ولادي</option><option>مشترك</option></select></label>
<label>نسبة الخصم %<input id="dcPct" type="number" min="1" max="90" placeholder="مثال: 20"></label>
</div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="secondary-btn" id="dcSelectAll" type="button">تحديد كل النتائج</button><button class="secondary-btn" id="dcUnselect" type="button">إلغاء التحديد</button></div>
<p class="muted" id="dcInfo">اختاري الموسم لعرض المنتجات.</p><div id="dcList" style="display:grid;gap:8px;max-height:330px;overflow:auto;margin:10px 0"></div>
<button class="primary-btn" id="dcApply" type="button">تطبيق الخصم على المحدد فقط</button>
<button class="secondary-btn" id="dcClear" type="button" style="margin:10px 8px 0 0">إلغاء الخصم عن المحدد فقط</button>`;
  admin.appendChild(sec);
  const el=id=>document.getElementById(id),selected=new Set();
  function candidates(){const season=el("dcSea").value;if(!season)return [];return products.filter(p=>(p.season||"")===season&&(!el("dcCat").value||p.category===el("dcCat").value)&&(!el("dcGen").value||p.gender===el("dcGen").value))}
  function draw(){const list=candidates();for(const id of [...selected])if(!list.some(p=>String(p.id)===id))selected.delete(id);
    el("dcList").innerHTML=list.map(p=>'<label style="display:flex;align-items:center;gap:9px;padding:9px;border:1px solid var(--line);border-radius:9px"><input type="checkbox" data-dcid="'+esc(p.id)+'" '+(selected.has(String(p.id))?"checked":"")+'><span>'+esc(p.name)+' <small style="color:var(--muted)">· '+esc(p.category||"")+' · '+esc(p.gender||"")+' · '+money(p.price)+'</small></span></label>').join("")||'<p class="muted">لا توجد منتجات مطابقة. اختاري الموسم أولاً.</p>';
    el("dcInfo").textContent="الموسم: "+(el("dcSea").value==="summer"?"الصيفي":el("dcSea").value==="winter"?"الشتوي":"غير محدد")+" | النتائج: "+list.length+" | المحدد فعلياً: "+selected.size;
  }
  ["dcSea","dcCat","dcGen"].forEach(id=>el(id).addEventListener("change",()=>{selected.clear();draw()}));
  el("dcList").addEventListener("change",e=>{const x=e.target.closest("input[data-dcid]");if(!x)return;if(x.checked)selected.add(String(x.dataset.dcid));else selected.delete(String(x.dataset.dcid));draw()});
  el("dcSelectAll").onclick=()=>{candidates().forEach(p=>selected.add(String(p.id)));draw()};
  el("dcUnselect").onclick=()=>{selected.clear();draw()};
  async function applyDiscount(pct){
    const season=el("dcSea").value,ids=[...selected];
    if(!season)return toast("اختاري الصيفي أو الشتوي أولاً");
    if(!ids.length)return toast("لم تحددي أي منتج. ضعي علامة صح بجوار المنتج المطلوب.");
    const chosen=products.filter(p=>ids.includes(String(p.id))&&(p.season||"")===season);
    if(chosen.length!==ids.length)return toast("تغيرت قائمة المنتجات؛ حدّثي الاختيارات مرة أخرى");
    if(!confirm((pct?"تطبيق خصم "+pct+"%":"إلغاء الخصم")+" على "+chosen.length+" منتج محدد من "+(season==="summer"?"الصيفي":"الشتوي")+" فقط؟"))return;
    const updates=[];
    for(const p of chosen){const retail=Number(p.price);if(!(retail>0))return toast("يوجد منتج بسعر غير صالح: "+p.name);updates.push({id:p.id,wholesale_price:pct?Math.max(1,Math.round(retail*(1-pct/100))):retail})}
    let ok=0,bad=0;
    for(const item of updates){
      const result=await sb.from("products").update({wholesale_price:item.wholesale_price,updated_at:new Date().toISOString()}).eq("id",item.id).eq("season",season).select("id");
      if(result.error||!result.data||result.data.length!==1)bad++;else ok++;
    }
    await loadData();selected.clear();draw();renderAdmin();
    toast(bad?"تم تحديث "+ok+" منتج وفشل "+bad+"؛ لم يتم تعديل غير المحدد":"تم تطبيق العملية على "+ok+" منتج محدد فقط");
  }
  el("dcApply").onclick=()=>{const n=Number(el("dcPct").value);if(!(n>=1&&n<=90))return toast("اكتبي نسبة بين 1 و90");applyDiscount(n)};
  el("dcClear").onclick=()=>applyDiscount(0);
  // التقاط التبويبات قبل معالجات النسخة القديمة حتى تفتح كل الأقسام الجديدة بشكل صحيح
  tabs.addEventListener("click",e=>{const btn=e.target.closest("button[data-tab]");if(!btn)return;e.preventDefault();e.stopImmediatePropagation();
    const id=btn.dataset.tab;["productsTab","ordersTab","settingsTab","shippingTab","discountTab","moveTab","shareTab"].forEach(k=>{const node=document.getElementById(k);if(node)node.hidden=k!==id});
    tabs.querySelectorAll("button[data-tab]").forEach(x=>x.classList.toggle("active",x===btn));
    if(id==="discountTab")draw();if(id==="moveTab"&&window.drawSeasonMove)window.drawSeasonMove();
  },true);
})();
/* ===== addon10: أقسام صيفي / شتوي ===== */
(function(){
  const CAT={Baby:"بيبي",Kids:"أطفال",Junior:"جونيور"},SEA={summer:"صيفي",winter:"شتوي"};
  let activeSeason="";
  const sOf=p=>p.season||"";
  const label=p=>(CAT[p.category]||p.category)+" "+(SEA[sOf(p)]||"");

  const st=document.createElement("style");
  st.textContent=".category-grid.season-groups{display:grid;grid-template-columns:1fr;gap:20px}.season-group{padding:20px;border-radius:18px;background:#fff7f1;border:1px solid #f3e2d6}.season-group.winter{background:#f0f5fc;border-color:#dce6f3}.season-group h3{margin:0 0 14px;font-size:22px;color:var(--ink)}.season-stages{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.season-stages .category-tile{display:flex;flex-direction:column;justify-content:center;gap:8px;text-decoration:none;min-height:120px}.season-stages .category-tile strong{font-size:22px}.season-label{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--muted)}.season-label select{border:1px solid var(--line);border-radius:20px;padding:7px 10px;background:#fff;color:var(--ink)}@media(max-width:760px){.season-stages{grid-template-columns:1fr}.season-stages .category-tile{min-height:90px}}";
  document.head.appendChild(st);

  visibleProducts=function(){return products.filter(p=>p.active&&(!activeSeason||sOf(p)===activeSeason))};

  const routeParams=new URLSearchParams(location.search);
  const selectedSeason=["summer","winter"].includes(routeParams.get("season"))?routeParams.get("season"):"";
  const showStages=routeParams.get("view")==="stages"&&!!selectedSeason;
  if(["summer","winter"].includes(routeParams.get("season")))activeSeason=routeParams.get("season");
  if(["Baby","Kids","Junior"].includes(routeParams.get("category")))activeCategory=routeParams.get("category");
  const grid=document.querySelector(".category-grid");
  if(grid){
    grid.classList.add("season-groups");
    const defs=[["Baby","baby","بيبي","من 6 شهور إلى سنتين"],["Kids","kids","كيدز","من 3 إلى 8 سنوات"],["Junior","junior","جونيور","من 9 إلى 16 سنة"]];
    const seasons=[["summer","الصيفي","☀️","تشكيلة الصيف للأطفال"],["winter","الشتوي","❄️","تشكيلة الشتاء للأطفال"]];
    let h="";
    if(showStages){
      const chosen=seasons.find(x=>x[0]===selectedSeason);
      h+=`<section class="season-group ${chosen[0]}"><a class="season-back" href="index.html#categories">← كل المواسم</a><h3>${chosen[2]} قسم ${chosen[1]}</h3><p class="season-intro">اختار المرحلة العمرية للتسوق</p><div class="season-stages">`;
      defs.forEach(([cat,cl,name,ages])=>{
        h+=`<a class="category-tile ${cl}" href="?season=${selectedSeason}&category=${cat}#shop"><span>FAMILYSTORE</span><strong>${name}</strong><small>${ages}</small><b>تسوق الآن ←</b></a>`;
      });
      h+="</div></section>";
    }else{
      h+='<div class="season-home-title"><h2>تسوقي حسب الموسم</h2><p>اختاري الموسم لعرض المراحل العمرية</p></div>';
      seasons.forEach(([s,title,ico,desc])=>{
        h+=`<a class="season-main-card ${s}" href="?view=stages&season=${s}#categories"><span class="season-main-icon">${ico}</span><span class="season-main-copy"><strong>قسم ${title}</strong><small>${desc}</small><b>عرض المراحل ←</b></span></a>`;
      });
    }
    grid.innerHTML=h;
    const carousel=document.querySelector(".fs-carousel");
    if(carousel)carousel.style.display=showStages?"none":"";
  }
  const fb=document.querySelector(".filters");
  if(fb){
    const l=document.createElement("label");l.className="season-label";
    l.innerHTML='الموسم <select id="seasonFilter"><option value="">الكل</option><option value="summer">صيفي</option><option value="winter">شتوي</option></select>';
    fb.insertBefore(l,fb.firstChild);
    l.querySelector("select").value=activeSeason;
    l.querySelector("select").onchange=e=>{activeSeason=e.target.value;renderProducts()};
  }

  const baseR=renderProducts;
  renderProducts=function(){
    baseR();
    document.querySelectorAll("#productGrid .product-card").forEach(c=>{
      const p=products.find(x=>x.id===c.dataset.pid);const s=c.querySelector(".product-info>small");
      if(p&&s)s.textContent=label(p)+" · "+p.gender;
    });
  };
  const pd=document.getElementById("pdPage");
  if(pd)new MutationObserver(()=>{
    const m=location.hash.match(/^#p=(.+)-(\d+)$/);const p=m&&products.find(x=>x.id===m[1]);
    const s=pd.querySelector(".pd-info>small");if(p&&s)s.textContent=label(p)+" · "+p.gender;
  }).observe(pd,{childList:true});

  async function loadSeasons(){
    if(!sb)return;
    const r=await sb.from("products").select("id,season");
    if(r.error||!r.data)return;
    const m={};r.data.forEach(x=>m[x.id]=x.season);
    products.forEach(p=>{p.season=m[p.id]||""});
    renderProducts();
    if(isAdmin){try{renderAdmin()}catch(e){}}
  }
  const baseL=loadData;
  loadData=async function(){const x=await baseL.apply(this,arguments);await loadSeasons();return x};

  const catSel=document.querySelector("#productForm select[name=category]");
  if(catSel){
    const lab=document.createElement("label");
    lab.innerHTML='الموسم *<select name="season" required><option value="">اختاري الموسم</option><option value="summer">صيفي</option><option value="winter">شتوي</option></select>';
    catSel.parentNode.insertAdjacentElement("afterend",lab);
  }
  const seasonSel=()=>document.querySelector("#productForm [name=season]");
  if(sb){
    const baseFrom=sb.from.bind(sb);
    sb.from=function(t){
      const q=baseFrom(t);
      if(t==="products"&&q.upsert){const u=q.upsert.bind(q);q.upsert=function(r){const s=seasonSel();return u(s?Object.assign({},r,{season:s.value}):r)}}
      return q;
    };
  }
  const baseE=editProduct;
  editProduct=function(id){baseE(id);const p=products.find(x=>x.id===id),s=seasonSel();if(p&&s)s.value=sOf(p)};
  const baseReset=resetProductForm;
  resetProductForm=function(){baseReset();const s=seasonSel();if(s)s.value=""};

  /* تبويب مستقل لنقل منتجات محددة بين المواسم */
  const tabs=document.querySelector(".admin-tabs"),admin=document.getElementById("adminContent"),logout=document.getElementById("adminLogout");
  if(tabs&&admin){
    const mt=document.createElement("button");mt.type="button";mt.dataset.tab="moveTab";mt.textContent="نقل المنتجات";tabs.insertBefore(mt,logout);
    const ms=document.createElement("section");ms.id="moveTab";ms.hidden=true;
    ms.innerHTML=`<h3>نقل منتجات بين المواسم</h3><p class="muted">اختاري الموسم الحالي للمنتجات، ثم حددي المنتجات بالاسم، وبعدها اختاري الموسم الجديد. النقل لا يغير الأسعار أو المخزون.</p>
<div class="form-grid">
<label>الموسم الحالي *<select id="mvFrom"><option value="">اختاري الموسم الحالي</option><option value="summer">الصيفي</option><option value="winter">الشتوي</option><option value="unset">غير محدد</option></select></label>
<label>النقل إلى *<select id="mvTo"><option value="">اختاري الموسم الجديد</option><option value="summer">الصيفي</option><option value="winter">الشتوي</option><option value="unset">غير محدد</option></select></label>
<label>القسم<select id="mvCat"><option value="">كل الأقسام</option><option value="Baby">بيبي</option><option value="Kids">أطفال</option><option value="Junior">جونيور</option></select></label>
<label>النوع<select id="mvGen"><option value="">الكل</option><option>بناتي</option><option>ولادي</option><option>مشترك</option></select></label>
</div>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="secondary-btn" id="mvAll" type="button">تحديد كل النتائج</button><button class="secondary-btn" id="mvNone" type="button">إلغاء التحديد</button></div>
<p class="muted" id="mvInfo">اختاري الموسم الحالي لعرض المنتجات.</p><div id="mvList" style="display:grid;gap:8px;max-height:330px;overflow:auto;margin:10px 0"></div>
<button class="primary-btn" id="mvGo" type="button">نقل المنتجات المحددة</button>`;
    admin.appendChild(ms);
    const q=id=>document.getElementById(id),picked=new Set();
    let moveRows=[];
    window.drawSeasonMove=drawMove;
    function seasonKey(v){const s=String(v||"").trim().toLowerCase();if(s==="summer"||s.includes("صيف"))return "summer";if(s==="winter"||s.includes("شت")||s.includes("winter"))return "winter";return "unset"}
    function candidates(){const from=q("mvFrom").value;return from?moveRows.filter(p=>(from==="unset"?seasonKey(p.season)==="unset":seasonKey(p.season)===from)&&(!q("mvCat").value||String(p.category||"").toLowerCase()===q("mvCat").value.toLowerCase())&&(!q("mvGen").value||String(p.gender||"")===q("mvGen").value)):[]}
    async function drawMove(){
      q("mvInfo").textContent="جارٍ تحميل المنتجات من قاعدة البيانات...";
      const fresh=await sb.from("products").select("id,name,season,category,gender,retail_price").order("created_at",{ascending:false});
      if(fresh.error){q("mvInfo").textContent="تعذر تحميل المنتجات: "+(fresh.error.message||"خطأ اتصال");q("mvList").innerHTML="";return}
      moveRows=fresh.data||[];
      const list=candidates();[...picked].forEach(id=>{if(!list.some(p=>String(p.id)===String(id)))picked.delete(id)});
      q("mvList").innerHTML=list.map(p=>'<label style="display:flex;align-items:center;gap:9px;padding:9px;border:1px solid var(--line);border-radius:9px"><input type="checkbox" data-mvid="'+esc(p.id)+'" '+(picked.has(String(p.id))?"checked":"")+'><span>'+esc(p.name)+' <small style="color:var(--muted)">· '+esc(p.category||"")+' · '+esc(p.gender||"")+' · '+money(Number(p.retail_price)||0)+'</small></span></label>').join("")||'<p class="muted">لا توجد منتجات مطابقة.</p>';
      q("mvInfo").textContent="إجمالي المنتجات بقاعدة البيانات: "+moveRows.length+" | المنتجات الظاهرة: "+list.length+" | المحددة: "+picked.size;
    }
    ["mvFrom","mvCat","mvGen"].forEach(id=>q(id).onchange=()=>{picked.clear();drawMove()});
    q("mvList").addEventListener("change",e=>{const x=e.target.closest("[data-mvid]");if(!x)return;x.checked?picked.add(String(x.dataset.mvid)):picked.delete(String(x.dataset.mvid));drawMove()});
    q("mvAll").onclick=()=>{candidates().forEach(p=>picked.add(String(p.id)));drawMove()};
    q("mvNone").onclick=()=>{picked.clear();drawMove()};
    q("mvGo").onclick=async()=>{
      const from=q("mvFrom").value,to=q("mvTo").value,ids=[...picked];
      if(!from||!to)return toast("اختاري الموسم الحالي والموسم الجديد");
      if(from===to)return toast("الموسم الجديد لازم يكون مختلفاً عن الحالي");
      if(!ids.length)return toast("حددي منتجاً واحداً على الأقل");
      const seasonName=v=>v==="unset"?"غير محدد":(SEA[v]||v);
      if(!confirm("تصنيف / نقل "+ids.length+" منتج من "+seasonName(from)+" إلى "+seasonName(to)+"؟"))return;
      // حفظ الموسم فقط؛ لا نفترض وجود عمود updated_at.
      try{
        let query=sb.from("products").update({season:to==="unset"?null:to}).in("id",ids);
        // المنتجات غير المصنفة تم تهيئتها إلى NULL.
        query=from==="unset"?query.is("season",null):query.eq("season",from);
        const r=await query.select("id");
        if(r.error)return toast("فشل النقل: "+(r.error.message||"خطأ من قاعدة البيانات"));
        const moved=(r.data||[]).length;
        if(moved!==ids.length)return toast("قاعدة البيانات أكدت نقل "+moved+" من أصل "+ids.length+". قد تمنع سياسة الصلاحيات تعديل بعض المنتجات.");
        picked.clear();await loadData();await drawMove();renderAdmin();
        toast("تم نقل "+moved+" منتج إلى "+seasonName(to));
      }catch(err){
        console.error("Season move failed",err);
        toast("تعذر تنفيذ النقل: "+(err?.message||"خطأ غير معروف"));
      }
    };
    mt.addEventListener("click",drawMove);
    mt.addEventListener("click",e=>{
      e.preventDefault();
      ["productsTab","ordersTab","settingsTab","shippingTab","discountTab","moveTab"].forEach(k=>{const node=document.getElementById(k);if(node)node.hidden=k!=="moveTab"});
      tabs.querySelectorAll("button[data-tab]").forEach(x=>x.classList.toggle("active",x===mt));
    });
  }
  loadSeasons();
})();

/* addon11: rotating visual category ads */
(function(){
 const grid=document.querySelector(".category-grid");if(!grid)return;
 const css=document.createElement("style");
 css.textContent='.fs-carousel{position:relative;max-width:760px;margin:20px auto 28px;padding:0 8px}.fs-track{height:min(122vw,690px);min-height:390px;max-height:690px;position:relative;overflow:hidden;border-radius:26px;background:#eee;box-shadow:0 12px 30px #182c1818}.fs-slide{position:absolute;inset:0;display:block;opacity:0;visibility:hidden;transition:opacity .5s;color:white;text-decoration:none}.fs-slide.active{opacity:1;visibility:visible;z-index:1}.fs-slide img{width:100%;height:100%;object-fit:cover;display:block}.fs-slide:after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(transparent,#0009)}.fs-copy{position:absolute;z-index:2;bottom:26px;right:22px;left:22px;text-shadow:0 2px 8px #0009}.fs-copy small{display:inline-block;background:white;color:#23451f;border-radius:12px;padding:7px 13px;text-shadow:none}.fs-copy strong{display:block;font-size:clamp(26px,5vw,40px);margin:14px 0}.fs-copy em{display:inline-block;background:#23451f;border-radius:24px;padding:11px 22px;font-style:normal;font-weight:bold}.fs-dots{display:flex;justify-content:center;gap:9px;margin:14px}.fs-dots button{border:0;width:12px;height:7px;border-radius:9px;background:#c8cec4;padding:0}.fs-dots button.active{width:30px;background:#23451f}.fs-arrow{position:absolute;z-index:3;top:46%;border:0;border-radius:50%;width:40px;height:40px;background:#ffffffdd;color:#23451f;font-size:25px}.fs-prev{right:18px}.fs-next{left:18px}@media(max-width:600px){.fs-copy{bottom:20px;right:16px;left:16px}}';
 document.head.appendChild(css);
 const box=document.createElement("div");box.className="fs-carousel";
 box.innerHTML='<div class="fs-track"></div><button class="fs-arrow fs-prev" aria-label="السابق">‹</button><button class="fs-arrow fs-next" aria-label="التالي">›</button><div class="fs-dots"></div>';
 grid.parentNode.insertBefore(box,grid);
 const track=box.querySelector(".fs-track"),dots=box.querySelector(".fs-dots");
 const stages=[["summer","Baby","بيبي صيفي","من 6 شهور إلى سنتين"],["summer","Kids","كيدز صيفي","من 3 إلى 8 سنوات"],["summer","Junior","جونيور صيفي","من 9 إلى 16 سنة"],["winter","Baby","بيبي شتوي","من 6 شهور إلى سنتين"],["winter","Kids","كيدز شتوي","من 3 إلى 8 سنوات"],["winter","Junior","جونيور شتوي","من 9 إلى 16 سنة"]];
 let at=0,clock;
 function draw(){
  const norm=v=>String(v||"").trim().toLowerCase();
  const aliases={Baby:["baby","بيبي","رضع","رضيع"],Kids:["kids","kid","كيدز","أطفال","اطفال"],Junior:["junior","جونيور","محير","مراهقين"]};
  track.innerHTML=stages.map(([season,cat,title,age],i)=>{
   const candidates=products.filter(x=>x.active&&(aliases[cat]||[norm(cat)]).includes(norm(x.category)));
   const pool=candidates.filter(x=>norm(x.season)===norm(season)||norm(x.season)===(season==="summer"?"صيفي":"شتوي"));
   const usable=pool.filter(x=>[x.image,...(x.variants||[]).flatMap(v=>[v.image,v.image2,v.image3])].some(Boolean));
   const product=usable[i%Math.max(usable.length,1)];
   const img=product?[product.image,...(product.variants||[]).flatMap(v=>[v.image,v.image2,v.image3])].find(Boolean)||"":"";
   return '<a class="fs-slide '+(i===at?'active':'')+'" href="?season='+season+'&category='+cat+'#shop">'+(img?'<img src="'+esc(img)+'" alt="'+esc(title)+'" loading="'+(i===0?'eager':'lazy')+'" onerror="this.style.display=\'none\'">':'<div style="height:100%;display:grid;place-items:center;background:linear-gradient(140deg,#f7e5ed,#e7edf7);color:#23451f;font-size:30px;font-weight:bold">أضيفي صور منتجات '+title+'</div>')+'<span class="fs-copy"><small>'+age+'</small><strong>تسوقي '+title+'</strong><em>تسوقي الآن ←</em></span></a>';
  }).join("");
  dots.innerHTML=stages.map((x,i)=>'<button type="button" aria-label="الشريحة '+(i+1)+'" data-i="'+i+'" class="'+(i===at?'active':'')+'"></button>').join("");
  dots.querySelectorAll("button").forEach(b=>b.onclick=()=>{show(+b.dataset.i);restart()});
 }
 function show(n){at=(n+stages.length)%stages.length;track.querySelectorAll(".fs-slide").forEach((s,i)=>s.classList.toggle("active",i===at));dots.querySelectorAll("button").forEach((d,i)=>d.classList.toggle("active",i===at))}
 function restart(){clearInterval(clock);clock=setInterval(()=>show(at+1),5000)}
 box.querySelector(".fs-prev").onclick=()=>{show(at-1);restart()};
 box.querySelector(".fs-next").onclick=()=>{show(at+1);restart()};
 box.addEventListener("mouseenter",()=>clearInterval(clock));box.addEventListener("mouseleave",restart);
 const oldLoad=loadData;loadData=async function(){const v=await oldLoad.apply(this,arguments);draw();show(at);return v};
 draw();restart();
})();

/* addon12: Sedra-inspired storefront layout */
(function(){
 const header=document.querySelector(".topbar"),hero=document.querySelector(".hero"),benefits=document.querySelector(".benefits"),carousel=document.querySelector(".fs-carousel"),categories=document.getElementById("categories");
 if(!header||!carousel||!categories)return;
 const css=document.createElement("style");
 css.textContent=`
 .fs-announcement{background:#25491f;color:#fff;text-align:center;padding:11px 14px;font-weight:700;font-size:14px;letter-spacing:.1px}
 .fs-quickcats{display:flex;gap:10px;overflow-x:auto;padding:13px 14px 15px;background:#fff;scrollbar-width:none;border-bottom:1px solid #eee;direction:rtl}
 .fs-quickcats::-webkit-scrollbar{display:none}
 .fs-quickcat{display:flex;align-items:center;gap:9px;flex:0 0 auto;min-width:148px;padding:7px 12px 7px 8px;border:1px solid #e8e9e4;border-radius:40px;background:#fff;color:#25451f;text-decoration:none;font-weight:700;box-shadow:0 2px 9px #162e1510}
 .fs-quickcat img{width:39px;height:39px;border-radius:50%;object-fit:cover;background:#f1f1ed}
 .fs-quickcat span{white-space:nowrap}
 .fs-quickcat.all{background:#25491f;color:#fff;border-color:#25491f}
 .fs-quickcat.all b{display:grid;place-items:center;width:35px;height:35px;border-radius:50%;background:#ffffff24;font-size:19px}
 .fs-carousel{max-width:760px;margin:22px auto 28px}
 .fs-track{height:min(112vw,690px);min-height:390px;border-radius:28px}
 .fs-slide img{object-position:center}
 .fs-copy{bottom:30px}
 #categories>.section-heading{display:none}
 #categories{padding-top:12px}
 .season-home-title{margin:18px auto 20px}
 .season-main-card{min-height:128px}
 @media(max-width:600px){
  .topbar{position:relative}
  .topbar nav{display:none}
  .fs-announcement{font-size:13px;padding:10px}
  .fs-quickcats{padding:11px 12px}
  .fs-quickcat{min-width:138px}
  .fs-carousel{margin:14px auto 22px;padding:0 12px}
  .fs-track{height:112vw;min-height:390px;max-height:620px;border-radius:25px}
  .fs-copy strong{font-size:30px}
 }
 `;
 document.head.appendChild(css);
 const bar=document.createElement("div");bar.className="fs-announcement";bar.textContent="فاملي ستور · ملابس أطفال من 6 شهور إلى 16 سنة · جملة وقطاعي";
 header.insertAdjacentElement("beforebegin",bar);
 const quick=document.createElement("nav");quick.className="fs-quickcats";quick.setAttribute("aria-label","تسوق حسب القسم");
 const stages=[["summer","Baby","بيبي صيفي"],["summer","Kids","كيدز صيفي"],["summer","Junior","جونيور صيفي"],["winter","Baby","بيبي شتوي"],["winter","Kids","كيدز شتوي"],["winter","Junior","جونيور شتوي"]];
 function paintQuick(){
  const links=stages.map(([season,cat,name])=>{
   const p=products.find(x=>x.active&&x.category===cat&&(x.season||"winter")===season);
   const img=p?.variants?.find(v=>v.image)?.image||p?.image||"";
   return '<a class="fs-quickcat" href="?season='+season+'&category='+cat+'#shop">'+(img?'<img src="'+esc(img)+'" alt="">':'<b>✦</b>')+'<span>'+name+'</span></a>';
  }).join("");
  quick.innerHTML='<a class="fs-quickcat all" href="#categories"><b>▦</b><span>كل الأقسام</span></a>'+links;
 }
 header.insertAdjacentElement("afterend",quick);
 if(hero)hero.style.display="none";
 if(benefits)benefits.style.display="grid";
 header.insertAdjacentElement("afterend",quick);
 quick.insertAdjacentElement("afterend",carousel);
 paintQuick();
 const oldLoad=loadData;
 loadData=async function(){const value=await oldLoad.apply(this,arguments);paintQuick();return value};
 const oldSeason=loadSeasons;
 if(typeof oldSeason==="function"){const ignored=oldSeason;}
})();

/* أدوات نسخ روابط الأقسام من لوحة الإدارة */
document.addEventListener("click",async function(e){const b=e.target.closest("[data-copy-url]");if(!b)return;const url=b.getAttribute("data-copy-url");try{await navigator.clipboard.writeText(url);toast("تم نسخ الرابط");}catch(_){window.prompt("انسخ الرابط:",url);}});


/* FS_ADMIN_SHARE_PANEL_V1: إدارة روابط مشاركة الأقسام داخل لوحة الإدارة فقط */
(function(){
 function install(){
  const tabs=document.querySelector(".admin-tabs"),content=document.getElementById("adminContent");
  if(!tabs||!content||document.getElementById("shareTab"))return;
  const tab=tabs.querySelector('[data-tab="shareTab"]');
  if(!tab)return;
  const sec=document.createElement("section");sec.id="shareTab";sec.hidden=true;
  const base="https://aabw3171-droid.github.io/Family-Store/";
  const items=[["Baby","بيبي صيفي","summer-baby.html"],["Kids","أطفال صيفي","summer-kids.html"],["Junior","جونيور صيفي","summer-junior.html"],["Baby","بيبي شتوي","winter-baby.html"],["Kids","أطفال شتوي","winter-kids.html"],["Junior","جونيور شتوي","winter-junior.html"]];
  sec.innerHTML='<h3>مشاركة الأقسام</h3><p class="muted">انسخي رابط القسم وانشريه على فيسبوك أو واتساب. كل رابط يفتح القسم نفسه مباشرة.</p><div class="fs-admin-share-list">'+items.map(([key,label,file])=>'<div class="fs-admin-share-row"><div><b>'+label+'</b><small>'+key+'</small></div><input readonly value="'+base+file+'" aria-label="رابط قسم '+label+'"><button type="button" class="primary-btn" data-copy-url="'+base+file+'">نسخ الرابط</button></div>').join("")+'</div>';
  content.appendChild(sec);
  const style=document.createElement("style");style.textContent='.fs-admin-share-list{display:grid;gap:12px}.fs-admin-share-row{display:grid;grid-template-columns:75px minmax(0,1fr) auto;gap:9px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:12px}.fs-admin-share-row small{display:block;color:var(--muted);font-size:11px}.fs-admin-share-row input{min-width:0;width:100%;direction:ltr;text-align:left;border:1px solid var(--line);border-radius:7px;padding:9px;font-size:11px}.fs-admin-share-row button{margin:0;padding:9px 12px;white-space:nowrap}@media(max-width:520px){.fs-admin-share-row{grid-template-columns:1fr auto}.fs-admin-share-row input{grid-column:1/-1;grid-row:2}.fs-admin-share-row button{grid-column:2;grid-row:1}}';document.head.appendChild(style);
  tab.addEventListener("click",()=>{["productsTab","ordersTab","settingsTab","shippingTab","shareTab","moveTab"].forEach(id=>{const el=document.getElementById(id);if(el)el.hidden=id!=="shareTab"});tabs.querySelectorAll("button[data-tab]").forEach(b=>b.classList.toggle("active",b===tab));});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install);else install();
})();
