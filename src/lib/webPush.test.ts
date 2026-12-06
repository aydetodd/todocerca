import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { buildMessageNotificationTag, detectPushEnvironment, isAndroidDevice, urlBase64ToUint8Array, MESSAGE_NOTICE_DURATION_MS } from './webPushHelpers';

test('el aviso interno dura tres segundos más que los ocho anteriores', () => {
  assert.equal(MESSAGE_NOTICE_DURATION_MS, 8000 + 3000);
});

test('detecta navegador iPhone fuera de pantalla de inicio para mostrar guía de Safari', () => {
  const iphoneChrome = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/129.0 Mobile/15E148 Safari/604.1';
  assert.equal(detectPushEnvironment(iphoneChrome, false, false), 'ios-browser-tab');
  assert.equal(detectPushEnvironment(iphoneChrome, false, true), 'ios-browser-tab');
});

test('acepta iPhone cuando TodoCerca está abierta desde pantalla de inicio con PushManager', () => {
  const iphoneSafariPwa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  assert.equal(detectPushEnvironment(iphoneSafariPwa, true, true), 'supported');
});

test('acepta Android Chrome/PWA con APIs de push disponibles', () => {
  const androidChrome = 'Mozilla/5.0 (Linux; Android 15; Z2473) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
  assert.equal(detectPushEnvironment(androidChrome, false, true), 'supported');
  assert.equal(detectPushEnvironment(androidChrome, true, true), 'supported');
});

test('convierte llave VAPID base64url de 65 bytes sin alterar el encabezado 0x04', () => {
  const key = 'BHgX-728ycfcz9ZJsQaCH0YqGqzIDFaAp_6XS-WKO3yG3DLlt48_4nsqVM3xzB40yWOmodUedwrQ0q3xwv0ewvE';
  const bytes = urlBase64ToUint8Array(key);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 0x04);
});

test('genera una etiqueta única por mensaje para que Android no suprima avisos seguidos', () => {
  assert.equal(buildMessageNotificationTag('msg-1', false), 'todocerca-msg-msg-1');
  assert.equal(buildMessageNotificationTag('msg-2', false), 'todocerca-msg-msg-2');
  assert.notEqual(buildMessageNotificationTag('msg-1', false), buildMessageNotificationTag('msg-2', false));
  assert.equal(buildMessageNotificationTag('msg-1', true), 'todocerca-sos');
});

test('distingue Android de iPhone para mostrar las instrucciones correctas de ajustes', () => {
  assert.equal(isAndroidDevice('Mozilla/5.0 (Linux; Android 15; Z2473) Chrome/158.0.0.0 Mobile Safari/537.36'), true);
  assert.equal(isAndroidDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1'), false);
});