(() => {
  let cartLines = [];
  try { cartLines = JSON.parse(localStorage.getItem("orvana-cart") || "[]"); } catch {}
  const $ = (s) => document.querySelector(s);
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  if (!Array.isArray(cartLines)) cartLines = [];
  const modalStyle = `
    .orv-overlay{position:fixed;inset:0;z-index:1000;background:#25251f99;display:none;place-items:center;padding:14px}
    .orv-overlay.open{display:grid}.orv-dialog{width:min(650px,100%);max-height:92vh;overflow:auto;background:#fffaf6;border-radius:18px;padding:25px;position:relative;box-shadow:0 25px 80px #17130f44}
    .orv-dialog h2{margin:0 0 14px;font-size:22px}.orv-close{position:absolute;top:12px;left:12px;border:0;border-radius:50%;width:34px;height:34px;background:#f0eafa;font-size:22px;cursor:pointer}
    .orv-line{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #e9dfd5;font-size:13px}
    .orv-line button{border:0;border-radius:20px;padding:5px 10px;background:#f0eafa;color:#725b91;cursor:pointer}
    .orv-fields{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:14px 0}
    .orv-fields input,.orv-fields textarea{min-width:0;width:100%;padding:11px;border:1px solid #e9dfd5;border-radius:9px;background:white;font:inherit;font-size:12px}
    .orv-fields textarea{grid-column:1/-1;min-height:75px}.orv-submit{width:100%;border:0;border-radius:25px;padding:12px;background:#263b2f;color:white;font:700 14px Cairo;cursor:pointer}
    .orv-note{font-size:12px;color:#725b91;background:#f0eafa;border-radius:9px;padding:10px;margin:12px 0}
    @media(max-width:560px){.orv-dialog{padding:22px 16px}.orv-fields{grid-template-columns:1fr}.orv-fields textarea{grid-column:auto}}
  `;
  const style = document.createElement("style"); style.textContent = modalStyle; document.head.appendChild(style);
  const overlay = (id, title, body) => {
    let node = document.getElementById(id);
    if (!node) {
      node = document.createElement("div"); node.id = id; node.className = "orv-overlay";
      node.innerHTML = '<section class="orv-dialog" dir="rtl"><button class="orv-close" type="button" aria-label="إغلاق">×</button><h2>' + title + '</h2>' + body + '</section>';
      node.addEventListener("click", e => { if (e.target === node || e.target.closest(".orv-close")) node.classList.remove("open"); });
      document.body.appendChild(node);
    }
    return node;
  };
  const cartModal = overlay("orvCart", "سلة مشترياتك", '<div id="orvCartRows"></div><form id="orvCheckout"><h3>بيانات التوصيل</h3><div class="orv-fields"><input name="name" required placeholder="الاسم بالكامل"><input name="phone" required placeholder="رقم الموبايل"><input name="email" type="email" placeholder="البريد الإلكتروني (اختياري)"><input name="city" required placeholder="المحافظة / المدينة"><input name="landmark" placeholder="علامة مميزة"><textarea name="details" required placeholder="العنوان بالتفصيل"></textarea></div><p class="orv-note">الدفع عند الاستلام · رسوم الشحن 50 جنيه</p><button class="orv-submit">تأكيد الطلب عند الاستلام</button></form>');
  const appModal = overlay("orvBrandApply", "انضم إلى ORVANA", '<p>قدّم بيانات البراند وسيقوم فريق ORVANA بمراجعة الطلب.</p><form id="orvBrandForm"><div class="orv-fields"><input name="brand_name" required placeholder="اسم البراند"><input name="contact_name" required placeholder="اسم مسؤول التواصل"><input name="email" required type="email" placeholder="البريد الإلكتروني"><input name="phone" required placeholder="رقم الموبايل"><input name="website" type="url" placeholder="موقع البراند (اختياري)"><textarea name="notes" placeholder="معلومات إضافية"></textarea></div><button class="orv-submit">إرسال طلب الانضمام</button><p class="orv-note" id="orvApplyStatus" hidden></p></form>');
  function persist() {
    localStorage.setItem("orvana-cart", JSON.stringify(cartLines));
    const count = cartLines.reduce((n, x) => n + x.quantity, 0);
    const badge = $("#cartCount"); if (badge) badge.textContent = count;
  }
  function renderCart() {
    const rows = $("#orvCartRows");
    const form = $("#orvCheckout");
    const visible = cartLines.map((line, index) => ({line, index, product: products.find(x => String(x.id) === String(line.id))})).filter(x => x.product);
    if (!visible.length) {
      rows.innerHTML = '<p class="orv-note">السلة فارغة حالياً. اختار المنتجات اللي تعجبك.</p>';
      form.hidden = true;
      return;
    }
    form.hidden = false;
    let total = 0;
    rows.innerHTML = visible.map(({line, index, product}) => {
      const price = Number(product.price) || 0;
      const quantity = Math.max(1, Math.min(10, Number(line.quantity) || 1));
      total += price * quantity;
      return '<div class="orv-line"><span>' + safe(product.name) + ' · ' + safe(product.brand) +
        '<br><small>المقاس: ' + safe(line.size || "—") + ' · اللون: ' + safe(line.color || "—") + '</small>' +
        '<br><b>' + price.toLocaleString("en-US") + ' EGP</b></span><span>' +
        '<button type="button" data-qty="-1" data-line="' + index + '">−</button> ' + quantity +
        ' <button type="button" data-qty="1" data-line="' + index + '">+</button> ' +
        '<button type="button" data-remove="' + index + '">حذف</button></span></div>';
    }).join("");
    rows.innerHTML += '<div class="orv-line"><b>الإجمالي قبل الشحن</b><b>' + total.toLocaleString("en-US") + ' EGP</b></div>';
  }
  window.addCart = (id) => {
    const p = products.find(x => String(x.id) === String(id ?? current?.id));
    if (!p) return;
    const size = current?.selectedSize || (Array.isArray(p.sizes) && p.sizes[0]) || "M";
    const color = current?.selectedColor || (Array.isArray(p.colors) && p.colors[0]) || "";
    const line = cartLines.find(x => String(x.id) === String(p.id) && String(x.size || "") === String(size) && String(x.color || "") === String(color));
    if (line) {
      if (Number(line.quantity) >= 10) {
        if (typeof toast === "function") toast("الحد الأقصى 10 قطع من نفس المقاس واللون.");
        return;
      }
      line.quantity = Number(line.quantity || 0) + 1;
    } else {
      cartLines.push({id:p.id, quantity:1, size, color});
    }
    persist();
    if (typeof toast === "function") toast("تمت إضافة المنتج إلى السلة");
  };
  window.syncCartToCatalog = () => {
    const valid = new Set(products.map(product => String(product.id)));
    cartLines = cartLines.filter(line => valid.has(String(line.id)) && Number(line.quantity) > 0)
      .map(line => ({...line, quantity:Math.min(10, Math.max(1, Math.floor(Number(line.quantity) || 1)))}));
    persist();
  };
  window.showCart = () => { renderCart(); cartModal.classList.add("open"); };
  window.openBrandApplication = () => { location.href = "vendor.html"; };
  document.addEventListener("click", e => {
    const qty = e.target.closest("[data-qty]"), remove = e.target.closest("[data-remove]");
    if (qty) {
      const index = Number(qty.dataset.line);
      const line = Number.isInteger(index) ? cartLines[index] : null;
      if (line) {
        const next = Number(line.quantity || 1) + Number(qty.dataset.qty);
        if (next > 10) {
          if (typeof toast === "function") toast("الحد الأقصى 10 قطع من نفس المقاس واللون.");
        } else if (next <= 0) {
          cartLines.splice(index, 1);
        } else {
          line.quantity = next;
        }
        persist();
        renderCart();
      }
    }
    if (remove) {
      const index = Number(remove.dataset.remove);
      if (Number.isInteger(index) && index >= 0 && index < cartLines.length) {
        cartLines.splice(index, 1);
        persist();
        renderCart();
      }
    }
  });
  $("#orvCheckout").addEventListener("submit", async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const payload = {customer:{name:f.name,phone:f.phone,email:f.email},shipping_address:{city:f.city,details:f.details,landmark:f.landmark},items:cartLines.map(x=>({product_id:String(x.id),quantity:x.quantity,selected_size:x.size,selected_color:x.color}))};
    const btn=e.currentTarget.querySelector("button"); btn.disabled=true; btn.textContent="جارٍ تأكيد الطلب...";
    try {
      const r=await fetch("/api/orders",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const data=await r.json(); if(!r.ok)throw new Error(data.message||"تعذر إتمام الطلب");
      cartLines=[]; persist(); renderCart(); cartModal.classList.remove("open"); e.currentTarget.reset();
      if(typeof toast==="function")toast("تم تسجيل الطلب رقم "+data.order.order_number+" بنجاح");
    } catch(err) { if(typeof toast==="function")toast(err.message); }
    finally {btn.disabled=false;btn.textContent="تأكيد الطلب عند الاستلام";}
  });
  $("#orvBrandForm").addEventListener("submit", async e => {
    e.preventDefault(); const status=$("#orvApplyStatus"); status.hidden=false; status.textContent="جارٍ إرسال الطلب...";
    try {
      const r=await fetch("/api/brand-applications",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});
      const data=await r.json(); if(!r.ok)throw new Error(data.message||"تعذر إرسال الطلب");
      status.textContent=data.message; e.currentTarget.reset();
    } catch(err) {status.textContent=err.message;}
  });
  persist();
})();