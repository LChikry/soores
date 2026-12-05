package com.soores.notifications.internal;

import java.util.Map;

// Delivers one push to one browser. FcmSender in the service; a recording fake in the tests.
public interface PushSender {

    enum Result {
        SENT,
        GONE,   // the browser unsubscribed or the token expired: forget the device
        FAILED  // anything else (Firebase down, sending turned off): try again with the next notification
    }

    // data: title, body, url, tag, lang; the service worker (web/public/sw.js) builds the notification from them.
    Result send(String token, Map<String, String> data);
}
