const products = [
  {id:1,name:"Pijama americano floral",category:"adulto",length:"curto",color:"#d88da7",price:59.99,wholesale:29.99,tag:"MAIS VENDIDO"},
  {id:2,name:"Pijama clássico rosé",category:"adulto",length:"longo",color:"#bd8da0",price:69.99,wholesale:39.99,tag:"CONFORTO"},
  {id:3,name:"Pijama infantil sonhos",category:"infantil",length:"curto",color:"#e7a8bd",price:44.99,wholesale:24.99,tag:"INFANTIL"},
  {id:4,name:"Pijama americano delicado",category:"adulto",length:"curto",color:"#b5a0ad",price:64.99,wholesale:39.99,tag:"NOVIDADE"},
  {id:5,name:"Pijama noite tranquila",category:"adulto",length:"longo",color:"#9d8191",price:79.99,wholesale:49.99,tag:"LONGO"},
  {id:6,name:"Pijama infantil carinho",category:"infantil",length:"longo",color:"#e2b8c6",price:49.98,wholesale:31.99,tag:"INFANTIL"},
  {id:7,name:"Pijama regata leve",category:"adulto",length:"curto",color:"#c48ba0",price:59.99,wholesale:29.99,tag:"LEVINHO"},
  {id:8,name:"Pijama família",category:"infantil",length:"curto",color:"#d49caf",price:44.99,wholesale:24.99,tag:"ESPECIAL"}
];
const cart = new Map();
const money = value => value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const grid = document.querySelector("#product-grid");
let filter = "todos";
function renderProducts(){
  const visible = products.filter(p=>filter==="todos"||p.category===filter||p.length===filter);
  grid.innerHTML = visible.map(p=>`<article class="product-card"><div class="product-image"><span class="tag">${p.tag}</span><div class="product-garment" style="--garment:${p.color}"></div></div><div class="product-info"><h3>${p.name}</h3><p>${p.category==="adulto"?"Adulto":"Infantil"} · ${p.length==="curto"?"Short":"Longo"}</p><div class="price-row"><strong>${money(p.price)}</strong><button class="add-button" data-add="${p.id}" aria-label="Adicionar ${p.name}">+</button></div></div></article>`).join("");
}
function quantity(){return [...cart.values()].reduce((sum,item)=>sum+item.qty,0)}
function renderCart(){
 const totalQty=quantity(), wholesale=totalQty>=10;
 document.querySelector("#cart-count").textContent=totalQty;
 document.querySelector("#cart-items").innerHTML=cart.size?[...cart.values()].map(item=>`<div class="cart-row"><div><strong>${item.product.name}</strong><small>${money(wholesale?item.product.wholesale:item.product.price)} cada</small></div><div class="qty"><button data-minus="${item.product.id}">−</button><span>${item.qty}</span><button data-plus="${item.product.id}">+</button></div></div>`).join(""):'<p style="text-align:center;color:#987f89;padding:40px 0">Sua sacola está esperando por você. ♡</p>';
 const total=[...cart.values()].reduce((sum,item)=>sum+item.qty*(wholesale?item.product.wholesale:item.product.price),0);
 document.querySelector("#cart-total").textContent=money(total);
 document.querySelector("#wholesale-hint").textContent=wholesale?"Preço de atacado aplicado! Você ganhou condições especiais. ✨":`Adicione mais ${10-totalQty} peça(s) para liberar o preço de atacado.`;
}
function setCart(id,delta){const product=products.find(p=>p.id===id);const item=cart.get(id)||{product,qty:0};item.qty+=delta;if(item.qty<=0)cart.delete(id);else cart.set(id,item);renderCart()}
function openCart(open){document.querySelector("#cart-drawer").classList.toggle("open",open);document.querySelector("#cart-backdrop").classList.toggle("show",open);document.querySelector("#cart-drawer").setAttribute("aria-hidden",String(!open))}
grid.addEventListener("click",e=>{const b=e.target.closest("[data-add]");if(b){setCart(Number(b.dataset.add),1);openCart(true)}});
document.querySelector("#cart-items").addEventListener("click",e=>{const plus=e.target.closest("[data-plus]"),minus=e.target.closest("[data-minus]");if(plus)setCart(Number(plus.dataset.plus),1);if(minus)setCart(Number(minus.dataset.minus),-1)});
document.querySelector("#filters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;filter=b.dataset.filter;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderProducts()});
document.querySelector("#open-cart").addEventListener("click",()=>openCart(true));
document.querySelector("#close-cart").addEventListener("click",()=>openCart(false));
document.querySelector("#cart-backdrop").addEventListener("click",()=>openCart(false));
document.querySelector("#checkout").addEventListener("click",()=>{
 if(!cart.size){alert("Adicione pelo menos um produto à sacola.");return}
 const qty=quantity(),wholesale=qty>=10;
 const lines=[...cart.values()].map(i=>`${i.qty}x ${i.product.name} — ${money(i.qty*(wholesale?i.product.wholesale:i.product.price))}`);
 const total=[...cart.values()].reduce((s,i)=>s+i.qty*(wholesale?i.product.wholesale:i.product.price),0);
 const message=`Olá! Quero fazer um pedido na PIJAMANDO:\\n\\n${lines.join("\\n")}\\n\\nQuantidade: ${qty} peças\\nTabela: ${wholesale?"Atacado":"Varejo"}\\nTotal estimado: ${money(total)}\\n\\nPodem me passar as opções de pagamento e entrega?`;
 const phone="";if(!phone){alert("A loja está em demonstração. O WhatsApp oficial será configurado antes da publicação final.");return}
 window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`,"_blank","noopener");
});
renderProducts();renderCart();