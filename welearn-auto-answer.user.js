// ==UserScript==
// @name         WE Learn 随行课堂 · 自动答题助手
// @namespace    local.welearn.autoanswer
// @version      1.3.1
// @description  读取 WE Learn 课件页面自带的答案（新版 data-solution 模板 + 旧版 AngularJS 整页 et-* 模板），自动填写选择题/判断题/填空题/排序题/下拉题/连线题，可选跳过录音题、自动提交与自动翻页。纯本地运行，不联网、不上传任何数据。
// @author       local
// @license      MIT
// @match        *://welearn.sflep.com/*
// @match        *://course.sflep.com/*
// @match        *://centercourseware.sflep.com/*
// @match        *://wetest.sflep.com/*
// @grant        none
// @run-at       document-idle
// 注意：这里不要写 @noframes，否则脚本不会注入课件 iframe
// ==/UserScript==

/*
 * 说明
 * ------------------------------------------------------------------
 * WE Learn 的课件（centercourseware.sflep.com 的 iframe）有两套模板：
 *
 * ① 新版模板（data-controltype）：
 *      选择题：<li data-solution="">  选项
 *      填空题：<input data-itemtype="input" data-solution="答案">
 *
 * ② 旧版 AngularJS 整页模板（新目标大学英语 视听说/读写 等）：
 *      <et-choice>  选项正确序号放在控制器 etChoice.key（0 基数组）
 *      <et-blank>   答案放在控制器 etBlank.key（可接受答案数组）
 *      <et-select> / <et-tof> / <et-sort> 同样从各自控制器取 key
 *      <et-matching> 连线题：控制器 etMatching，答案在 answers[左项]=[右项...]，
 *          标准答案在 keys，完成状态看 status.interaction.learner_response
 *          （格式 "0[.]2[,]1[.]0"），直接改数据不用模拟鼠标拉线
 *      提交按钮是 <et-button>Submit</et-button>，点击后会弹“确认提交？”框
 *      需再点“继续提交”（.ng-confirm-buttons button.btn-primary）
 *
 * ③ 录音类题（et-recorder / et-follow-me / et-talk / et-camera）：
 *      课件只在 WE Learn 手机 App 里启用录音（桌面端点麦克风会提示
 *      “请扫描右上方二维码至WE Learn APP完成此练习并提交”）。
 *      打开「跳过录音」后，脚本会在本地把这些互动直接标为“已完成”
 *      （record_count=1，不产生任何音频），让同一页的选择题/填空题
 *      可以连同提交一起在电脑上完成。
 *
 * 本脚本只读取页面自带的数据，在本地完成点击/填入，
 * 不发任何网络请求，也不上传题目内容。
 *
 * 两层分工：
 *   顶层壳页面（welearn / course / wetest.sflep.com）
 *       → 右下角状态徽标 + 响应 iframe 的翻页请求（NextSCO() / SelectSCO）
 *   课件 iframe（centercourseware.sflep.com）
 *       → 右侧悬浮面板：填题 / 高亮 / 提交 / 自动模式
 *
 * 仅供学习研究，请在遵守平台规则的前提下使用。
 * ------------------------------------------------------------------
 */

!function(){"use strict";var t=location.hostname||"";t.indexOf("centercourseware")>=0?function(){var e="1.3.1",n={autoFill:"wl_auto_fill",autoSubmit:"wl_auto_submit",autoNext:"wl_auto_next",skipRecord:"wl_skip_rec"},r="wl_interval_sec",i="wl_running",a="wl_idle_min",o="wl_idle_run",l={autoFill:"自动填答案",autoSubmit:"自动提交",autoNext:"自动翻页",skipRecord:"跳过录音题",idleLoop:"循环挂页",idle:"挂时长"};function c(t,e){try{var n=localStorage.getItem(t);return null===n?e:n}catch(t){return e}}function u(t,e){try{localStorage.setItem(t,String(e))}catch(t){}}function s(t){return t=Math.round(Number(t)||60),Math.max(5,Math.min(1800,t))}function d(t){return t=Math.round(Number(t)||15),Math.max(1,Math.min(30,t))}var f={autoFill:"0"!==c(n.autoFill,"1"),autoSubmit:"1"===c(n.autoSubmit,"0"),autoNext:"1"===c(n.autoNext,"0"),skipRecord:"0"!==c(n.skipRecord,"1"),intervalSec:s(Number(c(r,"60"))),idleMin:d(Number(c(a,"15"))),idleLoop:"0"!==c("wl_idle_loop","1")},p={running:!1,busy:!1,pageKey:"",endAt:0,fails:0,pages:0},g={running:!1,busy:!1,pageKey:"",pages:0,filled:0,submitted:0,submittedKeys:{},nextFails:0,nextAt:0,timer:null,log:[]};function y(t){return new Promise(function(e){setTimeout(e,t)})}function h(t,e){try{return(e||document).querySelector(t)}catch(t){return null}}function b(t,e){try{return Array.prototype.slice.call((e||document).querySelectorAll(t))}catch(t){return[]}}function v(t){if(!t)return!1;try{var e=t.getBoundingClientRect();if(!e.width||!e.height)return!1;var n=getComputedStyle(t);return"none"!==n.display&&"hidden"!==n.visibility&&0!==Number(n.opacity)}catch(t){return!1}}function m(t,e){try{t.focus()}catch(t){}var n="TEXTAREA"===t.tagName?window.HTMLTextAreaElement.prototype:window.HTMLInputElement.prototype;try{var r=Object.getOwnPropertyDescriptor(n,"value");r&&r.set?r.set.call(t,e):t.value=e}catch(n){try{t.value=e}catch(t){}}["input","change","keyup","blur"].forEach(function(e){try{t.dispatchEvent(new Event(e,{bubbles:!0}))}catch(t){}});try{window.jQuery&&window.jQuery(t).trigger("input").trigger("change").trigger("keyup").trigger("blur")}catch(t){}}function w(t,e){var n=(new Date).toLocaleTimeString("zh-CN",{hour12:!1});g.log.push({kind:t,text:String(e),time:n}),g.log.length>100&&g.log.shift();try{console.log("[WL助手]",e)}catch(t){}try{ot()}catch(t){}}function x(){return"undefined"!=typeof angular&&!!angular&&!!angular.element}function k(){try{return x()&&!!h("et-item")}catch(t){return!1}}function S(t,e){try{return x()&&t&&angular.element(t).controller(e)||null}catch(t){return null}}function A(){try{return x()&&(angular.element(document.body).injector()||angular.element(document.documentElement).injector())||null}catch(t){return null}}function E(t){var e=null;try{var n=A();n&&(e=n.get("$rootScope"))}catch(t){}if(e)try{return e.$apply(t)}catch(e){try{return t()}catch(t){}}else try{return t()}catch(t){}}function C(t){for(var e=[],n=0;n<(t||[]).length;n++){var r=t[n];Array.isArray(r)&&r.length&&e.push(r.map(function(t){return n+"[.]"+t}).join("[,]"))}return e.join("[,] ").replace(/ ", " ","")}
