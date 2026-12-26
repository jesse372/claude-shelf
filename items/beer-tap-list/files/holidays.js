/* Holiday screens that put themselves on for the day (Jesse 2026-12-25/26). Shared by the board and the app so they
   always agree. A screen counts only once all its art is built; whatever style is picked in the app ON the day wins. */
(function(g){
  "use strict";
  function easter(y){            /* Easter Sunday, [month, day] */
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), k = Math.floor((b - f + 1) / 3),
        h = (19 * a + b - d - k + 15) % 30, i = c >> 2, j = c % 4, l = (32 + 2 * e + 2 * i - h - j) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return [Math.floor(n / 31), n % 31 + 1];
  }
  /* {id, day:"YYYY-MM-DD"} for the given local time, or null */
  function today(now){
    var n = now || new Date(), y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate(), e = easter(y), W = g.BEER_WORLDS || {};
    var id = m === 4 && d === 25 ? "dawn" : m === 12 && d === 25 ? "xmas" : m === 1 && d === 26 ? "straya" : m === e[0] && d === e[1] ? "easter" : "";
    if(!id || !W[id] || !W[id].ready) return null;
    return { id: id, day: y + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d };
  }
  /* the holiday screen that should be showing with this tap list, or "" */
  function auto(data, now){
    var t = today(now); if(!t) return "";
    return data && (data.xmasAuto === false || data.tvStylePicked === t.day) ? "" : t.id;
  }
  g.Holidays = { today: today, auto: auto, easter: easter };
})(this);
