import { escapeHtml } from './utils.js';
export function safeImage(value) {
 const s=String(value||'').trim();
 if (/^https:\/\/[^\s<>"']+$/i.test(s) || /^\.\/assets\/img\/[\w.\/-]+$/i.test(s) || /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
 return '';
}
export function productKind(item, exp={}) {
 const n=(item.name+' '+item.cat).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const rules=[['gift',/bone |kit austria|taca krug|acessorio/],['water',/\bagua\b/],['soda',/refrigerante|energetico|coca.cola|guarana|red bull/],['beer',/chopp|cerveja|\bipa\b/],['wine',/\bvinho\b/],['acai',/acai|vitamina/],['drink',/suco|caldo de cana|drink|gin|caipi|dose|spritz|vodka|cachaca|copao|jack|batidinha/],['hotdog',/dogao|hot dog/],['burger',/hamburg|bocao|x-tudo|x-bacon|mega monstro|sanduiche/],['pastel',/pastel/],['taco',/taco|burrito|trouxita/],['pizza',/pizza/],['pasta',/espaguete|penne|nhoque|fettuccine|yakisoba|massas/],['skewer',/espeto|medalhao/],['meat',/costela|picanha|chorizo|panceta|linguica|pernil|contrafile|torresmo|frango|tilapia|camarao|carne/],['fries',/batata|fritas|mandioca/],['soup',/caldo|feijoada/],['sweet',/doce|churros|cocada|palha italiana|nutella|sobremesa|algodao/],['snack',/bolinho|porcao/]];
 return rules.find(([,r])=>r.test(n))?.[0] || ({bebidas:'drink',doces:'sweet',lanches:'snack',carnes:'meat',tipica:'plate',lazer:'gift'}[exp.category]||'plate');
}
const PRODUCT_IMAGES = {
  "burger": "./assets/img/produtos/ilustracao-burger.svg",
  "fries": "./assets/img/produtos/ilustracao-fries.svg",
  "pastel": "./assets/img/produtos/ilustracao-pastel.svg",
  "taco": "./assets/img/produtos/ilustracao-taco.svg",
  "pasta": "./assets/img/produtos/ilustracao-pasta.svg",
  "meat": "./assets/img/produtos/ilustracao-meat.svg",
  "skewer": "./assets/img/produtos/ilustracao-skewer.svg",
  "drink": "./assets/img/produtos/ilustracao-drink.svg",
  "beer": "./assets/img/produtos/ilustracao-beer.svg",
  "water": "./assets/img/produtos/ilustracao-water.svg",
  "soda": "./assets/img/produtos/ilustracao-soda.svg",
  "acai": "./assets/img/produtos/ilustracao-acai.svg",
  "sweet": "./assets/img/produtos/ilustracao-sweet.svg",
  "soup": "./assets/img/produtos/ilustracao-soup.svg",
  "pizza": "./assets/img/produtos/ilustracao-pizza.svg",
  "hotdog": "./assets/img/produtos/ilustracao-hotdog.svg",
  "plate": "./assets/img/produtos/ilustracao-plate.svg",
  "snack": "./assets/img/produtos/ilustracao-snack.svg",
  "wine": "./assets/img/produtos/ilustracao-wine.svg",
  "gift": "./assets/img/produtos/ilustracao-gift.svg"
};
export function productImageFallback(item,exp) { return PRODUCT_IMAGES[productKind(item,exp)] || PRODUCT_IMAGES.plate; }
export function renderProductMedia(item,exp,{compact=false}={}) {
 const image=safeImage(item.image), fallback=productImageFallback(item,exp);
 return `<span class="product-media${compact?' product-media--compact':''}"><img src="${escapeHtml(image||fallback)}" data-product-fallback="${escapeHtml(fallback)}" alt="${image?escapeHtml(item.name):'Ilustração de referência'}" loading="lazy" decoding="async" />${compact?'':`<small>${image?'Imagem do produto':'Imagem ilustrativa'}</small>`}</span>`;
}
export function setupProductMedia(root=document) {
 root.addEventListener('error',e=>{const img=e.target;if(img?.dataset?.productFallback&&img.getAttribute('src')!==img.dataset.productFallback){img.src=img.dataset.productFallback;img.alt='Ilustração de referência';const label=img.parentElement.querySelector('small');if(label)label.textContent='Imagem ilustrativa';}},true);
}
