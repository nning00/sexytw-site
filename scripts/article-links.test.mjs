import test from 'node:test';
import assert from 'node:assert/strict';
import { articleLinks, articleSources, articleTextParts } from '../lib/article-links.mjs';

const card = (slug, title = slug) => ({ slug, title, category: '指南' });
const links = (text, cards = []) => articleTextParts(text, cards).filter(part => typeof part !== 'string');

test('guides only resolve live cards, retaining edits and avoiding duplicates in recommendations', () => {
  const article = card('google-reverse-image-search');
  const live = card('photo-sharing-privacy-checklist', '更新標題');
  const other = card('online-review-evaluation-guide');
  const result = articleLinks(article, [article, live, other, other]);
  assert.deepEqual(result.contextual, [{ href: '/articles/' + live.slug, label: live.title }]);
  assert.deepEqual(result.related, [other]);
  assert.deepEqual(articleLinks(article, []).contextual, []);
  assert.deepEqual(articleLinks(card('constructor'), [live]).contextual, []);
});

test('both booking guides point to the live comparison only while published', () => {
  const target = card('fixed-location-vs-delivery-service-guide');
  for (const slug of ['advance-vs-same-day-booking-strategy', 'booking-time-location-communication-guide']) {
    assert.equal(articleLinks(card(slug), [target]).contextual[0].href, '/articles/' + target.slug);
    assert.deepEqual(articleLinks(card(slug), []).contextual, []);
  }
});

test('reviewed links include query strings and preserve non-URL text', () => {
  const source = 'https://help.line.me/line/?contentId=20000293&lang=zh-Hant';
  const parts = articleTextParts('LINE 說明\r\n' + source + '\n下一行', []);
  assert.equal(parts.filter(p => typeof p === 'string').join(''), 'LINE 說明\n\n下一行');
  assert.equal(parts.find(p => p.href).href, source);
  assert.equal(links(source + '&next=https://example.com').length, 0);
});

test('agency homepages require a matching document identifier and link directly to that document', () => {
  const prefix = '官方入口：https://support.apple.com\n文件編號：';
  assert.equal(links(prefix + '105112；iPhone')[0].href, 'https://support.apple.com/zh-tw/105112');
  assert.equal(links(prefix + '1051123').length, 0);
  assert.equal(links(prefix.replace('support.apple.com', 'example.com') + '105112').length, 0);
  assert.equal(links('javascript:alert(0)\nhttps://support.apple.com.evil.test').length, 0);
});

test('a title-only internal citation never creates an unpublished or unsafe route', () => {
  const citation = '官方入口：https://sexytw.cc\n站內文章：查核';
  assert.equal(links(citation).length, 0);
  assert.equal(links(citation, [card('../admin','查核')]).length, 0);
  assert.equal(links(citation, [card('check','查核')])[0].href, '/articles/check');
});

test('supplementary references are specific to their topic', () => {
  assert.equal(articleSources('high-speed-rail-tra-station-transfer').length, 3);
  assert.equal(articleSources('game-points-refund-scam')[0].href, 'https://moda.gov.tw/ADI/antifraud/af-third-case/19858');
  assert.deepEqual(articleSources('unknown'), []);
});
