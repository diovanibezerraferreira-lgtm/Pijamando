import { createClient } from '@supabase/supabase-js';

let installPrompt=null;
const installButton=document.querySelector('#install-app');
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
if(isStandalone){installButton.hidden=true;}
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault();
  installPrompt=event;
  installButton.hidden=false;
  installButton.textContent='Instalar app';
});
window.addEventListener('appinstalled',()=>{
  installPrompt=null;
  installButton.hidden=true;
});
installButton.addEventListener('click',async()=>{
  if(isStandalone){installButton.hidden=true;return;}
  if(installPrompt){
    try{
      await installPrompt.prompt();
      const choice=await installPrompt.userChoice;
      if(choice?.outcome==='accepted') installButton.textContent='Instalando...';
    }catch(error){console.warn('Não foi possível abrir a instalação',error);}
    installPrompt=null;
    return;
  }
  if(isIOS){
    alert('Para instalar a PIJAMANDO no iPhone: abra este endereço no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”. Depois confirme em Adicionar.');
    return;
  }
  alert('Para instalar a PIJAMANDO no Android: abra este site diretamente no Google Chrome, atualize a página, toque no menu ⋮ e procure “Instalar app”. Se aparecer apenas “Criar atalho”, aguarde alguns segundos, navegue pela loja e tente novamente. Se não aparecer “Instalar app”, envie uma captura da tela do menu do Chrome.');
});



const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const money = n => Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const grid=document.querySelector('#product-grid'), featuredGrid=document.querySelector('#featured-grid'), featuredSection=document.querySelector('#destaques'), cart=new Map();
let products=[],filter='todos',admin=false,user=null,editingProduct=null,editingVariants=[];
async function loadProducts(){
 const {data,error}=await supabase.from('products').select('*,product_variants(*),product_images(*)').eq('is_active',true).order('created_at',{ascending:false});
 if(error){console.error(error);grid.innerHTML='<p>Não foi possível carregar os produtos.</p>';return}
 products=(data||[]).map(p=>({...p,product_images:(p.product_images||[]).map(i=>({...i,url:supabase.storage.from('product-images').getPublicUrl(i.storage_path).data.publicUrl}))}));
 const heroProduct=products.find(p=>p.featured&&p.product_images?.length)||products.find(p=>p.product_images?.length);const heroImage=document.querySelector('#hero-product-image');if(heroImage&&heroProduct){const primary=heroProduct.product_images.find(i=>i.is_primary)||heroProduct.product_images[0];heroImage.src=primary.url;heroImage.alt=heroProduct.name;heroImage.parentElement.classList.add('has-photo')}else if(heroImage){heroImage.parentElement.classList.remove('has-photo')}
 renderProducts();
}
function renderProducts(){
 const list=products.filter(p=>filter==='todos'||p.category===(filter==='infantil'?'infant':filter==='adulto'?'adult':filter)||p.model===filter).sort((a,b)=>Number(Boolean(b.featured))-Number(Boolean(a.featured)));
 const featured=list.filter(p=>p.featured);if(featuredGrid&&featuredSection){featuredSection.hidden=!featured.length;featuredGrid.innerHTML=featured.map(renderProductCard).join('')}
 grid.innerHTML=list.length?list.map(renderProductCard).join(''):'<p>Nenhum produto disponível no momento. ♡';
}
function renderProductCard(p){
  const v=(p.product_variants||[]).find(x=>x.is_active)||p.product_variants?.[0]||{};
  const img=p.product_images?.find(x=>x.is_primary)?.url||p.product_images?.[0]?.url;
  const prints=[...new Set((p.product_variants||[]).filter(x=>x.is_active).map(x=>x.print_name).filter(Boolean))];
  return `<article class="product-card"><div class="product-image">${img?`<img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy">`:'<div class="product-garment"></div>'}<span class="tag">${p.featured?'DESTAQUE':p.category==='infant'?'INFANTIL':'PIJAMANDO'}</span></div><div class="product-info"><h3>${esc(p.name)}</h3><p>${p.category==='infant'?'Infantil':'Adulto'} · ${p.model==='long'?'Longo':p.model==='regata'?'Regata':'Short'}</p>${p.description?`<p class="product-description">${esc(p.description)}</p>`:''}<p>${prints.length?prints.length+' estampas disponíveis':'Escolha tamanho e quantidade'}</p><div class="price-row"><strong>A partir de ${money(v.retail_price)}</strong><button class="add-button" data-choose="${p.id}">Escolher</button></div></div></article>`;
 }
