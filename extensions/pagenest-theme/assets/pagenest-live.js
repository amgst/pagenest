// PageNest app embed: brings product sections on PageNest pages up to date as the page loads.
// Published pages carry prices and stock from the moment they were published, in the shop's
// currency; this swaps in the current price, in the shopper's currency, and current stock.
(function () {
  var tiles = document.querySelectorAll("[data-pagenest] [data-pn-product]");
  if (!tiles.length || !window.fetch) return;

  var shopify = window.Shopify || {};
  var currency = shopify.currency && shopify.currency.active;
  var root = (shopify.routes && shopify.routes.root) || "/";
  var locale = document.documentElement.lang || undefined;

  function money(cents) {
    var amount = cents / 100;
    if (!currency) return null;
    try {
      return new Intl.NumberFormat(locale, { style: "currency", currency: currency }).format(amount);
    } catch (e) {
      return amount.toFixed(2) + " " + currency;
    }
  }

  function update(tile, product) {
    var variants = product.variants || [];
    var variant = variants.filter(function (v) { return v.available; })[0] || variants[0];
    if (!variant) return;
    var price = tile.querySelector("[data-pn-price]");
    var compare = tile.querySelector("[data-pn-compare]");
    var onSale = variant.compare_at_price > variant.price;
    var priceText = money(variant.price);
    if (price && priceText) {
      price.textContent = priceText;
      price.style.color = onSale ? price.getAttribute("data-pn-sale-color") || "" : "inherit";
      price.style.fontWeight = onSale ? "600" : "400";
    }
    if (compare && priceText) {
      if (onSale) compare.textContent = money(variant.compare_at_price);
      compare.hidden = !onSale;
    }
    var id = tile.querySelector("input[name=id]");
    if (id) id.value = variant.id;
    var button = tile.querySelector("button[type=submit]");
    if (button) {
      button.disabled = !variant.available;
      button.style.opacity = variant.available ? "1" : "0.5";
      button.style.cursor = variant.available ? "pointer" : "not-allowed";
      button.textContent = variant.available ? button.getAttribute("data-pn-label") : button.getAttribute("data-pn-sold-out");
    }
  }

  var byHandle = {};
  for (var i = 0; i < tiles.length; i++) {
    var handle = tiles[i].getAttribute("data-pn-product");
    if (handle) (byHandle[handle] = byHandle[handle] || []).push(tiles[i]);
  }

  Object.keys(byHandle).slice(0, 48).forEach(function (handle) {
    fetch(root + "products/" + encodeURIComponent(handle) + ".js", { credentials: "same-origin" })
      .then(function (r) {
        if (r.status === 404) {
          // Deleted or no longer sold on this store or market.
          byHandle[handle].forEach(function (t) { t.style.display = "none"; });
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(function (product) {
        if (product) byHandle[handle].forEach(function (t) { update(t, product); });
      })
      .catch(function () {});
  });
})();
