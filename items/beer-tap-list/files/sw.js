/* Tap List app: phone alerts. Pushes arrive empty; the message comes from the service. */
var API = "https://ontap-publish.madlad-taps.workers.dev";
self.addEventListener("install", function(){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener("push", function(e){
  e.waitUntil(fetch(API + "/push/latest", { cache: "no-store" }).then(function(r){ return r.json(); })
    .catch(function(){ return { title: "Tap List", body: "" }; })
    .then(function(n){
      return self.registration.showNotification(n.title || "Tap List", {
        body: n.body || "", icon: "apple-touch-icon.png", badge: "apple-touch-icon.png", tag: "taplist-" + (n.t || Date.now()), data: { url: "edit.html" }
      });
    }));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "edit.html";
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(function(cs){
    for(var i = 0; i < cs.length; i++) if("focus" in cs[i]) return cs[i].focus();
    return self.clients.openWindow(url);
  }));
});
