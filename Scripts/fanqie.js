/**
 * Fanqie Novel (番茄小说) Response Purifier & MITM Diagnostic Probe
 * Compatible with Shadowrocket / Surge / Loon http-response scripts.
 *
 * Arguments (passed via #!arguments in Modules/fanqie.module):
 *  - blockShortDramaTab  (boolean, default true)  : Hide bottom "短剧" tab
 *  - blockFloatWindow    (boolean, default true)  : Hide floating "继续观看" mini-window
 *  - blockTopVideoTabs   (boolean, default true)  : Hide top "看剧" / "视频" channel tabs
 *  - blockShortDramaRank (boolean, default true)  : Hide "短剧榜" ranking tab
 *  - blockListenTab      (boolean, default false) : Hide top "听书" channel tab
 *  - blockAds            (boolean, default true)  : Strip splash / reading / feed ads
 *  - blockWelfare        (boolean, default true)  : Strip welfare / coin / activity popups & pendants
 *  - blockRecommend      (boolean, default true)  : Strip bookshelf / profile recs & e-commerce / live cards
 *  - debug               (boolean, default false) : Log matched endpoints & candidate JSON paths
 */

(function () {
  "use strict";

  const DEFAULTS = {
    blockShortDramaTab: true,
    blockFloatWindow: true,
    blockTopVideoTabs: true,
    blockShortDramaRank: true,
    blockListenTab: false,
    blockAds: true,
    blockWelfare: true,
    blockRecommend: true,
    debug: false,
  };

  function toBool(val, fallback) {
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val !== 0;
    if (typeof val === "string") {
      const s = val.trim().toLowerCase();
      if (!s || s.indexOf("{{{") !== -1) return fallback;
      if (s === "true" || s === "1" || s === "yes" || s === "on") return true;
      if (s === "false" || s === "0" || s === "no" || s === "off") return false;
    }
    return fallback;
  }

  function parseArguments() {
    const cfg = Object.assign({}, DEFAULTS);
    if (typeof $argument === "undefined" || $argument === null || $argument === "") {
      return cfg;
    }

    let raw = $argument;
    let parsed = null;

    if (typeof raw === "object") {
      parsed = raw;
    } else if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        try {
          parsed = JSON.parse(trimmed);
        } catch (_) {
          parsed = null;
        }
      }
      if (!parsed) {
        parsed = {};
        const pairs = trimmed.split(/[&,]/);
        for (let i = 0; i < pairs.length; i++) {
          const item = pairs[i].trim();
          if (!item) continue;
          const eqIdx = item.indexOf("=");
          const sepIdx = eqIdx !== -1 ? eqIdx : item.indexOf(":");
          if (sepIdx === -1) continue;
          const k = item.slice(0, sepIdx).trim();
          const v = item.slice(sepIdx + 1).trim();
          if (k) parsed[k] = v;
        }
      }
    }

    if (parsed && typeof parsed === "object") {
      const keys = Object.keys(DEFAULTS);
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (Object.prototype.hasOwnProperty.call(parsed, key)) {
          cfg[key] = toBool(parsed[key], DEFAULTS[key]);
        }
      }
    }

    return cfg;
  }

  function getHeader(headers, name) {
    if (!headers || typeof headers !== "object") return "";
    const target = name.toLowerCase();
    const keys = Object.keys(headers);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === target) {
        return String(headers[keys[i]] || "");
      }
    }
    return "";
  }

  function sanitizeUrl(url) {
    if (!url || typeof url !== "string") return "";
    const qIdx = url.indexOf("?");
    return qIdx === -1 ? url : url.slice(0, qIdx);
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  // Protect core novel book / chapter objects from accidental UI filtering
  function looksLikeNovelBook(obj) {
    if (!isPlainObject(obj)) return false;
    return Boolean(
      obj.book_id ||
        obj.bookId ||
        obj.chapter_id ||
        obj.chapterId ||
        obj.item_content ||
        obj.book_name ||
        obj.author
    );
  }

  function getItemTitle(obj) {
    if (!isPlainObject(obj)) return "";
    const fields = [
      "name",
      "title",
      "tab_name",
      "tabName",
      "tab_title",
      "tabTitle",
      "channel_name",
      "channelName",
      "rank_name",
      "rankName",
      "label",
      "text",
      "show_name",
      "display_name",
      "cell_name",
    ];
    for (let i = 0; i < fields.length; i++) {
      const val = obj[fields[i]];
      if (typeof val === "string" && val.trim()) {
        return val.trim();
      }
    }
    return "";
  }

  function getItemSchemaOrUrl(obj) {
    if (!isPlainObject(obj)) return "";
    const fields = [
      "schema",
      "scheme",
      "schema_url",
      "jump_url",
      "target_url",
      "action_url",
      "open_url",
      "url",
      "link",
    ];
    for (let i = 0; i < fields.length; i++) {
      const val = obj[fields[i]];
      if (typeof val === "string" && val.trim()) {
        return val.trim().toLowerCase();
      }
    }
    return "";
  }

  function getItemKeyHint(obj) {
    if (!isPlainObject(obj)) return "";
    const fields = ["tab_key", "tabKey", "key", "tab_type", "tabType", "biz_type", "channel_type", "id", "tag"];
    const parts = [];
    for (let i = 0; i < fields.length; i++) {
      const val = obj[fields[i]];
      if (typeof val === "string" && val.trim()) {
        parts.push(val.trim().toLowerCase());
      }
    }
    return parts.join("|");
  }

  const BOTTOM_ONLY_CONTAINERS = /bottom|tab_bar|tabbar|main_tab|nav_tab/i;
  const BOTTOM_TAB_CONTAINERS = /bottom|tab_bar|tabbar|main_tab|nav_tab|tab_list|tabs|tab_info/i;
  const TOP_TAB_CONTAINERS = /channel|top_tab|sub_tab|category|tab_list|tabs|bookstore|mall_tab|page_tab/i;
  const RANK_TAB_CONTAINERS = /rank|board|billboard|list_tab|tab/i;

  const FLOAT_WINDOW_KEYS = /^(float_?window|floating_?window|continue_?watch|continue_?play|mini_?window|playlet_?float|drama_?float|video_?float|short_?drama_?float|resume_?watch|pip_?card|recent_?play_?float|watch_?float)/i;
  const AD_OBJECT_KEYS = /^(splash_?ad|splash_?list|splash_?config|ad_?list|ad_?info|ad_?data|ad_?config|banner_?ads?|read_?ad|chapter_?ad|feed_?ad|insert_?ad|bottom_?ad|ad_?slots?|commercial_?ad)/i;
  const WELFARE_KEYS = /^(welfare|coin_?float|gold_?float|red_?packet|activity_?popup|popup_?list|pop_?window|dialog_?list|float_?ball|luckycat|incentive_?float|pendant_?list|pendant_?info|task_?float|bonus_?float)/i;
  const RECOMMEND_KEYS = /^(ecom_?card|shop_?card|mall_?entry|live_?card|webcast_?card|marketing_?cards?|shelf_?recommend|bookshelf_?recommend|mine_?recommend|profile_?recommend|commerce_?info|live_?info)/i;

  const READING_CONTENT_PATH_RE = /\/(reader|content|chapter|multi-detail|directory|catalog)\b/i;
  const SHELF_OR_MINE_PATH_RE = /(shelf|bookshelf|mine|profile|user_center|my_page|account)/i;
  const AD_PATH_RE = /(\/ad\/|\/ads\/|splash|advert|commercial)/i;

  function shouldFilterTabItem(item, containerKey, cfg) {
    if (!isPlainObject(item) || looksLikeNovelBook(item)) return null;
    const title = getItemTitle(item);
    const hint = getItemKeyHint(item);
    const schema = getItemSchemaOrUrl(item);

    if (cfg.blockShortDramaRank) {
      if (title === "短剧榜" || (title.indexOf("短剧") !== -1 && title.indexOf("榜") !== -1)) {
        if (!containerKey || RANK_TAB_CONTAINERS.test(containerKey)) {
          return "blockShortDramaRank";
        }
      }
    }

    if (cfg.blockShortDramaTab) {
      const isShortDramaTitle = title === "短剧" || title === "短剧场";
      const isShortDramaHint = /(short_?drama|playlet|theater|series_?tab|drama_?tab)/.test(hint) ||
        /(short_?drama|playlet|theater)/.test(schema);
      if (
        (isShortDramaTitle || isShortDramaHint) &&
        (!containerKey || BOTTOM_TAB_CONTAINERS.test(containerKey))
      ) {
        return "blockShortDramaTab";
      }
    }

    if (cfg.blockTopVideoTabs) {
      if (title === "看剧" || title === "视频") {
        if (
          (!containerKey || TOP_TAB_CONTAINERS.test(containerKey)) &&
          (!containerKey || !BOTTOM_ONLY_CONTAINERS.test(containerKey))
        ) {
          return "blockTopVideoTabs";
        }
      }
    }

    if (cfg.blockListenTab) {
      if (title === "听书" || title === "有声") {
        if (!containerKey || TOP_TAB_CONTAINERS.test(containerKey) || BOTTOM_TAB_CONTAINERS.test(containerKey)) {
          return "blockListenTab";
        }
      }
    }

    return null;
  }

  function isFloatContinueWatchItem(item) {
    if (!isPlainObject(item) || looksLikeNovelBook(item)) return false;
    const title = getItemTitle(item);
    if (title === "继续观看" || title.indexOf("继续观看") !== -1) return true;
    const keys = Object.keys(item);
    for (let i = 0; i < keys.length; i++) {
      const v = item[keys[i]];
      if (typeof v === "string" && v.indexOf("继续观看") !== -1) {
        return true;
      }
    }
    return false;
  }

  function isExplicitAdItem(item) {
    if (!isPlainObject(item)) return false;
    if (item.is_ad === true || item.is_ad === 1 || item.isAd === true || item.isAd === 1) {
      return true;
    }
    if (!looksLikeNovelBook(item) && (item.ad_id || item.adId || item.creative_id || item.rit_id)) {
      return true;
    }
    return false;
  }

  function isEcomOrLiveCard(item) {
    if (!isPlainObject(item) || looksLikeNovelBook(item)) return false;
    const schema = getItemSchemaOrUrl(item);
    const hint = getItemKeyHint(item);
    if (/(webcast|live_room|ecom|ec_goods|mall_home|douyin_shop)/.test(schema)) {
      return true;
    }
    if (/(webcast|live_card|ecom|mall_card)/.test(hint)) {
      return true;
    }
    return false;
  }

  function purifyNode(node, parentKey, depth, pathStr, cfg, actions) {
    if (depth > 8 || node === null || typeof node !== "object") return;

    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        const item = node[i];
        if (!isPlainObject(item)) {
          purifyNode(item, parentKey, depth + 1, pathStr, cfg, actions);
          continue;
        }

        const tabReason = shouldFilterTabItem(item, parentKey, cfg);
        if (tabReason) {
          node.splice(i, 1);
          actions.add(tabReason);
          continue;
        }

        if (cfg.blockFloatWindow && isFloatContinueWatchItem(item)) {
          node.splice(i, 1);
          actions.add("blockFloatWindow");
          continue;
        }

        if (cfg.blockAds && isExplicitAdItem(item)) {
          node.splice(i, 1);
          actions.add("blockAds");
          continue;
        }

        if (cfg.blockRecommend && isEcomOrLiveCard(item)) {
          node.splice(i, 1);
          actions.add("blockRecommend");
          continue;
        }

        purifyNode(item, parentKey, depth + 1, pathStr, cfg, actions);
      }
      return;
    }

    const keys = Object.keys(node);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = node[k];
      if (v === null || typeof v !== "object") continue;

      if (cfg.blockFloatWindow && (FLOAT_WINDOW_KEYS.test(k) || isFloatContinueWatchItem(v))) {
        node[k] = Array.isArray(v) ? [] : null;
        actions.add("blockFloatWindow");
        continue;
      }

      if (cfg.blockAds && AD_OBJECT_KEYS.test(k)) {
        node[k] = Array.isArray(v) ? [] : null;
        actions.add("blockAds");
        continue;
      }

      if (cfg.blockWelfare && WELFARE_KEYS.test(k)) {
        node[k] = Array.isArray(v) ? [] : null;
        actions.add("blockWelfare");
        continue;
      }

      if (
        cfg.blockRecommend &&
        (RECOMMEND_KEYS.test(k) ||
          (SHELF_OR_MINE_PATH_RE.test(pathStr) && /^(recommend|rec_list|feed_list|guess_like)/i.test(k)))
      ) {
        node[k] = Array.isArray(v) ? [] : null;
        actions.add("blockRecommend");
        continue;
      }

      purifyNode(v, k, depth + 1, pathStr, cfg, actions);
    }
  }

  // Diagnostic scanner for debug=true: collects exact JSON dot-paths of UI/ad keywords
  const PROBE_TEXT_RE = /(短剧榜|继续观看|短剧|看剧|视频|听书|书城|书架|我的|广告|福利|金币|直播|商城)/;
  const PROBE_KEY_RE = /(tab|float|pendant|drama|playlet|series|video|rank|splash|ad_|ads|welfare|coin|popup|ecom|webcast|live|recommend)/i;

  function scanDebugHints(root, maxHits) {
    const hits = [];
    const stack = [{ node: root, path: "$", depth: 0 }];
    let visited = 0;
    const MAX_VISITED = 2500;

    while (stack.length > 0 && hits.length < maxHits && visited < MAX_VISITED) {
      const curr = stack.pop();
      visited++;
      const node = curr.node;

      if (typeof node === "string") {
        if (node.length <= 40 && PROBE_TEXT_RE.test(node)) {
          hits.push(curr.path + '="' + node.replace(/\s+/g, " ") + '"');
        }
        continue;
      }

      if (!node || typeof node !== "object" || curr.depth >= 6) continue;

      if (Array.isArray(node)) {
        const limit = Math.min(node.length, 20);
        for (let i = limit - 1; i >= 0; i--) {
          stack.push({ node: node[i], path: curr.path + "[" + i + "]", depth: curr.depth + 1 });
        }
      } else {
        const keys = Object.keys(node);
        for (let i = keys.length - 1; i >= 0; i--) {
          const k = keys[i];
          const childPath = curr.path + "." + k;
          if (PROBE_KEY_RE.test(k) && hits.length < maxHits) {
            const v = node[k];
            const summary = Array.isArray(v)
              ? "Array(" + v.length + ")"
              : isPlainObject(v)
              ? "Obj(" + Object.keys(v).slice(0, 5).join(",") + ")"
              : typeof v;
            hits.push(childPath + "<" + summary + ">");
          }
          stack.push({ node: node[k], path: childPath, depth: curr.depth + 1 });
        }
      }
    }

    return hits;
  }

  function main() {
    if (typeof $response === "undefined" || !$response) {
      return $done({});
    }

    const cfg = parseArguments();
    const url = typeof $request !== "undefined" && $request && $request.url ? $request.url : "";
    const cleanUrl = sanitizeUrl(url);
    const body = $response.body;
    const status = $response.status || $response.statusCode || "";
    const contentType = getHeader($response.headers, "content-type");

    if (typeof body !== "string" || !body.length) {
      if (cfg.debug) {
        console.log("[FQ-DEBUG] " + status + " " + cleanUrl + " | empty/non-string body | ct=" + contentType);
      }
      return $done({});
    }

    const trimmed = body.trimStart ? body.trimStart() : body.replace(/^\s+/, "");
    const looksJson = trimmed.startsWith("{") || trimmed.startsWith("[");

    if (!looksJson) {
      if (cfg.debug) {
        const preview = trimmed.slice(0, 32).replace(/[^\x20-\x7e]/g, ".");
        console.log(
          "[FQ-DEBUG] " +
            status +
            " " +
            cleanUrl +
            " | non-JSON | ct=" +
            contentType +
            " | len=" +
            body.length +
            ' | head="' +
            preview +
            '"'
        );
      }
      return $done({});
    }

    let obj;
    try {
      obj = JSON.parse(body);
    } catch (err) {
      if (cfg.debug) {
        console.log("[FQ-DEBUG] " + status + " " + cleanUrl + " | JSON.parse error: " + err.message);
      }
      return $done({});
    }

    let debugHits = null;
    if (cfg.debug) {
      debugHits = scanDebugHints(obj, 15);
    }

    const actions = new Set();
    const isReadingContent = READING_CONTENT_PATH_RE.test(cleanUrl);

    if (cfg.blockAds && AD_PATH_RE.test(cleanUrl) && isPlainObject(obj)) {
      if (Array.isArray(obj.data)) {
        obj.data = [];
        actions.add("blockAds:path");
      } else if (isPlainObject(obj.data)) {
        purifyNode(obj.data, "data", 0, cleanUrl, cfg, actions);
      }
    } else if (!isReadingContent) {
      purifyNode(obj, "", 0, cleanUrl, cfg, actions);
    } else if (cfg.blockAds && isPlainObject(obj)) {
      // On chapter/reading endpoints, only strip explicitly named ad fields
      const adOnlyCfg = Object.assign({}, cfg, {
        blockShortDramaTab: false,
        blockFloatWindow: false,
        blockTopVideoTabs: false,
        blockShortDramaRank: false,
        blockListenTab: false,
        blockWelfare: false,
        blockRecommend: false,
      });
      purifyNode(obj, "", 0, cleanUrl, adOnlyCfg, actions);
    }

    if (cfg.debug) {
      const topKeys = isPlainObject(obj) ? Object.keys(obj).slice(0, 10).join(",") : "Array(" + obj.length + ")";
      const dataKeys =
        isPlainObject(obj) && isPlainObject(obj.data)
          ? " | dataKeys=[" + Object.keys(obj.data).slice(0, 10).join(",") + "]"
          : "";
      const modStr = actions.size > 0 ? " | modified=[" + Array.from(actions).join(",") + "]" : "";
      const hitStr = debugHits && debugHits.length > 0 ? " | hits=" + JSON.stringify(debugHits) : "";
      console.log(
        "[FQ-DEBUG] " +
          status +
          " " +
          cleanUrl +
          " | len=" +
          body.length +
          " | keys=[" +
          topKeys +
          "]" +
          dataKeys +
          modStr +
          hitStr
      );
    }

    if (actions.size > 0) {
      return $done({ body: JSON.stringify(obj) });
    }

    return $done({});
  }

  main();
})();