function qty(){return [...cart.values()].reduce((s,x)=>s+x.qty,0)}
function renderCart(){
 const q=qty(),wholesale=q>=10;
 document.querySelector('#cart-count').textContent=q;
 document.querySelector('#cart-items').innerHTML=cart.size?[...cart.values()].map(x=>`<div class="cart-row"><div><strong>${esc(x.product.name)}</strong><small>${esc(x.variant.print_name||'Sem estampa')} · ${esc(x.variant.size)} — ${money(wholesale?x.variant.wholesale_price:x.variant.retail_price)} cada</small></div><div class="qty"><button data-minus="${x.variant.id}">−</button><span>${x.qty}</span><button data-plus="${x.variant.id}">+</button></div></div>`).join(''):'<p style="text-align:center;padding:40px">Sua sacola está esperando por você. ♡</p>';
 document.querySelector('#cart-total').textContent=money([...cart.values()].reduce((s,x)=>s+x.qty*(wholesale?x.variant.wholesale_price:x.variant.retail_price),0));
 document.querySelector('#wholesale-hint').textContent=wholesale?'Preço de atacado aplicado! ✨':`Adicione mais ${10-q} peça(s) para liberar o atacado.`;
}
function setCart(variantId,d){let found;for(const p of products){const v=(p.product_variants||[]).find(x=>x.id===variantId);if(v){found={product:p,variant:v};break}}if(!found)return;const key=variantId,x=cart.get(key)||{...found,qty:0};const next=x.qty+d;if(next<0)return;if(next===0)cart.delete(key);else cart.set(key,{...x,qty:next});renderCart()}
function openCart(v){document.querySelector('#cart-drawer').classList.toggle('open',v);document.querySelector('#cart-backdrop').classList.toggle('show',v);document.querySelector('#cart-drawer').setAttribute('aria-hidden',String(!v))}
const chooser=document.createElement('section');chooser.className='admin-panel';chooser.style.zIndex='25';chooser.innerHTML=`<div class="admin-wrap"><div class="admin-top"><div><span class="eyebrow">ESCOLHA SEU MODELO</span><h2 id="choose-title">Produto</h2><p>Selecione a estampa e informe quantidades por tamanho.</p></div><button class="admin-action secondary" id="choose-close">Fechar</button></div><div class="admin-card"><div id="choose-options"></div><p><button class="admin-action" id="choose-add">Adicionar seleção à sacola</button></p></div></div>`;document.body.append(chooser);
let selectedProduct=null;
function openChooser(id){selectedProduct=products.find(p=>p.id===id);if(!selectedProduct)return;const vars=(selectedProduct.product_variants||[]).filter(v=>v.is_active);const prints=[...new Set(vars.map(v=>v.print_name||'Sem estampa'))];document.querySelector('#choose-title').textContent=selectedProduct.name;document.querySelector('#choose-options').innerHTML=prints.map(print=>{const pv=vars.filter(v=>(v.print_name||'Sem estampa')===print);const photo=selectedProduct.product_images?.find(i=>i.print_name===print)?.url;return `<div style="border-bottom:1px solid #f0dfe5;padding:12px 0"><h3>${esc(print)}</h3>${photo?`<img src="${esc(photo)}" alt="${esc(print)}" style="width:150px;height:150px;object-fit:cover;border-radius:12px;margin:8px 0">`:''}<div style="display:grid;grid-template-columns:repeat(4,minmax(55px,1fr));gap:8px">${pv.map(v=>`<label style="font-size:12px">Tam. ${esc(v.size)}<input type="number" min="0" max="${v.stock_quantity}" value="0" data-select-variant="${v.id}" style="width:100%;padding:9px;border:1px solid #e6cbd6;border-radius:8px"><small>Estoque: ${v.stock_quantity}</small></label>`).join('')}</div></div>`}).join('')||'<p>Produto sem variações ativas.</p>';chooser.classList.add('open')}
document.querySelector('#choose-close').onclick=()=>chooser.classList.remove('open');
document.querySelector('#choose-add').onclick=()=>{const inputs=[...document.querySelectorAll('[data-select-variant]')];let added=0;for(const input of inputs){const n=Math.floor(Number(input.value)||0),max=Number(input.max);if(n>max){alert('A quantidade não pode ultrapassar o estoque disponível.');return}if(n>0){setCart(input.dataset.selectVariant,n);added+=n}}if(!added){alert('Informe ao menos uma quantidade.');return}chooser.classList.remove('open');openCart(true)};
grid.addEventListener('click',e=>{const b=e.target.closest('[data-choose]');if(b)openChooser(b.dataset.choose)});
document.querySelector('#cart-items').addEventListener('click',e=>{const p=e.target.closest('[data-plus]'),m=e.target.closest('[data-minus]');if(p)setCart(p.dataset.plus,1);if(m)setCart(m.dataset.minus,-1)});
document.querySelector('#filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;filter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderProducts()});
document.querySelector('#open-cart').addEventListener('click',()=>openCart(true));document.querySelector('#close-cart').addEventListener('click',()=>openCart(false));document.querySelector('#cart-backdrop').addEventListener('click',()=>openCart(false));
document.querySelector('#checkout').addEventListener('click',()=>{
 if(!cart.size)return alert('Adicione produtos à sacola.');
 const q=qty(),w=q>=10,items=[...cart.values()],total=items.reduce((s,x)=>s+x.qty*(w?x.variant.wholesale_price:x.variant.retail_price),0);
 const msg=`Olá! Quero fazer um pedido na PIJAMANDO:\n\n${items.map(x=>`${x.qty}x ${x.product.name} | ${x.variant.print_name||'Sem estampa'} | Tam. ${x.variant.size} — ${money(x.qty*(w?x.variant.wholesale_price:x.variant.retail_price))}`).join('\n')}\n\nQuantidade: ${q} peças\nTabela: ${w?'Atacado':'Varejo'}\nTotal estimado: ${money(total)}\n\nPodem me passar as opções de pagamento e entrega?`;
 const phone=import.meta.env.VITE_WHATSAPP_NUMBER||'';if(!phone)return alert('WhatsApp ainda não configurado.');window.open(`https://wa.me/${phone.replace(/\D/g,'')}?text=${encodeURIComponent(msg)}`,'_blank','noopener');
});
const style=document.createElement('style');style.textContent=`
.admin-entry{border:1px solid #ead7de;background:#fff;border-radius:24px;padding:9px 14px;color:#805466;font:600 12px 'DM Sans';cursor:pointer}
.admin-panel{display:none;position:fixed;inset:0;z-index:30;background:#fffafb;overflow:auto;padding:22px;color:#422d35}.admin-panel.open{display:block}.admin-wrap{max-width:960px;margin:auto}.admin-top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #efdde4;padding-bottom:15px}.admin-panel h2{font:600 30px 'Playfair Display'}.admin-panel label{display:grid;gap:6px;font-size:12px}.admin-panel input,.admin-panel select,.admin-panel textarea{width:100%;padding:11px;border:1px solid #e6cbd6;border-radius:9px;font:inherit}.admin-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.admin-card{background:#fff;border:1px solid #f0dfe5;border-radius:15px;padding:16px;margin:15px 0}.admin-action{border:0;border-radius:22px;padding:11px 17px;background:#b86e8a;color:white;font-weight:700}.admin-action.secondary{background:#f4e4ea;color:#805466}.admin-hidden{display:none!important}.admin-item{display:flex;justify-content:space-between;padding:10px;border-bottom:1px solid #f2e5ea;font-size:13px}.product-image img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}@media(max-width:600px){.admin-grid{grid-template-columns:1fr}.admin-panel{padding:12px}}
`;document.head.append(style);
const btn=document.createElement('button');btn.className='admin-entry';btn.textContent='Área da loja';document.querySelector('.site-header').append(btn);
const panel=document.createElement('section');panel.className='admin-panel';panel.innerHTML=`
<div class="admin-wrap"><div class="admin-top"><div><span class="eyebrow">GESTÃO DA LOJA</span><h2>Administração PIJAMANDO</h2><p id="admin-status">Acesso do administrador</p></div><button class="admin-action secondary" id="admin-close">Fechar</button></div>
<div id="admin-login" class="admin-card"><h3>Entrar</h3><form id="login-form"><div class="admin-grid"><label>E-mail<input name="email" type="email" required value="pijamandocontatoloja@gmail.com"></label><label>Senha<input name="password" type="password" required></label></div><p><button class="admin-action">Entrar</button></p><p><button type="button" id="forgot-password" class="admin-action secondary">Esqueci minha senha</button></p></form></div>
<div id="admin-content" class="admin-hidden"><div class="admin-card"><h3 id="product-form-title">Cadastrar produto</h3><form id="product-form"><input type="hidden" name="edit_id"><div class="admin-grid">
<label>Nome<input name="name" required></label><label>Categoria<select name="category"><option value="adult">Adulto</option><option value="infant">Infantil</option></select></label>
<label>Modelo<select name="model"><option value="short">Short</option><option value="long">Longo</option><option value="regata">Regata</option></select></label><label>Tecido<input name="fabric"></label><label style="grid-column:1/-1">Descrição do produto<textarea name="description" rows="4" placeholder="Descreva o modelo, o conforto e os detalhes do pijama."></textarea></label>
<label>Preço varejo<input name="retail" type="number" step=".01" min="0" required></label><label>Preço atacado<input name="wholesale" type="number" step=".01" min="0" required></label>
<label>Estampas (separadas por vírgula)<input name="prints" placeholder="Floral rosa, Corações, Poá" required></label><label>Tamanhos (separados por vírgula)<input name="sizes" placeholder="P, M, G, GG" required></label><label>Foto principal<input name="image" type="file" accept="image/png,image/jpeg,image/webp"></label><div style="grid-column:1/-1"><strong>Foto de cada estampa</strong><p style="font-size:12px;color:#8a6877">Escolha uma imagem para cada estampa. O nome pode ser Estampa 1, Floral, Azul etc.</p><div id="print-photo-fields" class="admin-grid"></div></div><div style="grid-column:1/-1"><strong>Quantidade por estampa e tamanho</strong><p style="font-size:12px;color:#8a6877">Informe o estoque de cada combinação individualmente.</p><div id="stock-matrix" style="overflow:auto"></div></div></div><p><button class="admin-action" id="save-product-button">Salvar produto</button> <button type="button" class="admin-action secondary admin-hidden" id="cancel-edit-button">Cancelar edição</button></p></form></div>
<div class="admin-card"><h3>Produtos cadastrados</h3><p style="font-size:12px;color:#8a6877">Use “Destacar” para escolher os produtos que aparecem primeiro na vitrine. Você pode deixar mais de um em destaque.</p><div id="admin-products"></div></div><button class="admin-action secondary" id="admin-signout">Sair</button></div></div>`;document.body.append(panel);
btn.onclick=()=>{panel.classList.add('open');refreshAuth()};document.querySelector('#admin-close').onclick=()=>panel.classList.remove('open');
async function refreshAuth(){const {data}=await supabase.auth.getUser();user=data.user||null;let profile=null;if(user){const r=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle();profile=r.data}admin=profile?.role==='admin';document.querySelector('#admin-login').classList.toggle('admin-hidden',admin);document.querySelector('#admin-content').classList.toggle('admin-hidden',!admin);document.querySelector('#admin-status').textContent=admin?'Administrador conectado': 'Entre com o e-mail administrador';if(admin)loadAdmin()}
document.querySelector('#login-form').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error)return alert(error.message);await refreshAuth()};

document.querySelector('#forgot-password').onclick=async()=>{
 const email=document.querySelector('#login-form [name="email"]').value.trim();
 if(!email)return alert('Informe o e-mail administrador.');
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/?auth=recovery'});
 if(error)return alert('Não foi possível enviar o e-mail: '+error.message);
 alert('Se esse e-mail estiver cadastrado, você receberá um link para redefinir a senha. Verifique a caixa de entrada e o spam.');
};
const recoveryBox=document.createElement('div');
recoveryBox.id='password-recovery-box';
recoveryBox.className='admin-card admin-hidden';
recoveryBox.innerHTML='<h3>Criar nova senha</h3><form id="password-recovery-form"><label>Nova senha<input name="new_password" type="password" minlength="8" autocomplete="new-password" required></label><label>Confirmar nova senha<input name="confirm_password" type="password" minlength="8" autocomplete="new-password" required></label><p><button class="admin-action">Salvar nova senha</button></p></form>';
document.querySelector('#admin-login').after(recoveryBox);
document.querySelector('#password-recovery-form').onsubmit=async e=>{
 e.preventDefault();
 const form=new FormData(e.currentTarget),password=String(form.get('new_password')||''),confirm=String(form.get('confirm_password')||'');
 if(password.length<8)return alert('A senha precisa ter pelo menos 8 caracteres.');
 if(password!==confirm)return alert('As senhas não conferem.');
 const button=e.currentTarget.querySelector('button');button.disabled=true;button.textContent='Salvando...';
 const {error}=await supabase.auth.updateUser({password});
 button.disabled=false;button.textContent='Salvar nova senha';
 if(error)return alert('Não foi possível atualizar a senha: '+error.message);
 recoveryBox.classList.add('admin-hidden');
 document.querySelector('#admin-login').classList.remove('admin-hidden');
 document.querySelector('#admin-status').textContent='Senha atualizada. Entre com a nova senha.';
 alert('Senha atualizada com sucesso! Agora entre com a nova senha.');
 await refreshAuth();
};
supabase.auth.onAuthStateChange((event)=>{
 if(event==='PASSWORD_RECOVERY'){
  recoveryBox.classList.remove('admin-hidden');
  document.querySelector('#admin-login').classList.add('admin-hidden');
  document.querySelector('#admin-status').textContent='Crie uma nova senha para sua conta.';
  panel.classList.add('open');
  setTimeout(()=>recoveryBox.scrollIntoView({behavior:'smooth',block:'center'}),100);
 }
});
document.querySelector('#admin-signout').onclick=async()=>{await supabase.auth.signOut();await refreshAuth()};
function slug(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
async function loadAdmin(){const {data,error}=await supabase.from('products').select('id,name,is_active,featured').order('created_at',{ascending:false});const box=document.querySelector('#admin-products');if(error){box.textContent=error.message;return}box.innerHTML=(data||[]).map(p=>`<div class="admin-item"><strong>${esc(p.name)}</strong><span><button class="admin-action secondary" data-edit="${p.id}">Editar</button> <button class="admin-action secondary" data-feature="${p.id}" data-featured="${p.featured}">${p.featured?'★ Em destaque':'☆ Destacar'}</button> <button class="admin-action secondary" data-toggle="${p.id}" data-active="${p.is_active}">${p.is_active?'Desativar':'Ativar'}</button></span></div>`).join('')||'Nenhum produto cadastrado.'}
document.querySelector('#admin-products').onclick=async e=>{
 const edit=e.target.closest('[data-edit]');if(edit){await beginEdit(edit.dataset.edit);return}
 const feature=e.target.closest('[data-feature]');if(feature){const featured=feature.dataset.featured!=='true';feature.disabled=true;const {data,error}=await supabase.from('products').update({featured}).eq('id',feature.dataset.feature).select('id,featured').maybeSingle();if(error){alert('Não foi possível atualizar o destaque: '+error.message);feature.disabled=false;return}if(!data){alert('Nenhum produto foi atualizado. Confira se você continua conectada como administradora.');feature.disabled=false;return}alert(data.featured?'Produto colocado na seção Em destaque!':'Produto removido da seção Em destaque.');await loadAdmin();await loadProducts();return}
 const b=e.target.closest('[data-toggle]');if(!b)return;
 const {error}=await supabase.from('products').update({is_active:b.dataset.active!=='true'}).eq('id',b.dataset.toggle);
 if(error)alert(error.message);await loadAdmin();await loadProducts()
};
async function beginEdit(id){
 const {data:p,error}=await supabase.from('products').select('*,product_variants(*),product_images(*)').eq('id',id).single();
 if(error||!p)return alert(error?.message||'Produto não encontrado.');
 editingProduct=p;editingVariants=p.product_variants||[];
 const form=document.querySelector('#product-form');
 form.elements.edit_id.value=p.id;form.elements.name.value=p.name||'';
 form.elements.category.value=p.category||'adult';form.elements.model.value=p.model||'short';
 form.elements.fabric.value=p.fabric||'';form.elements.description.value=p.description||'';
 const active=editingVariants.filter(v=>v.is_active!==false);
 form.elements.retail.value=active[0]?.retail_price??0;form.elements.wholesale.value=active[0]?.wholesale_price??0;
 form.elements.prints.value=[...new Set(active.map(v=>v.print_name).filter(Boolean))].join(', ');
 form.elements.sizes.value=[...new Set(active.map(v=>v.size).filter(Boolean))].join(', ');
 renderStockMatrix();
 for(const input of document.querySelectorAll('#stock-matrix [data-stock-print]')){
  const v=active.find(x=>x.print_name===input.dataset.stockPrint&&x.size===input.dataset.stockSize);
  if(v)input.value=v.stock_quantity??0;
 }
 document.querySelector('#product-form-title').textContent='Editar produto';
 document.querySelector('#save-product-button').textContent='Salvar alterações';
 document.querySelector('#cancel-edit-button').classList.remove('admin-hidden');
 document.querySelector('#product-form').scrollIntoView({behavior:'smooth',block:'start'});
}
function cancelEdit(){
 editingProduct=null;editingVariants=[];const form=document.querySelector('#product-form');form.reset();
 document.querySelector('#product-form-title').textContent='Cadastrar produto';
 document.querySelector('#save-product-button').textContent='Salvar produto';
 document.querySelector('#cancel-edit-button').classList.add('admin-hidden');renderStockMatrix();
}
document.querySelector('#cancel-edit-button').onclick=cancelEdit;
function renderStockMatrix(){const form=document.querySelector('#product-form'),prints=String(form.elements.prints.value||'').split(',').map(x=>x.trim()).filter(Boolean),sizes=String(form.elements.sizes.value||'').split(',').map(x=>x.trim()).filter(Boolean),box=document.querySelector('#stock-matrix');if(!box)return;const photoBox=document.querySelector('#print-photo-fields');if(photoBox)photoBox.innerHTML=prints.map((p,i)=>'<label>'+esc(p)+'<input type="file" accept="image/png,image/jpeg,image/webp" data-print-image="'+esc(p)+'"></label>').join('');box.innerHTML=prints.length&&sizes.length?'<table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr><th style="text-align:left;padding:8px">Estampa / tamanho</th>'+sizes.map(s=>'<th style="padding:8px">'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+prints.map((p,i)=>'<tr><th style="text-align:left;padding:8px">'+esc(p)+'</th>'+sizes.map((s,j)=>'<td style="padding:5px"><input aria-label="Quantidade '+esc(p)+' '+esc(s)+'" type="number" min="0" step="1" value="0" data-stock-print="'+esc(p)+'" data-stock-size="'+esc(s)+'" style="width:76px;padding:8px;border:1px solid #e6cbd6;border-radius:8px"></td>').join('')+'</tr>').join('')+'</tbody></table>':'<p>Informe ao menos uma estampa e um tamanho.</p>';}
document.querySelector('#product-form').elements.prints.addEventListener('input',renderStockMatrix);document.querySelector('#product-form').elements.sizes.addEventListener('input',renderStockMatrix);renderStockMatrix();
document.querySelector('#product-form').onsubmit=async e=>{
 e.preventDefault();if(!admin)return alert('Acesso negado.');const f=new FormData(e.currentTarget),name=String(f.get('name')).trim();
 let p,error;
 if(editingProduct){
  const r=await supabase.from('products').update({name,category:f.get('category'),model:f.get('model'),fabric:f.get('fabric')||null,description:String(f.get('description')||'').trim()||null}).eq('id',editingProduct.id).select().single();p=r.data;error=r.error;
 }else{
  const r=await supabase.from('products').insert({name,slug:slug(name)+'-'+Date.now().toString(36),category:f.get('category'),model:f.get('model'),fabric:f.get('fabric')||null,description:String(f.get('description')||'').trim()||null,is_active:true}).select().single();p=r.data;error=r.error;
 }
 if(error)return alert(error.message);
 const stockInputs=[...document.querySelectorAll('#stock-matrix [data-stock-print]')];
 const variants=stockInputs.map(input=>({product_id:p.id,size:input.dataset.stockSize,print_name:input.dataset.stockPrint,retail_price:Number(f.get('retail')),wholesale_price:Number(f.get('wholesale')),stock_quantity:Math.max(0,Math.floor(Number(input.value)||0))}));
 if(!variants.length)return alert('Informe as estampas e os tamanhos.');
 if(editingProduct){const del=await supabase.from('product_variants').delete().eq('product_id',p.id);if(del.error)return alert('Erro ao atualizar variações: '+del.error.message);}
 const vr=await supabase.from('product_variants').insert(variants);if(vr.error)return alert('Produto salvo; erro nas variações: '+vr.error.message);
 const file=f.get('image');if(file?.size){
  const ext=(file.name.split('.').pop()||'jpg').toLowerCase(),path=p.id+'/'+crypto.randomUUID()+'.'+ext;
  const up=await supabase.storage.from('product-images').upload(path,file,{cacheControl:'3600',upsert:false});
  if(up.error){alert('Erro ao enviar a foto principal: '+up.error.message);return}
  const clear=await supabase.from('product_images').update({is_primary:false}).eq('product_id',p.id);
  if(clear.error){alert('A foto foi enviada, mas não foi possível atualizar a foto principal: '+clear.error.message);return}
  const im=await supabase.from('product_images').insert({product_id:p.id,storage_path:path,alt_text:name,is_primary:true});
  if(im.error){alert('Erro ao salvar a nova foto principal: '+im.error.message);return}
}const printFiles=[...document.querySelectorAll('[data-print-image]')];for(const input of printFiles){const photo=input.files?.[0];if(!photo)continue;const ext=photo.name.split('.').pop().toLowerCase(),path=p.id+'/prints/'+crypto.randomUUID()+'.'+ext;const up=await supabase.storage.from('product-images').upload(path,photo);if(up.error){alert('Erro na foto '+input.dataset.printImage+': '+up.error.message);continue}const im=await supabase.from('product_images').insert({product_id:p.id,storage_path:path,alt_text:input.dataset.printImage,print_name:input.dataset.printImage,is_primary:false});if(im.error)alert('Erro ao associar foto da '+input.dataset.printImage+': '+im.error.message)}
 alert(editingProduct?'Produto atualizado com sucesso!':'Produto cadastrado!');cancelEdit();await loadAdmin();await loadProducts();
};

/* Fluxo de recuperação de senha do administrador */
const recovery=document.createElement('section');
recovery.className='admin-panel';
recovery.style.zIndex='60';
recovery.innerHTML=`<div class="admin-wrap"><div class="admin-top"><div><span class="eyebrow">SEGURANÇA DA CONTA</span><h2>Crie sua nova senha</h2><p>Defina uma senha nova para acessar a administração da PIJAMANDO.</p></div></div><div class="admin-card"><form id="recovery-form"><div class="admin-grid"><label>Nova senha<input name="password" type="password" minlength="8" autocomplete="new-password" required></label><label>Confirme a nova senha<input name="confirm" type="password" minlength="8" autocomplete="new-password" required></label></div><p><button class="admin-action">Salvar nova senha</button></p><p id="recovery-message" role="status"></p></form></div></div>`;
document.body.append(recovery);
document.querySelector('#recovery-form').onsubmit=async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget),password=String(f.get('password')),confirm=String(f.get('confirm')),msg=document.querySelector('#recovery-message');
 if(password.length<8){msg.textContent='A senha precisa ter pelo menos 8 caracteres.';return}
 if(password!==confirm){msg.textContent='As senhas não são iguais.';return}
 const {error}=await supabase.auth.updateUser({password});
 if(error){msg.textContent='Não foi possível atualizar: '+error.message;return}
 msg.textContent='Senha alterada com sucesso! Agora você pode entrar na Área da loja.';
 e.currentTarget.reset();
 setTimeout(()=>{recovery.classList.remove('open');panel.classList.add('open');refreshAuth()},1400);
};
function showRecovery(){recovery.classList.add('open');panel.classList.remove('open')}
const originalAuthListener=supabase.auth.onAuthStateChange((event)=>{
 if(event==='PASSWORD_RECOVERY')showRecovery();
 if(panel.classList.contains('open'))setTimeout(refreshAuth,0);
});
if(location.hash.includes('type=recovery'))setTimeout(showRecovery,500);

loadProducts();renderCart();
